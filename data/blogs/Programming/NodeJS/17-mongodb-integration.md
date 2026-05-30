---
title: "Part 17: MongoDB Integration"
description: "Master MongoDB with Node.js including document operations, aggregation pipelines, indexing strategies, and production patterns"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "mongodb", "nosql", "aggregation", "indexing", "database"]
difficulty: "Intermediate"
readtime: "30"
---

# Part 17: MongoDB Integration

MongoDB is a popular NoSQL document database. This guide covers connecting Node.js to MongoDB, document operations, aggregation pipelines, indexing strategies, and production patterns.

## Table of Contents
1. MongoDB Fundamentals
2. Connecting with Native Driver
3. Document Operations (CRUD)
4. Query Operators and Projections
5. Aggregation Framework
6. Indexing Strategies
7. Transactions and Sessions
8. Production Patterns

## MongoDB Fundamentals

### Document Database Concepts

```
MongoDB Structure:

Database
  └── Collection (like SQL table)
        └── Document (like SQL row, but flexible schema)
              └── Fields (key-value pairs, can be nested)

Document Example:
{
  "_id": ObjectId("507f1f77bcf86cd799439011"),
  "name": "John Doe",
  "email": "john@example.com",
  "age": 30,
  "address": {
    "street": "123 Main St",
    "city": "New York",
    "country": "USA"
  },
  "tags": ["developer", "nodejs"],
  "createdAt": ISODate("2024-01-15T10:30:00Z")
}

Key Differences from SQL:
+------------------+------------------+
| SQL              | MongoDB          |
+------------------+------------------+
| Table            | Collection       |
| Row              | Document         |
| Column           | Field            |
| Primary Key      | _id              |
| JOIN             | $lookup          |
| GROUP BY         | $group           |
+------------------+------------------+
```

### Setting Up MongoDB

```javascript
// Using Docker
// docker run -d --name mongodb -p 27017:27017 mongo:latest

// With authentication
// docker run -d --name mongodb -p 27017:27017 \
//   -e MONGO_INITDB_ROOT_USERNAME=admin \
//   -e MONGO_INITDB_ROOT_PASSWORD=password \
//   mongo:latest
```

## Connecting with Native Driver

### Basic Connection

```javascript
const { MongoClient, ObjectId } = require('mongodb');

async function connect() {
  const uri = 'mongodb://localhost:27017';

  const client = new MongoClient(uri, {
    // Connection options
    maxPoolSize: 10,
    minPoolSize: 5,
    maxIdleTimeMS: 30000,
    waitQueueTimeoutMS: 10000,
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 10000,
    socketTimeoutMS: 45000
  });

  try {
    await client.connect();
    console.log('Connected to MongoDB');

    // Test connection
    await client.db('admin').command({ ping: 1 });
    console.log('Ping successful');

    return client;
  } catch (err) {
    console.error('Connection error:', err);
    throw err;
  }
}

// Connection with authentication
async function connectWithAuth() {
  const uri = 'mongodb://username:password@localhost:27017/mydb?authSource=admin';

  const client = new MongoClient(uri);
  await client.connect();
  return client;
}

// Connection to replica set
async function connectToReplicaSet() {
  const uri = 'mongodb://host1:27017,host2:27017,host3:27017/mydb?replicaSet=myReplicaSet';

  const client = new MongoClient(uri, {
    readPreference: 'secondaryPreferred',
    w: 'majority',
    wtimeoutMS: 5000
  });

  await client.connect();
  return client;
}
```

### Database Manager Class

```javascript
const { MongoClient, ObjectId } = require('mongodb');

class MongoDB {
  constructor(uri, dbName, options = {}) {
    this.uri = uri;
    this.dbName = dbName;
    this.options = {
      maxPoolSize: options.maxPoolSize || 10,
      minPoolSize: options.minPoolSize || 2,
      maxIdleTimeMS: options.maxIdleTimeMS || 60000,
      ...options
    };

    this.client = null;
    this.db = null;
  }

  async connect() {
    if (this.client) {
      return this.db;
    }

    this.client = new MongoClient(this.uri, this.options);

    this.client.on('connectionPoolCreated', (event) => {
      console.log('Connection pool created');
    });

    this.client.on('connectionPoolClosed', (event) => {
      console.log('Connection pool closed');
    });

    this.client.on('connectionCheckedOut', (event) => {
      console.log('Connection checked out');
    });

    this.client.on('connectionCheckedIn', (event) => {
      console.log('Connection checked in');
    });

    await this.client.connect();
    this.db = this.client.db(this.dbName);

    console.log(`Connected to MongoDB: ${this.dbName}`);
    return this.db;
  }

  getCollection(name) {
    if (!this.db) {
      throw new Error('Not connected to database');
    }
    return this.db.collection(name);
  }

  async healthCheck() {
    try {
      await this.db.admin().ping();
      return { healthy: true };
    } catch (err) {
      return { healthy: false, error: err.message };
    }
  }

  async getStats() {
    const stats = await this.db.stats();
    return {
      database: this.dbName,
      collections: stats.collections,
      documents: stats.objects,
      dataSize: stats.dataSize,
      storageSize: stats.storageSize,
      indexes: stats.indexes,
      indexSize: stats.indexSize
    };
  }

  async close() {
    if (this.client) {
      await this.client.close();
      this.client = null;
      this.db = null;
      console.log('MongoDB connection closed');
    }
  }
}

// Singleton instance
let mongodb = null;

async function getDatabase() {
  if (!mongodb) {
    mongodb = new MongoDB(
      process.env.MONGODB_URI || 'mongodb://localhost:27017',
      process.env.MONGODB_DB || 'myapp'
    );
    await mongodb.connect();
  }
  return mongodb;
}

module.exports = { MongoDB, getDatabase, ObjectId };
```

## Document Operations (CRUD)

### Insert Operations

```javascript
const { getDatabase, ObjectId } = require('./mongodb');

class UserCollection {
  constructor(db) {
    this.collection = db.getCollection('users');
  }

  // Insert one document
  async create(userData) {
    const doc = {
      ...userData,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const result = await this.collection.insertOne(doc);
    return { ...doc, _id: result.insertedId };
  }

  // Insert many documents
  async createMany(usersData) {
    const docs = usersData.map(data => ({
      ...data,
      createdAt: new Date(),
      updatedAt: new Date()
    }));

    const result = await this.collection.insertMany(docs, {
      ordered: false // Continue on error
    });

    return {
      insertedCount: result.insertedCount,
      insertedIds: result.insertedIds
    };
  }

  // Upsert (insert or update)
  async upsert(filter, data) {
    const result = await this.collection.updateOne(
      filter,
      {
        $set: { ...data, updatedAt: new Date() },
        $setOnInsert: { createdAt: new Date() }
      },
      { upsert: true }
    );

    return {
      matched: result.matchedCount,
      modified: result.modifiedCount,
      upsertedId: result.upsertedId
    };
  }
}
```

### Read Operations

```javascript
class UserCollection {
  // ... previous methods

  // Find by ID
  async findById(id) {
    return this.collection.findOne({
      _id: new ObjectId(id)
    });
  }

  // Find one by filter
  async findOne(filter) {
    return this.collection.findOne(filter);
  }

  // Find by email
  async findByEmail(email) {
    return this.collection.findOne({ email });
  }

  // Find many with pagination
  async find(filter = {}, options = {}) {
    const {
      page = 1,
      limit = 20,
      sort = { createdAt: -1 },
      projection = null
    } = options;

    const skip = (page - 1) * limit;

    const cursor = this.collection
      .find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit);

    if (projection) {
      cursor.project(projection);
    }

    const [data, total] = await Promise.all([
      cursor.toArray(),
      this.collection.countDocuments(filter)
    ]);

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }

  // Find with cursor for large datasets
  async *findWithCursor(filter = {}, batchSize = 100) {
    const cursor = this.collection
      .find(filter)
      .batchSize(batchSize);

    for await (const doc of cursor) {
      yield doc;
    }
  }

  // Count documents
  async count(filter = {}) {
    return this.collection.countDocuments(filter);
  }

  // Estimate count (faster for large collections)
  async estimateCount() {
    return this.collection.estimatedDocumentCount();
  }

  // Check if exists
  async exists(filter) {
    const count = await this.collection.countDocuments(filter, { limit: 1 });
    return count > 0;
  }

  // Distinct values
  async distinct(field, filter = {}) {
    return this.collection.distinct(field, filter);
  }
}
```

### Update Operations

```javascript
class UserCollection {
  // ... previous methods

  // Update one
  async updateById(id, update) {
    const result = await this.collection.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: { ...update, updatedAt: new Date() }
      }
    );
    return result.modifiedCount > 0;
  }

  // Update with operators
  async updateWithOperators(id, operations) {
    // Ensure updatedAt is always set
    if (!operations.$set) {
      operations.$set = {};
    }
    operations.$set.updatedAt = new Date();

    const result = await this.collection.updateOne(
      { _id: new ObjectId(id) },
      operations
    );
    return result.modifiedCount > 0;
  }

  // Update many
  async updateMany(filter, update) {
    const result = await this.collection.updateMany(
      filter,
      {
        $set: { ...update, updatedAt: new Date() }
      }
    );
    return result.modifiedCount;
  }

  // Find and update (returns updated document)
  async findByIdAndUpdate(id, update, options = {}) {
    const result = await this.collection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      {
        $set: { ...update, updatedAt: new Date() }
      },
      {
        returnDocument: 'after',
        ...options
      }
    );
    return result;
  }

  // Increment field
  async incrementField(id, field, amount = 1) {
    const result = await this.collection.updateOne(
      { _id: new ObjectId(id) },
      {
        $inc: { [field]: amount },
        $set: { updatedAt: new Date() }
      }
    );
    return result.modifiedCount > 0;
  }

  // Add to array
  async addToArray(id, field, value) {
    const result = await this.collection.updateOne(
      { _id: new ObjectId(id) },
      {
        $push: { [field]: value },
        $set: { updatedAt: new Date() }
      }
    );
    return result.modifiedCount > 0;
  }

  // Add unique to array
  async addUniqueToArray(id, field, value) {
    const result = await this.collection.updateOne(
      { _id: new ObjectId(id) },
      {
        $addToSet: { [field]: value },
        $set: { updatedAt: new Date() }
      }
    );
    return result.modifiedCount > 0;
  }

  // Remove from array
  async removeFromArray(id, field, value) {
    const result = await this.collection.updateOne(
      { _id: new ObjectId(id) },
      {
        $pull: { [field]: value },
        $set: { updatedAt: new Date() }
      }
    );
    return result.modifiedCount > 0;
  }
}
```

### Delete Operations

```javascript
class UserCollection {
  // ... previous methods

  // Delete one
  async deleteById(id) {
    const result = await this.collection.deleteOne({
      _id: new ObjectId(id)
    });
    return result.deletedCount > 0;
  }

  // Delete many
  async deleteMany(filter) {
    const result = await this.collection.deleteMany(filter);
    return result.deletedCount;
  }

  // Find and delete
  async findByIdAndDelete(id) {
    return this.collection.findOneAndDelete({
      _id: new ObjectId(id)
    });
  }

  // Soft delete
  async softDelete(id) {
    return this.updateById(id, {
      deletedAt: new Date(),
      isDeleted: true
    });
  }

  // Bulk soft delete
  async softDeleteMany(filter) {
    return this.updateMany(filter, {
      deletedAt: new Date(),
      isDeleted: true
    });
  }

  // Restore soft deleted
  async restore(id) {
    const result = await this.collection.updateOne(
      { _id: new ObjectId(id) },
      {
        $unset: { deletedAt: '', isDeleted: '' },
        $set: { updatedAt: new Date() }
      }
    );
    return result.modifiedCount > 0;
  }
}
```

## Query Operators and Projections

### Query Operators

```javascript
class QueryExamples {
  constructor(collection) {
    this.collection = collection;
  }

  // Comparison operators
  async comparisonQueries() {
    // Equal
    await this.collection.find({ status: 'active' }).toArray();

    // Not equal
    await this.collection.find({ status: { $ne: 'deleted' } }).toArray();

    // Greater than
    await this.collection.find({ age: { $gt: 18 } }).toArray();

    // Greater than or equal
    await this.collection.find({ age: { $gte: 18 } }).toArray();

    // Less than
    await this.collection.find({ age: { $lt: 65 } }).toArray();

    // Range
    await this.collection.find({
      age: { $gte: 18, $lte: 65 }
    }).toArray();

    // In array of values
    await this.collection.find({
      status: { $in: ['active', 'pending'] }
    }).toArray();

    // Not in array
    await this.collection.find({
      status: { $nin: ['deleted', 'banned'] }
    }).toArray();
  }

  // Logical operators
  async logicalQueries() {
    // AND (implicit)
    await this.collection.find({
      status: 'active',
      age: { $gte: 18 }
    }).toArray();

    // AND (explicit)
    await this.collection.find({
      $and: [
        { status: 'active' },
        { age: { $gte: 18 } }
      ]
    }).toArray();

    // OR
    await this.collection.find({
      $or: [
        { status: 'active' },
        { role: 'admin' }
      ]
    }).toArray();

    // NOT
    await this.collection.find({
      status: { $not: { $eq: 'deleted' } }
    }).toArray();

    // NOR
    await this.collection.find({
      $nor: [
        { status: 'deleted' },
        { status: 'banned' }
      ]
    }).toArray();
  }

  // Element operators
  async elementQueries() {
    // Field exists
    await this.collection.find({
      phoneNumber: { $exists: true }
    }).toArray();

    // Field type
    await this.collection.find({
      age: { $type: 'int' }
    }).toArray();
  }

  // Array operators
  async arrayQueries() {
    // Array contains element
    await this.collection.find({
      tags: 'nodejs'
    }).toArray();

    // Array contains all elements
    await this.collection.find({
      tags: { $all: ['nodejs', 'javascript'] }
    }).toArray();

    // Array size
    await this.collection.find({
      tags: { $size: 3 }
    }).toArray();

    // Array element match
    await this.collection.find({
      scores: { $elemMatch: { $gt: 80, $lt: 100 } }
    }).toArray();
  }

  // Text search
  async textQueries() {
    // Requires text index
    // await this.collection.createIndex({ title: 'text', content: 'text' });

    await this.collection.find({
      $text: { $search: 'nodejs tutorial' }
    }).toArray();

    // With score
    await this.collection.find(
      { $text: { $search: 'nodejs tutorial' } },
      { projection: { score: { $meta: 'textScore' } } }
    ).sort({ score: { $meta: 'textScore' } }).toArray();
  }

  // Regex queries
  async regexQueries() {
    // Case insensitive search
    await this.collection.find({
      name: { $regex: /john/i }
    }).toArray();

    // Starts with
    await this.collection.find({
      email: { $regex: /^admin/i }
    }).toArray();

    // Contains
    await this.collection.find({
      description: { $regex: /javascript/, $options: 'i' }
    }).toArray();
  }
}
```

### Projections

```javascript
class ProjectionExamples {
  constructor(collection) {
    this.collection = collection;
  }

  // Include specific fields
  async includeFields() {
    return this.collection.find({}, {
      projection: {
        name: 1,
        email: 1,
        createdAt: 1
      }
    }).toArray();
  }

  // Exclude specific fields
  async excludeFields() {
    return this.collection.find({}, {
      projection: {
        password: 0,
        internalNotes: 0
      }
    }).toArray();
  }

  // Computed fields
  async computedFields() {
    return this.collection.find({}, {
      projection: {
        name: 1,
        email: 1,
        fullName: { $concat: ['$firstName', ' ', '$lastName'] },
        ageInMonths: { $multiply: ['$age', 12] }
      }
    }).toArray();
  }

  // Array slice
  async arraySlice() {
    return this.collection.find({}, {
      projection: {
        name: 1,
        recentPosts: { $slice: ['$posts', -5] } // Last 5 posts
      }
    }).toArray();
  }

  // Array element match projection
  async arrayElemMatch() {
    return this.collection.find(
      { 'orders.status': 'pending' },
      {
        projection: {
          name: 1,
          pendingOrder: { $elemMatch: { status: 'pending' } }
        }
      }
    ).toArray();
  }
}
```

## Aggregation Framework

### Aggregation Pipeline

```javascript
class AggregationExamples {
  constructor(collection) {
    this.collection = collection;
  }

  // Basic aggregation
  async getUserStats() {
    return this.collection.aggregate([
      // Match stage
      { $match: { status: 'active' } },

      // Group stage
      { $group: {
        _id: '$role',
        count: { $sum: 1 },
        avgAge: { $avg: '$age' },
        minAge: { $min: '$age' },
        maxAge: { $max: '$age' }
      }},

      // Sort stage
      { $sort: { count: -1 } },

      // Project stage
      { $project: {
        role: '$_id',
        count: 1,
        avgAge: { $round: ['$avgAge', 1] },
        ageRange: { $subtract: ['$maxAge', '$minAge'] },
        _id: 0
      }}
    ]).toArray();
  }

  // Lookup (JOIN)
  async getUsersWithPosts() {
    return this.collection.aggregate([
      { $match: { status: 'active' } },

      // Join with posts collection
      { $lookup: {
        from: 'posts',
        localField: '_id',
        foreignField: 'userId',
        as: 'posts'
      }},

      // Add computed fields
      { $addFields: {
        postCount: { $size: '$posts' },
        latestPost: { $arrayElemAt: ['$posts', -1] }
      }},

      // Filter results
      { $match: { postCount: { $gt: 0 } } },

      // Limit posts array
      { $project: {
        name: 1,
        email: 1,
        postCount: 1,
        recentPosts: { $slice: ['$posts', -3] }
      }}
    ]).toArray();
  }

  // Unwind array
  async getPostsByTag() {
    const postsCollection = this.collection.db.collection('posts');

    return postsCollection.aggregate([
      { $match: { status: 'published' } },

      // Unwind tags array
      { $unwind: '$tags' },

      // Group by tag
      { $group: {
        _id: '$tags',
        count: { $sum: 1 },
        posts: { $push: { id: '$_id', title: '$title' } }
      }},

      // Sort by count
      { $sort: { count: -1 } },

      // Limit posts per tag
      { $project: {
        tag: '$_id',
        count: 1,
        topPosts: { $slice: ['$posts', 5] },
        _id: 0
      }}
    ]).toArray();
  }

  // Faceted aggregation
  async getFacetedResults(filter = {}) {
    return this.collection.aggregate([
      { $match: filter },

      { $facet: {
        // Results with pagination
        results: [
          { $sort: { createdAt: -1 } },
          { $skip: 0 },
          { $limit: 20 }
        ],

        // Count by status
        statusCounts: [
          { $group: { _id: '$status', count: { $sum: 1 } } }
        ],

        // Count by role
        roleCounts: [
          { $group: { _id: '$role', count: { $sum: 1 } } }
        ],

        // Total count
        totalCount: [
          { $count: 'count' }
        ]
      }}
    ]).toArray();
  }

  // Bucket aggregation
  async getAgeDistribution() {
    return this.collection.aggregate([
      { $bucket: {
        groupBy: '$age',
        boundaries: [0, 18, 30, 45, 60, 100],
        default: 'Unknown',
        output: {
          count: { $sum: 1 },
          users: { $push: { name: '$name', age: '$age' } }
        }
      }}
    ]).toArray();
  }

  // Time-series aggregation
  async getRegistrationsByMonth() {
    return this.collection.aggregate([
      { $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' }
        },
        count: { $sum: 1 }
      }},

      { $sort: { '_id.year': -1, '_id.month': -1 } },

      { $project: {
        _id: 0,
        year: '$_id.year',
        month: '$_id.month',
        count: 1
      }},

      { $limit: 12 }
    ]).toArray();
  }

  // Graph lookup (recursive)
  async getOrganizationHierarchy(userId) {
    return this.collection.aggregate([
      { $match: { _id: new ObjectId(userId) } },

      { $graphLookup: {
        from: 'users',
        startWith: '$managerId',
        connectFromField: 'managerId',
        connectToField: '_id',
        as: 'managers',
        maxDepth: 5,
        depthField: 'level'
      }}
    ]).toArray();
  }
}
```

## Indexing Strategies

### Index Types and Creation

```javascript
class IndexManager {
  constructor(collection) {
    this.collection = collection;
  }

  // Create single field index
  async createSingleFieldIndex(field, options = {}) {
    return this.collection.createIndex(
      { [field]: 1 },
      {
        name: `idx_${field}`,
        background: true,
        ...options
      }
    );
  }

  // Create compound index
  async createCompoundIndex(fields, options = {}) {
    const indexSpec = {};
    fields.forEach(f => {
      indexSpec[f.field] = f.order || 1;
    });

    return this.collection.createIndex(indexSpec, {
      name: `idx_${fields.map(f => f.field).join('_')}`,
      background: true,
      ...options
    });
  }

  // Create unique index
  async createUniqueIndex(field) {
    return this.collection.createIndex(
      { [field]: 1 },
      {
        unique: true,
        name: `idx_${field}_unique`,
        background: true
      }
    );
  }

  // Create text index
  async createTextIndex(fields, options = {}) {
    const indexSpec = {};
    fields.forEach(f => {
      indexSpec[f] = 'text';
    });

    return this.collection.createIndex(indexSpec, {
      name: 'idx_text',
      default_language: options.language || 'english',
      weights: options.weights
    });
  }

  // Create TTL index (auto-expire documents)
  async createTTLIndex(field, expireAfterSeconds) {
    return this.collection.createIndex(
      { [field]: 1 },
      {
        expireAfterSeconds,
        name: `idx_${field}_ttl`
      }
    );
  }

  // Create partial index
  async createPartialIndex(field, filter) {
    return this.collection.createIndex(
      { [field]: 1 },
      {
        partialFilterExpression: filter,
        name: `idx_${field}_partial`,
        background: true
      }
    );
  }

  // Create sparse index (only index documents with the field)
  async createSparseIndex(field) {
    return this.collection.createIndex(
      { [field]: 1 },
      {
        sparse: true,
        name: `idx_${field}_sparse`
      }
    );
  }

  // Create 2dsphere index for geospatial
  async createGeoIndex(field) {
    return this.collection.createIndex(
      { [field]: '2dsphere' },
      { name: `idx_${field}_geo` }
    );
  }

  // List indexes
  async listIndexes() {
    return this.collection.indexes();
  }

  // Drop index
  async dropIndex(indexName) {
    return this.collection.dropIndex(indexName);
  }

  // Get index stats
  async getIndexStats() {
    return this.collection.aggregate([
      { $indexStats: {} }
    ]).toArray();
  }
}

// Common index setup for users collection
async function setupUserIndexes(collection) {
  const indexManager = new IndexManager(collection);

  await indexManager.createUniqueIndex('email');
  await indexManager.createSingleFieldIndex('status');
  await indexManager.createSingleFieldIndex('createdAt');

  await indexManager.createCompoundIndex([
    { field: 'status', order: 1 },
    { field: 'createdAt', order: -1 }
  ]);

  await indexManager.createTextIndex(['name', 'bio'], {
    weights: { name: 10, bio: 5 }
  });

  // Partial index for active users only
  await indexManager.createPartialIndex('lastLogin', {
    status: 'active'
  });

  console.log('User indexes created');
}
```

## Transactions and Sessions

### Multi-Document Transactions

```javascript
class TransactionManager {
  constructor(client, db) {
    this.client = client;
    this.db = db;
  }

  async runTransaction(callback) {
    const session = this.client.startSession();

    try {
      session.startTransaction({
        readConcern: { level: 'snapshot' },
        writeConcern: { w: 'majority' },
        readPreference: 'primary'
      });

      const result = await callback(session);

      await session.commitTransaction();
      return result;

    } catch (err) {
      await session.abortTransaction();
      throw err;
    } finally {
      session.endSession();
    }
  }

  // Transfer with transaction
  async transferFunds(fromAccountId, toAccountId, amount) {
    return this.runTransaction(async (session) => {
      const accounts = this.db.collection('accounts');

      // Deduct from source
      const deductResult = await accounts.updateOne(
        {
          _id: new ObjectId(fromAccountId),
          balance: { $gte: amount }
        },
        { $inc: { balance: -amount } },
        { session }
      );

      if (deductResult.modifiedCount === 0) {
        throw new Error('Insufficient funds');
      }

      // Add to destination
      await accounts.updateOne(
        { _id: new ObjectId(toAccountId) },
        { $inc: { balance: amount } },
        { session }
      );

      // Record transaction
      await this.db.collection('transactions').insertOne({
        from: fromAccountId,
        to: toAccountId,
        amount,
        createdAt: new Date()
      }, { session });

      return { success: true };
    });
  }

  // Order placement with transaction
  async placeOrder(userId, items) {
    return this.runTransaction(async (session) => {
      const orders = this.db.collection('orders');
      const inventory = this.db.collection('inventory');
      const users = this.db.collection('users');

      // Check and update inventory
      for (const item of items) {
        const updateResult = await inventory.updateOne(
          {
            productId: item.productId,
            quantity: { $gte: item.quantity }
          },
          { $inc: { quantity: -item.quantity } },
          { session }
        );

        if (updateResult.modifiedCount === 0) {
          throw new Error(`Insufficient inventory for ${item.productId}`);
        }
      }

      // Calculate total
      const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

      // Create order
      const order = {
        userId: new ObjectId(userId),
        items,
        total,
        status: 'pending',
        createdAt: new Date()
      };

      const orderResult = await orders.insertOne(order, { session });

      // Update user order count
      await users.updateOne(
        { _id: new ObjectId(userId) },
        { $inc: { orderCount: 1 } },
        { session }
      );

      return { orderId: orderResult.insertedId, total };
    });
  }
}
```

### Session Management

```javascript
class SessionManager {
  constructor(client) {
    this.client = client;
  }

  // Causal consistency session
  async withCausalConsistency(operations) {
    const session = this.client.startSession({
      causalConsistency: true
    });

    try {
      for (const operation of operations) {
        await operation(session);
      }
    } finally {
      session.endSession();
    }
  }

  // Read your own writes
  async readYourOwnWrites(db) {
    const session = this.client.startSession({
      causalConsistency: true
    });

    try {
      const users = db.collection('users');

      // Write
      await users.insertOne({
        name: 'New User',
        createdAt: new Date()
      }, { session });

      // Immediately read (guaranteed to see the write)
      const newUser = await users.findOne(
        { name: 'New User' },
        { session }
      );

      return newUser;
    } finally {
      session.endSession();
    }
  }
}
```

## Production Patterns

### Repository Pattern

```javascript
class BaseRepository {
  constructor(db, collectionName) {
    this.collection = db.getCollection(collectionName);
    this.collectionName = collectionName;
  }

  async findById(id) {
    return this.collection.findOne({ _id: new ObjectId(id) });
  }

  async findOne(filter) {
    return this.collection.findOne(filter);
  }

  async find(filter = {}, options = {}) {
    const { page = 1, limit = 20, sort = { _id: -1 } } = options;

    const [data, total] = await Promise.all([
      this.collection
        .find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
      this.collection.countDocuments(filter)
    ]);

    return { data, total, page, limit };
  }

  async create(data) {
    const doc = {
      ...data,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const result = await this.collection.insertOne(doc);
    return { ...doc, _id: result.insertedId };
  }

  async updateById(id, data) {
    const result = await this.collection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { ...data, updatedAt: new Date() } },
      { returnDocument: 'after' }
    );
    return result;
  }

  async deleteById(id) {
    const result = await this.collection.deleteOne({
      _id: new ObjectId(id)
    });
    return result.deletedCount > 0;
  }
}

class UserRepository extends BaseRepository {
  constructor(db) {
    super(db, 'users');
  }

  async findByEmail(email) {
    return this.collection.findOne({ email: email.toLowerCase() });
  }

  async findActive(options = {}) {
    return this.find({ status: 'active', isDeleted: { $ne: true } }, options);
  }

  async search(query, options = {}) {
    const filter = {
      $or: [
        { name: { $regex: query, $options: 'i' } },
        { email: { $regex: query, $options: 'i' } }
      ]
    };
    return this.find(filter, options);
  }

  async updateLastLogin(id) {
    return this.collection.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: { lastLogin: new Date() },
        $inc: { loginCount: 1 }
      }
    );
  }
}
```

### Change Streams

```javascript
class ChangeStreamWatcher {
  constructor(collection) {
    this.collection = collection;
    this.changeStream = null;
    this.handlers = new Map();
  }

  start(pipeline = []) {
    this.changeStream = this.collection.watch(pipeline, {
      fullDocument: 'updateLookup'
    });

    this.changeStream.on('change', (change) => {
      this.handleChange(change);
    });

    this.changeStream.on('error', (err) => {
      console.error('Change stream error:', err);
      this.restart();
    });

    console.log('Change stream started');
  }

  handleChange(change) {
    const handler = this.handlers.get(change.operationType);
    if (handler) {
      handler(change);
    }

    const allHandler = this.handlers.get('*');
    if (allHandler) {
      allHandler(change);
    }
  }

  on(operationType, handler) {
    this.handlers.set(operationType, handler);
  }

  async restart() {
    if (this.changeStream) {
      await this.changeStream.close();
    }
    setTimeout(() => this.start(), 1000);
  }

  async stop() {
    if (this.changeStream) {
      await this.changeStream.close();
      this.changeStream = null;
    }
  }
}

// Usage
const watcher = new ChangeStreamWatcher(usersCollection);

watcher.on('insert', (change) => {
  console.log('New user:', change.fullDocument);
});

watcher.on('update', (change) => {
  console.log('User updated:', change.documentKey._id);
  console.log('Changes:', change.updateDescription);
});

watcher.on('delete', (change) => {
  console.log('User deleted:', change.documentKey._id);
});

watcher.start();
```

## Summary

Key concepts covered:
- MongoDB connection and pool management
- CRUD operations with various options
- Query operators and projections
- Aggregation framework and pipelines
- Index types and optimization
- Transactions and sessions
- Repository pattern implementation
- Change streams for real-time updates

Best practices:
1. Use connection pooling for production
2. Create indexes for frequently queried fields
3. Use projections to limit returned data
4. Leverage aggregation for complex queries
5. Use transactions for multi-document operations
6. Implement proper error handling
7. Use change streams for real-time features
8. Monitor query performance with explain()

## Questions to Consider

1. When should you embed vs reference documents?
2. How do you handle schema versioning?
3. What indexing strategy works for your query patterns?
4. When are transactions necessary in MongoDB?
5. How do you optimize aggregation pipelines?
