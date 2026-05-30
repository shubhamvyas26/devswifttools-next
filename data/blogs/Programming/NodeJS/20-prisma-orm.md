---
title: "Part 20: Prisma ORM"
description: "Master Prisma ORM with type-safe database access, schema design, migrations, relations, and advanced query patterns"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "prisma", "orm", "typescript", "migrations", "database"]
difficulty: "Intermediate"
readtime: "30"
---

# Part 20: Prisma ORM

Prisma is a next-generation ORM that provides type-safe database access, automatic migrations, and a powerful query engine. Unlike traditional ORMs, Prisma uses a declarative schema language and generates a fully typed client.

## Table of Contents
1. Introduction to Prisma
2. Schema Design and Data Modeling
3. Prisma Client and CRUD Operations
4. Relations and Nested Queries
5. Advanced Queries and Filtering
6. Transactions and Batch Operations
7. Migrations and Database Management
8. Raw Queries and SQL Integration
9. Performance Optimization
10. Best Practices

## 1. Introduction to Prisma

### Prisma Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Your Application                         │
├─────────────────────────────────────────────────────────────┤
│                    Prisma Client                            │
│              (Auto-generated, Type-safe)                    │
├─────────────────────────────────────────────────────────────┤
│                    Query Engine                             │
│              (Rust-based, High Performance)                 │
├─────────────────────────────────────────────────────────────┤
│                    Prisma Schema                            │
│              (Data Model Definition)                        │
├─────────────────────────────────────────────────────────────┤
│                      Database                               │
│         (PostgreSQL, MySQL, SQLite, MongoDB, etc.)          │
└─────────────────────────────────────────────────────────────┘
```

### Project Setup

```bash
# Initialize a new Node.js project
mkdir prisma-project && cd prisma-project
npm init -y

# Install Prisma
npm install prisma --save-dev
npm install @prisma/client

# Initialize Prisma
npx prisma init
```

### Basic Configuration

```prisma
// prisma/schema.prisma

// Generator configuration
generator client {
  provider = "prisma-client-js"
  // Enable preview features
  previewFeatures = ["fullTextSearch", "filteredRelationCount"]
}

// Database connection
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// Basic model
model User {
  id        Int      @id @default(autoincrement())
  email     String   @unique
  name      String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

### Environment Configuration

```env
# .env
DATABASE_URL="postgresql://user:password@localhost:5432/mydb?schema=public"

# Connection pool settings
DATABASE_URL="postgresql://user:password@localhost:5432/mydb?schema=public&connection_limit=10&pool_timeout=20"
```

## 2. Schema Design and Data Modeling

### Field Types and Attributes

```prisma
// prisma/schema.prisma

model User {
  // Primary key with auto-increment
  id            Int       @id @default(autoincrement())

  // UUID primary key alternative
  // id         String    @id @default(uuid())
  // id         String    @id @default(cuid())

  // String fields
  email         String    @unique
  name          String?   // Optional field
  bio           String?   @db.Text

  // Numeric fields
  age           Int?
  balance       Decimal   @db.Decimal(10, 2)
  score         Float     @default(0.0)

  // Boolean
  isActive      Boolean   @default(true)
  isVerified    Boolean   @default(false)

  // Date/Time
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  lastLoginAt   DateTime?
  birthDate     DateTime? @db.Date

  // JSON
  metadata      Json?
  preferences   Json      @default("{}")

  // Enum
  role          Role      @default(USER)
  status        UserStatus @default(PENDING)

  // Relations
  posts         Post[]
  profile       Profile?

  // Indexes
  @@index([email])
  @@index([createdAt])
  @@map("users") // Table name mapping
}

enum Role {
  USER
  ADMIN
  MODERATOR
}

enum UserStatus {
  PENDING
  ACTIVE
  SUSPENDED
  DELETED
}

model Profile {
  id        Int     @id @default(autoincrement())
  bio       String?
  avatar    String?
  website   String?

  // One-to-one relation
  userId    Int     @unique
  user      User    @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("profiles")
}

model Post {
  id          Int         @id @default(autoincrement())
  title       String      @db.VarChar(255)
  slug        String      @unique
  content     String?     @db.Text
  published   Boolean     @default(false)
  viewCount   Int         @default(0)

  createdAt   DateTime    @default(now())
  updatedAt   DateTime    @updatedAt
  publishedAt DateTime?

  // Many-to-one relation
  authorId    Int
  author      User        @relation(fields: [authorId], references: [id], onDelete: Cascade)

  // Many-to-many relation
  categories  Category[]
  tags        Tag[]

  // Self-referential comments
  comments    Comment[]

  @@index([authorId])
  @@index([published, createdAt])
  @@map("posts")
}

model Category {
  id          Int      @id @default(autoincrement())
  name        String   @unique
  slug        String   @unique
  description String?

  posts       Post[]

  // Self-referential for nested categories
  parentId    Int?
  parent      Category?  @relation("CategoryHierarchy", fields: [parentId], references: [id])
  children    Category[] @relation("CategoryHierarchy")

  @@map("categories")
}

model Tag {
  id    Int    @id @default(autoincrement())
  name  String @unique
  posts Post[]

  @@map("tags")
}

model Comment {
  id        Int      @id @default(autoincrement())
  content   String   @db.Text
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  postId    Int
  post      Post     @relation(fields: [postId], references: [id], onDelete: Cascade)

  // Self-referential for nested comments
  parentId  Int?
  parent    Comment?  @relation("CommentReplies", fields: [parentId], references: [id])
  replies   Comment[] @relation("CommentReplies")

  @@index([postId])
  @@map("comments")
}
```

### Composite Keys and Unique Constraints

```prisma
// Composite primary key
model PostLike {
  userId    Int
  postId    Int
  createdAt DateTime @default(now())

  @@id([userId, postId])
  @@map("post_likes")
}

// Composite unique constraint
model UserRole {
  id        Int      @id @default(autoincrement())
  userId    Int
  roleId    Int
  grantedAt DateTime @default(now())

  @@unique([userId, roleId])
  @@map("user_roles")
}

// Multiple unique constraints
model Product {
  id       Int    @id @default(autoincrement())
  sku      String @unique
  barcode  String @unique
  name     String

  // Compound unique
  vendorId Int
  vendorSku String

  @@unique([vendorId, vendorSku])
  @@map("products")
}
```

## 3. Prisma Client and CRUD Operations

### Client Initialization

```javascript
// src/lib/prisma.js
const { PrismaClient } = require('@prisma/client');

// Singleton pattern for Prisma Client
const globalForPrisma = globalThis;

const prisma = globalForPrisma.prisma ?? new PrismaClient({
  log: [
    { level: 'query', emit: 'event' },
    { level: 'error', emit: 'stdout' },
    { level: 'warn', emit: 'stdout' },
  ],
});

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

// Query logging
prisma.$on('query', (e) => {
  console.log('Query: ' + e.query);
  console.log('Params: ' + e.params);
  console.log('Duration: ' + e.duration + 'ms');
});

module.exports = { prisma };
```

### Create Operations

```javascript
// src/services/userService.js
const { prisma } = require('../lib/prisma');

// Create single record
async function createUser(data) {
  const user = await prisma.user.create({
    data: {
      email: data.email,
      name: data.name,
      role: data.role || 'USER',
      metadata: {
        source: 'web',
        referrer: data.referrer,
      },
    },
  });

  return user;
}

// Create with nested relations
async function createUserWithProfile(data) {
  const user = await prisma.user.create({
    data: {
      email: data.email,
      name: data.name,
      // Create related profile
      profile: {
        create: {
          bio: data.bio,
          avatar: data.avatar,
          website: data.website,
        },
      },
    },
    // Include related data in response
    include: {
      profile: true,
    },
  });

  return user;
}

// Create with multiple nested relations
async function createPostWithRelations(authorId, data) {
  const post = await prisma.post.create({
    data: {
      title: data.title,
      slug: data.slug,
      content: data.content,
      author: {
        connect: { id: authorId },
      },
      categories: {
        // Connect existing categories
        connect: data.categoryIds?.map(id => ({ id })) || [],
      },
      tags: {
        // Create or connect tags
        connectOrCreate: data.tags?.map(tag => ({
          where: { name: tag },
          create: { name: tag },
        })) || [],
      },
    },
    include: {
      author: {
        select: { id: true, name: true, email: true },
      },
      categories: true,
      tags: true,
    },
  });

  return post;
}

// Create many records
async function createManyUsers(users) {
  const result = await prisma.user.createMany({
    data: users,
    skipDuplicates: true, // Skip records with duplicate unique fields
  });

  return result; // { count: number }
}

// Create many with return data (PostgreSQL only)
async function createManyUsersReturning(users) {
  const createdUsers = await prisma.user.createManyAndReturn({
    data: users,
    skipDuplicates: true,
  });

  return createdUsers;
}

module.exports = {
  createUser,
  createUserWithProfile,
  createPostWithRelations,
  createManyUsers,
  createManyUsersReturning,
};
```

### Read Operations

```javascript
// src/services/queryService.js
const { prisma } = require('../lib/prisma');

// Find unique record
async function getUserById(id) {
  const user = await prisma.user.findUnique({
    where: { id },
  });

  return user;
}

// Find unique with relations
async function getUserWithPosts(id) {
  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      profile: true,
      posts: {
        where: { published: true },
        orderBy: { createdAt: 'desc' },
        take: 10,
      },
    },
  });

  return user;
}

// Find unique or throw
async function getUserByIdOrThrow(id) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id },
  });

  return user;
}

// Find first matching record
async function findFirstActiveUser() {
  const user = await prisma.user.findFirst({
    where: {
      isActive: true,
      role: 'USER',
    },
    orderBy: { createdAt: 'desc' },
  });

  return user;
}

// Find many records
async function getUsers(options = {}) {
  const { page = 1, limit = 10, search, role, sortBy = 'createdAt', sortOrder = 'desc' } = options;

  const where = {
    AND: [
      search ? {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ],
      } : {},
      role ? { role } : {},
      { isActive: true },
    ],
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
        _count: {
          select: { posts: true },
        },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    users,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

// Select specific fields
async function getUserEmails() {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
    },
  });

  return users;
}

// Distinct values
async function getDistinctRoles() {
  const roles = await prisma.user.findMany({
    distinct: ['role'],
    select: { role: true },
  });

  return roles.map(u => u.role);
}

module.exports = {
  getUserById,
  getUserWithPosts,
  getUserByIdOrThrow,
  findFirstActiveUser,
  getUsers,
  getUserEmails,
  getDistinctRoles,
};
```

### Update Operations

```javascript
// src/services/updateService.js
const { prisma } = require('../lib/prisma');

// Update single record
async function updateUser(id, data) {
  const user = await prisma.user.update({
    where: { id },
    data: {
      name: data.name,
      updatedAt: new Date(),
    },
  });

  return user;
}

// Update with nested relations
async function updateUserProfile(userId, profileData) {
  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      profile: {
        upsert: {
          create: profileData,
          update: profileData,
        },
      },
    },
    include: { profile: true },
  });

  return user;
}

// Update post relations
async function updatePostCategories(postId, categoryIds) {
  const post = await prisma.post.update({
    where: { id: postId },
    data: {
      categories: {
        // Remove all existing and set new
        set: categoryIds.map(id => ({ id })),
      },
    },
    include: { categories: true },
  });

  return post;
}

// Increment/decrement numeric fields
async function incrementViewCount(postId) {
  const post = await prisma.post.update({
    where: { id: postId },
    data: {
      viewCount: { increment: 1 },
    },
  });

  return post;
}

// Update many records
async function deactivateInactiveUsers(daysSinceLogin) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysSinceLogin);

  const result = await prisma.user.updateMany({
    where: {
      lastLoginAt: { lt: cutoffDate },
      isActive: true,
    },
    data: {
      isActive: false,
      status: 'SUSPENDED',
    },
  });

  return result; // { count: number }
}

// Upsert (create or update)
async function upsertUser(email, data) {
  const user = await prisma.user.upsert({
    where: { email },
    update: {
      name: data.name,
      lastLoginAt: new Date(),
    },
    create: {
      email,
      name: data.name,
      lastLoginAt: new Date(),
    },
  });

  return user;
}

module.exports = {
  updateUser,
  updateUserProfile,
  updatePostCategories,
  incrementViewCount,
  deactivateInactiveUsers,
  upsertUser,
};
```

### Delete Operations

```javascript
// src/services/deleteService.js
const { prisma } = require('../lib/prisma');

// Delete single record
async function deleteUser(id) {
  const user = await prisma.user.delete({
    where: { id },
  });

  return user;
}

// Delete with cascade (defined in schema)
async function deletePost(id) {
  // Comments will be deleted due to onDelete: Cascade
  const post = await prisma.post.delete({
    where: { id },
  });

  return post;
}

// Delete many records
async function deleteUnverifiedUsers() {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - 30);

  const result = await prisma.user.deleteMany({
    where: {
      isVerified: false,
      createdAt: { lt: cutoffDate },
    },
  });

  return result; // { count: number }
}

// Soft delete pattern
async function softDeleteUser(id) {
  const user = await prisma.user.update({
    where: { id },
    data: {
      status: 'DELETED',
      isActive: false,
      deletedAt: new Date(),
    },
  });

  return user;
}

module.exports = {
  deleteUser,
  deletePost,
  deleteUnverifiedUsers,
  softDeleteUser,
};
```

## 4. Relations and Nested Queries

### Relation Types

```javascript
// src/services/relationService.js
const { prisma } = require('../lib/prisma');

// One-to-one relation
async function getUserWithProfile(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      profile: true,
    },
  });

  return user;
}

// One-to-many relation
async function getUserPosts(userId) {
  const posts = await prisma.post.findMany({
    where: { authorId: userId },
    include: {
      author: {
        select: { id: true, name: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return posts;
}

// Many-to-many relation
async function getPostWithCategories(postId) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    include: {
      categories: true,
      tags: true,
    },
  });

  return post;
}

// Self-referential relation
async function getCategoryTree(categoryId) {
  const category = await prisma.category.findUnique({
    where: { id: categoryId },
    include: {
      parent: true,
      children: {
        include: {
          children: true, // Nested children
        },
      },
    },
  });

  return category;
}

// Nested comments
async function getPostComments(postId) {
  const comments = await prisma.comment.findMany({
    where: {
      postId,
      parentId: null, // Only top-level comments
    },
    include: {
      replies: {
        include: {
          replies: true, // Two levels deep
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return comments;
}
```

### Nested Writes

```javascript
// src/services/nestedWriteService.js
const { prisma } = require('../lib/prisma');

// Create with nested create
async function createUserWithPosts(userData, posts) {
  const user = await prisma.user.create({
    data: {
      ...userData,
      posts: {
        create: posts,
      },
    },
    include: {
      posts: true,
    },
  });

  return user;
}

// Connect existing records
async function addCategoryToPost(postId, categoryId) {
  const post = await prisma.post.update({
    where: { id: postId },
    data: {
      categories: {
        connect: { id: categoryId },
      },
    },
    include: { categories: true },
  });

  return post;
}

// Disconnect relations
async function removeCategoryFromPost(postId, categoryId) {
  const post = await prisma.post.update({
    where: { id: postId },
    data: {
      categories: {
        disconnect: { id: categoryId },
      },
    },
    include: { categories: true },
  });

  return post;
}

// Connect or create
async function addTagToPost(postId, tagName) {
  const post = await prisma.post.update({
    where: { id: postId },
    data: {
      tags: {
        connectOrCreate: {
          where: { name: tagName },
          create: { name: tagName },
        },
      },
    },
    include: { tags: true },
  });

  return post;
}

// Set relations (replace all)
async function setPostTags(postId, tagNames) {
  // First, get or create all tags
  const tags = await Promise.all(
    tagNames.map(name =>
      prisma.tag.upsert({
        where: { name },
        update: {},
        create: { name },
      })
    )
  );

  // Set tags on post
  const post = await prisma.post.update({
    where: { id: postId },
    data: {
      tags: {
        set: tags.map(t => ({ id: t.id })),
      },
    },
    include: { tags: true },
  });

  return post;
}

module.exports = {
  createUserWithPosts,
  addCategoryToPost,
  removeCategoryFromPost,
  addTagToPost,
  setPostTags,
};
```

### Relation Counts and Aggregations

```javascript
// src/services/aggregationService.js
const { prisma } = require('../lib/prisma');

// Include relation counts
async function getUsersWithPostCount() {
  const users = await prisma.user.findMany({
    include: {
      _count: {
        select: {
          posts: true,
        },
      },
    },
  });

  return users;
}

// Filtered relation count
async function getUsersWithPublishedPostCount() {
  const users = await prisma.user.findMany({
    include: {
      _count: {
        select: {
          posts: {
            where: { published: true },
          },
        },
      },
    },
  });

  return users;
}

// Filter by relation count
async function getActiveAuthors(minPosts = 5) {
  const users = await prisma.user.findMany({
    where: {
      posts: {
        some: {
          published: true,
        },
      },
    },
    include: {
      _count: {
        select: { posts: true },
      },
    },
  });

  // Filter in memory (Prisma doesn't support filtering by _count directly)
  return users.filter(u => u._count.posts >= minPosts);
}

// Aggregate operations
async function getPostStats() {
  const stats = await prisma.post.aggregate({
    _count: {
      id: true,
    },
    _sum: {
      viewCount: true,
    },
    _avg: {
      viewCount: true,
    },
    _min: {
      viewCount: true,
    },
    _max: {
      viewCount: true,
    },
    where: {
      published: true,
    },
  });

  return stats;
}

// Group by
async function getPostsByStatus() {
  const grouped = await prisma.post.groupBy({
    by: ['published'],
    _count: {
      id: true,
    },
    _sum: {
      viewCount: true,
    },
  });

  return grouped;
}

// Group by with having
async function getCategoriesWithMultiplePosts(minPosts = 3) {
  const categories = await prisma.post.groupBy({
    by: ['authorId'],
    _count: {
      id: true,
    },
    having: {
      id: {
        _count: {
          gte: minPosts,
        },
      },
    },
  });

  return categories;
}

module.exports = {
  getUsersWithPostCount,
  getUsersWithPublishedPostCount,
  getActiveAuthors,
  getPostStats,
  getPostsByStatus,
  getCategoriesWithMultiplePosts,
};
```

## 5. Advanced Queries and Filtering

### Filter Operators

```javascript
// src/services/filterService.js
const { prisma } = require('../lib/prisma');

// Equality and comparison
async function filterByComparison() {
  const posts = await prisma.post.findMany({
    where: {
      // Equality
      published: true,

      // Not equal
      authorId: { not: 1 },

      // Greater than / less than
      viewCount: { gt: 100 },
      createdAt: { gte: new Date('2024-01-01') },

      // Range
      id: { gte: 10, lte: 100 },
    },
  });

  return posts;
}

// String operations
async function filterByString(search) {
  const users = await prisma.user.findMany({
    where: {
      OR: [
        // Contains (case-sensitive)
        { name: { contains: search } },

        // Contains (case-insensitive)
        { email: { contains: search, mode: 'insensitive' } },

        // Starts with
        { name: { startsWith: search } },

        // Ends with
        { email: { endsWith: '@example.com' } },
      ],
    },
  });

  return users;
}

// List operations
async function filterByList() {
  const users = await prisma.user.findMany({
    where: {
      // In list
      role: { in: ['ADMIN', 'MODERATOR'] },

      // Not in list
      status: { notIn: ['DELETED', 'SUSPENDED'] },
    },
  });

  return users;
}

// Null checks
async function filterByNull() {
  const posts = await prisma.post.findMany({
    where: {
      // Is null
      publishedAt: null,

      // Is not null
      content: { not: null },
    },
  });

  return posts;
}

// Logical operators
async function complexFilter(options) {
  const { search, roles, isActive, startDate, endDate } = options;

  const users = await prisma.user.findMany({
    where: {
      AND: [
        // Search in name or email
        search ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
          ],
        } : {},

        // Role filter
        roles?.length ? { role: { in: roles } } : {},

        // Active status
        isActive !== undefined ? { isActive } : {},

        // Date range
        startDate || endDate ? {
          createdAt: {
            ...(startDate && { gte: startDate }),
            ...(endDate && { lte: endDate }),
          },
        } : {},
      ],
    },
  });

  return users;
}

// NOT operator
async function excludeFilter() {
  const users = await prisma.user.findMany({
    where: {
      NOT: [
        { role: 'ADMIN' },
        { status: 'DELETED' },
      ],
    },
  });

  return users;
}

module.exports = {
  filterByComparison,
  filterByString,
  filterByList,
  filterByNull,
  complexFilter,
  excludeFilter,
};
```

### Relation Filters

```javascript
// src/services/relationFilterService.js
const { prisma } = require('../lib/prisma');

// Filter by relation existence
async function getUsersWithPosts() {
  // Users who have at least one post
  const users = await prisma.user.findMany({
    where: {
      posts: {
        some: {},
      },
    },
  });

  return users;
}

// Filter by relation condition
async function getUsersWithPublishedPosts() {
  // Users who have at least one published post
  const users = await prisma.user.findMany({
    where: {
      posts: {
        some: {
          published: true,
          viewCount: { gt: 100 },
        },
      },
    },
  });

  return users;
}

// Every relation must match
async function getUsersWithAllPublishedPosts() {
  // Users where all posts are published
  const users = await prisma.user.findMany({
    where: {
      posts: {
        every: {
          published: true,
        },
      },
    },
  });

  return users;
}

// No relation matches
async function getUsersWithNoPosts() {
  // Users with no posts
  const users = await prisma.user.findMany({
    where: {
      posts: {
        none: {},
      },
    },
  });

  return users;
}

// Filter nested relations
async function getPostsWithActiveAuthors() {
  const posts = await prisma.post.findMany({
    where: {
      author: {
        isActive: true,
        role: { in: ['USER', 'ADMIN'] },
      },
    },
    include: {
      author: {
        select: { id: true, name: true },
      },
    },
  });

  return posts;
}

// Filter by many-to-many relation
async function getPostsByCategory(categorySlug) {
  const posts = await prisma.post.findMany({
    where: {
      categories: {
        some: {
          slug: categorySlug,
        },
      },
    },
    include: {
      categories: true,
    },
  });

  return posts;
}

// Filter by multiple categories (AND)
async function getPostsInAllCategories(categorySlugs) {
  const posts = await prisma.post.findMany({
    where: {
      AND: categorySlugs.map(slug => ({
        categories: {
          some: { slug },
        },
      })),
    },
    include: {
      categories: true,
    },
  });

  return posts;
}

module.exports = {
  getUsersWithPosts,
  getUsersWithPublishedPosts,
  getUsersWithAllPublishedPosts,
  getUsersWithNoPosts,
  getPostsWithActiveAuthors,
  getPostsByCategory,
  getPostsInAllCategories,
};
```

### JSON Field Queries

```javascript
// src/services/jsonQueryService.js
const { prisma } = require('../lib/prisma');

// Query JSON fields
async function filterByJsonField() {
  const users = await prisma.user.findMany({
    where: {
      metadata: {
        path: ['source'],
        equals: 'web',
      },
    },
  });

  return users;
}

// Nested JSON path
async function filterByNestedJson() {
  const users = await prisma.user.findMany({
    where: {
      preferences: {
        path: ['notifications', 'email'],
        equals: true,
      },
    },
  });

  return users;
}

// String contains in JSON
async function searchInJson(searchTerm) {
  const users = await prisma.user.findMany({
    where: {
      metadata: {
        path: ['tags'],
        array_contains: searchTerm,
      },
    },
  });

  return users;
}

// Update JSON field
async function updateUserPreferences(userId, preferences) {
  // Merge with existing preferences
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { preferences: true },
  });

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: {
      preferences: {
        ...(user?.preferences || {}),
        ...preferences,
      },
    },
  });

  return updatedUser;
}

module.exports = {
  filterByJsonField,
  filterByNestedJson,
  searchInJson,
  updateUserPreferences,
};
```

## 6. Transactions and Batch Operations

### Interactive Transactions

```javascript
// src/services/transactionService.js
const { prisma } = require('../lib/prisma');

// Interactive transaction
async function transferCredits(fromUserId, toUserId, amount) {
  const result = await prisma.$transaction(async (tx) => {
    // Deduct from sender
    const sender = await tx.user.update({
      where: { id: fromUserId },
      data: {
        balance: { decrement: amount },
      },
    });

    // Check if sender has sufficient balance
    if (sender.balance < 0) {
      throw new Error('Insufficient balance');
    }

    // Add to receiver
    const receiver = await tx.user.update({
      where: { id: toUserId },
      data: {
        balance: { increment: amount },
      },
    });

    // Create transaction record
    const transaction = await tx.transaction.create({
      data: {
        fromUserId,
        toUserId,
        amount,
        type: 'TRANSFER',
      },
    });

    return { sender, receiver, transaction };
  }, {
    maxWait: 5000, // Maximum wait time to acquire lock
    timeout: 10000, // Maximum transaction duration
    isolationLevel: 'Serializable',
  });

  return result;
}

// Transaction with rollback on error
async function createOrderWithItems(userId, orderData) {
  try {
    const order = await prisma.$transaction(async (tx) => {
      // Check inventory for all items
      for (const item of orderData.items) {
        const product = await tx.product.findUnique({
          where: { id: item.productId },
        });

        if (!product || product.stock < item.quantity) {
          throw new Error(`Insufficient stock for product ${item.productId}`);
        }
      }

      // Create order
      const order = await tx.order.create({
        data: {
          userId,
          status: 'PENDING',
          total: orderData.total,
          items: {
            create: orderData.items.map(item => ({
              productId: item.productId,
              quantity: item.quantity,
              price: item.price,
            })),
          },
        },
        include: { items: true },
      });

      // Update inventory
      for (const item of orderData.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: {
            stock: { decrement: item.quantity },
          },
        });
      }

      return order;
    });

    return order;
  } catch (error) {
    // Transaction automatically rolled back
    console.error('Order creation failed:', error);
    throw error;
  }
}

// Nested transactions
async function processPaymentWithRefund(orderId, paymentData) {
  return await prisma.$transaction(async (tx) => {
    // Create payment
    const payment = await tx.payment.create({
      data: {
        orderId,
        amount: paymentData.amount,
        method: paymentData.method,
        status: 'PROCESSING',
      },
    });

    try {
      // Simulate payment processing
      await processExternalPayment(paymentData);

      // Update payment status
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'COMPLETED' },
      });

      // Update order status
      await tx.order.update({
        where: { id: orderId },
        data: { status: 'PAID' },
      });

      return { success: true, payment };
    } catch (error) {
      // Mark payment as failed
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'FAILED' },
      });

      throw error;
    }
  });
}

async function processExternalPayment(data) {
  // External payment processing simulation
  return true;
}

module.exports = {
  transferCredits,
  createOrderWithItems,
  processPaymentWithRefund,
};
```

### Sequential Operations

```javascript
// src/services/batchService.js
const { prisma } = require('../lib/prisma');

// Sequential transaction (array of operations)
async function batchCreateUsers(users) {
  const operations = users.map(user =>
    prisma.user.create({
      data: user,
    })
  );

  // Execute all operations in a transaction
  const results = await prisma.$transaction(operations);

  return results;
}

// Mixed operations transaction
async function publishPostAndNotify(postId) {
  const [post, notification] = await prisma.$transaction([
    prisma.post.update({
      where: { id: postId },
      data: {
        published: true,
        publishedAt: new Date(),
      },
    }),
    prisma.notification.create({
      data: {
        type: 'POST_PUBLISHED',
        entityId: postId,
        entityType: 'POST',
      },
    }),
  ]);

  return { post, notification };
}

// Batch update with transaction
async function batchUpdatePosts(updates) {
  const operations = updates.map(({ id, data }) =>
    prisma.post.update({
      where: { id },
      data,
    })
  );

  return await prisma.$transaction(operations);
}

// Chunked batch operations for large datasets
async function batchCreateInChunks(records, chunkSize = 100) {
  const results = [];

  for (let i = 0; i < records.length; i += chunkSize) {
    const chunk = records.slice(i, i + chunkSize);

    const chunkResults = await prisma.$transaction(
      chunk.map(record =>
        prisma.user.create({
          data: record,
        })
      )
    );

    results.push(...chunkResults);

    // Avoid overwhelming the database
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  return results;
}

module.exports = {
  batchCreateUsers,
  publishPostAndNotify,
  batchUpdatePosts,
  batchCreateInChunks,
};
```

## 7. Migrations and Database Management

### Migration Commands

```bash
# Create migration from schema changes
npx prisma migrate dev --name init

# Create migration without applying
npx prisma migrate dev --create-only --name add_user_status

# Apply migrations in production
npx prisma migrate deploy

# Reset database (drop and recreate)
npx prisma migrate reset

# Check migration status
npx prisma migrate status

# Resolve failed migration
npx prisma migrate resolve --applied "20240101000000_init"
```

### Migration Best Practices

```prisma
// prisma/schema.prisma

// Add new nullable field (safe)
model User {
  id        Int      @id @default(autoincrement())
  email     String   @unique
  name      String?
  // New field - nullable, no default needed
  phone     String?  // Safe to add
}

// Add new field with default (safe)
model User {
  id        Int      @id @default(autoincrement())
  email     String   @unique
  name      String?
  // New field with default - safe
  isVerified Boolean @default(false)
}

// Rename field (requires manual migration)
// Step 1: Add new field
// Step 2: Migrate data
// Step 3: Remove old field
```

### Custom Migrations

```sql
-- prisma/migrations/20240101120000_add_full_text_search/migration.sql

-- Add full text search index (PostgreSQL)
CREATE INDEX posts_search_idx ON posts
USING gin(to_tsvector('english', title || ' ' || COALESCE(content, '')));

-- Create function for full text search
CREATE OR REPLACE FUNCTION search_posts(search_query TEXT)
RETURNS SETOF posts AS $$
BEGIN
  RETURN QUERY
  SELECT * FROM posts
  WHERE to_tsvector('english', title || ' ' || COALESCE(content, ''))
        @@ plainto_tsquery('english', search_query)
  ORDER BY ts_rank(
    to_tsvector('english', title || ' ' || COALESCE(content, '')),
    plainto_tsquery('english', search_query)
  ) DESC;
END;
$$ LANGUAGE plpgsql;
```

### Seeding

```javascript
// prisma/seed.js
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create admin user
  const adminPassword = await bcrypt.hash('admin123', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: {},
    create: {
      email: 'admin@example.com',
      name: 'Admin User',
      role: 'ADMIN',
      isActive: true,
      isVerified: true,
      profile: {
        create: {
          bio: 'System Administrator',
        },
      },
    },
  });

  console.log('Created admin user:', admin.email);

  // Create categories
  const categories = await Promise.all([
    prisma.category.upsert({
      where: { slug: 'technology' },
      update: {},
      create: { name: 'Technology', slug: 'technology' },
    }),
    prisma.category.upsert({
      where: { slug: 'science' },
      update: {},
      create: { name: 'Science', slug: 'science' },
    }),
    prisma.category.upsert({
      where: { slug: 'programming' },
      update: {},
      create: { name: 'Programming', slug: 'programming' },
    }),
  ]);

  console.log('Created categories:', categories.length);

  // Create sample posts
  const posts = await Promise.all([
    prisma.post.upsert({
      where: { slug: 'getting-started-with-prisma' },
      update: {},
      create: {
        title: 'Getting Started with Prisma',
        slug: 'getting-started-with-prisma',
        content: 'Learn how to use Prisma ORM in your Node.js applications.',
        published: true,
        publishedAt: new Date(),
        authorId: admin.id,
        categories: {
          connect: [
            { slug: 'technology' },
            { slug: 'programming' },
          ],
        },
        tags: {
          connectOrCreate: [
            { where: { name: 'prisma' }, create: { name: 'prisma' } },
            { where: { name: 'nodejs' }, create: { name: 'nodejs' } },
            { where: { name: 'database' }, create: { name: 'database' } },
          ],
        },
      },
    }),
  ]);

  console.log('Created posts:', posts.length);

  console.log('Seeding completed!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

```json
// package.json
{
  "prisma": {
    "seed": "node prisma/seed.js"
  }
}
```

## 8. Raw Queries and SQL Integration

### Raw SQL Queries

```javascript
// src/services/rawQueryService.js
const { prisma } = require('../lib/prisma');
const { Prisma } = require('@prisma/client');

// Execute raw query with results
async function searchPostsFullText(searchTerm) {
  const posts = await prisma.$queryRaw`
    SELECT
      id,
      title,
      content,
      ts_rank(
        to_tsvector('english', title || ' ' || COALESCE(content, '')),
        plainto_tsquery('english', ${searchTerm})
      ) as rank
    FROM posts
    WHERE to_tsvector('english', title || ' ' || COALESCE(content, ''))
          @@ plainto_tsquery('english', ${searchTerm})
    ORDER BY rank DESC
    LIMIT 20
  `;

  return posts;
}

// Raw query with dynamic values (safe)
async function getPostsByAuthorRaw(authorId) {
  const posts = await prisma.$queryRaw`
    SELECT p.*, u.name as author_name
    FROM posts p
    JOIN users u ON p.author_id = u.id
    WHERE p.author_id = ${authorId}
    ORDER BY p.created_at DESC
  `;

  return posts;
}

// Execute raw query without results
async function updatePostViewCounts() {
  const result = await prisma.$executeRaw`
    UPDATE posts
    SET view_count = view_count + 1
    WHERE id IN (
      SELECT post_id FROM post_views
      WHERE viewed_at > NOW() - INTERVAL '1 day'
    )
  `;

  return result; // Number of affected rows
}

// Raw query with unsafe dynamic input (use Prisma.sql)
async function dynamicFilter(table, column, value) {
  // UNSAFE - don't do this:
  // const result = await prisma.$queryRawUnsafe(`SELECT * FROM ${table} WHERE ${column} = ${value}`);

  // Safe approach - validate inputs
  const allowedTables = ['users', 'posts', 'categories'];
  const allowedColumns = ['id', 'name', 'email', 'title'];

  if (!allowedTables.includes(table) || !allowedColumns.includes(column)) {
    throw new Error('Invalid table or column');
  }

  const result = await prisma.$queryRawUnsafe(
    `SELECT * FROM ${table} WHERE ${column} = $1`,
    value
  );

  return result;
}

// Complex aggregation with raw SQL
async function getAuthorStats() {
  const stats = await prisma.$queryRaw`
    SELECT
      u.id,
      u.name,
      u.email,
      COUNT(p.id) as total_posts,
      COUNT(CASE WHEN p.published THEN 1 END) as published_posts,
      COALESCE(SUM(p.view_count), 0) as total_views,
      COALESCE(AVG(p.view_count), 0) as avg_views,
      MAX(p.created_at) as last_post_date
    FROM users u
    LEFT JOIN posts p ON u.id = p.author_id
    GROUP BY u.id, u.name, u.email
    ORDER BY total_posts DESC
  `;

  return stats;
}

// Query with IN clause
async function getPostsByIds(ids) {
  const posts = await prisma.$queryRaw`
    SELECT * FROM posts
    WHERE id = ANY(${ids}::int[])
    ORDER BY created_at DESC
  `;

  return posts;
}

module.exports = {
  searchPostsFullText,
  getPostsByAuthorRaw,
  updatePostViewCounts,
  dynamicFilter,
  getAuthorStats,
  getPostsByIds,
};
```

### Type-Safe Raw Queries

```javascript
// src/services/typeSafeRawService.js
const { prisma } = require('../lib/prisma');
const { Prisma } = require('@prisma/client');

// Build query with Prisma.sql
async function buildDynamicQuery(filters) {
  const conditions = [];

  if (filters.published !== undefined) {
    conditions.push(Prisma.sql`published = ${filters.published}`);
  }

  if (filters.authorId) {
    conditions.push(Prisma.sql`author_id = ${filters.authorId}`);
  }

  if (filters.search) {
    conditions.push(Prisma.sql`
      (title ILIKE ${'%' + filters.search + '%'} OR content ILIKE ${'%' + filters.search + '%'})
    `);
  }

  const whereClause = conditions.length > 0
    ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
    : Prisma.empty;

  const posts = await prisma.$queryRaw`
    SELECT * FROM posts
    ${whereClause}
    ORDER BY created_at DESC
    LIMIT ${filters.limit || 10}
  `;

  return posts;
}

// Join with raw SQL
async function getPostsWithAuthorInfo() {
  const columns = Prisma.sql`
    p.id,
    p.title,
    p.slug,
    p.published,
    p.view_count,
    p.created_at,
    json_build_object(
      'id', u.id,
      'name', u.name,
      'email', u.email
    ) as author
  `;

  const posts = await prisma.$queryRaw`
    SELECT ${columns}
    FROM posts p
    INNER JOIN users u ON p.author_id = u.id
    WHERE p.published = true
    ORDER BY p.created_at DESC
  `;

  return posts;
}

module.exports = {
  buildDynamicQuery,
  getPostsWithAuthorInfo,
};
```

## 9. Performance Optimization

### Query Optimization

```javascript
// src/services/optimizedQueryService.js
const { prisma } = require('../lib/prisma');

// Select only needed fields
async function getPostListOptimized(page, limit) {
  const posts = await prisma.post.findMany({
    where: { published: true },
    select: {
      id: true,
      title: true,
      slug: true,
      createdAt: true,
      author: {
        select: {
          id: true,
          name: true,
        },
      },
      _count: {
        select: { comments: true },
      },
    },
    skip: (page - 1) * limit,
    take: limit,
    orderBy: { createdAt: 'desc' },
  });

  return posts;
}

// Avoid N+1 queries with include
async function getPostsWithRelations() {
  // BAD: N+1 query problem
  // const posts = await prisma.post.findMany();
  // for (const post of posts) {
  //   post.author = await prisma.user.findUnique({ where: { id: post.authorId } });
  // }

  // GOOD: Single query with join
  const posts = await prisma.post.findMany({
    include: {
      author: {
        select: { id: true, name: true },
      },
      categories: true,
    },
  });

  return posts;
}

// Cursor-based pagination (efficient for large datasets)
async function getPostsCursor(cursor, limit = 10) {
  const posts = await prisma.post.findMany({
    take: limit + 1, // Fetch one extra to check if there's more
    ...(cursor && {
      cursor: { id: cursor },
      skip: 1, // Skip the cursor item
    }),
    orderBy: { id: 'desc' },
    include: {
      author: {
        select: { id: true, name: true },
      },
    },
  });

  const hasMore = posts.length > limit;
  const items = hasMore ? posts.slice(0, -1) : posts;
  const nextCursor = hasMore ? items[items.length - 1].id : null;

  return {
    items,
    nextCursor,
    hasMore,
  };
}

// Batch loading for related data
async function batchLoadAuthors(authorIds) {
  const authors = await prisma.user.findMany({
    where: {
      id: { in: authorIds },
    },
    select: {
      id: true,
      name: true,
      email: true,
    },
  });

  // Create lookup map
  return new Map(authors.map(a => [a.id, a]));
}

module.exports = {
  getPostListOptimized,
  getPostsWithRelations,
  getPostsCursor,
  batchLoadAuthors,
};
```

### Connection Management

```javascript
// src/lib/prismaPool.js
const { PrismaClient } = require('@prisma/client');

// Configure connection pool
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },
  // Connection pool settings are in the URL or here
});

// Graceful shutdown
process.on('beforeExit', async () => {
  await prisma.$disconnect();
});

// Health check
async function checkDatabaseConnection() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { status: 'healthy' };
  } catch (error) {
    return { status: 'unhealthy', error: error.message };
  }
}

// Metrics
async function getDatabaseMetrics() {
  const metrics = await prisma.$metrics.json();
  return metrics;
}

module.exports = { prisma, checkDatabaseConnection, getDatabaseMetrics };
```

### Query Caching

```javascript
// src/services/cachedQueryService.js
const { prisma } = require('../lib/prisma');
const Redis = require('ioredis');

const redis = new Redis(process.env.REDIS_URL);

// Cache wrapper
async function cachedQuery(key, queryFn, ttl = 300) {
  // Try cache first
  const cached = await redis.get(key);
  if (cached) {
    return JSON.parse(cached);
  }

  // Execute query
  const result = await queryFn();

  // Cache result
  await redis.setex(key, ttl, JSON.stringify(result));

  return result;
}

// Cached find many
async function getPopularPostsCached() {
  return cachedQuery(
    'posts:popular',
    async () => {
      return prisma.post.findMany({
        where: { published: true },
        orderBy: { viewCount: 'desc' },
        take: 10,
        include: {
          author: { select: { id: true, name: true } },
        },
      });
    },
    600 // 10 minutes cache
  );
}

// Invalidate cache on update
async function updatePostWithCacheInvalidation(id, data) {
  const post = await prisma.post.update({
    where: { id },
    data,
  });

  // Invalidate related caches
  await redis.del(`post:${id}`);
  await redis.del('posts:popular');
  await redis.del(`author:${post.authorId}:posts`);

  return post;
}

module.exports = {
  cachedQuery,
  getPopularPostsCached,
  updatePostWithCacheInvalidation,
};
```

## 10. Best Practices

### Repository Pattern with Prisma

```javascript
// src/repositories/baseRepository.js
class BaseRepository {
  constructor(prisma, model) {
    this.prisma = prisma;
    this.model = model;
  }

  async findById(id, options = {}) {
    return this.prisma[this.model].findUnique({
      where: { id },
      ...options,
    });
  }

  async findMany(options = {}) {
    return this.prisma[this.model].findMany(options);
  }

  async create(data, options = {}) {
    return this.prisma[this.model].create({
      data,
      ...options,
    });
  }

  async update(id, data, options = {}) {
    return this.prisma[this.model].update({
      where: { id },
      data,
      ...options,
    });
  }

  async delete(id) {
    return this.prisma[this.model].delete({
      where: { id },
    });
  }

  async count(where = {}) {
    return this.prisma[this.model].count({ where });
  }

  async paginate(options = {}) {
    const { page = 1, limit = 10, where = {}, orderBy = {}, include } = options;

    const [data, total] = await Promise.all([
      this.prisma[this.model].findMany({
        where,
        orderBy,
        include,
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.count(where),
    ]);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1,
      },
    };
  }
}

module.exports = { BaseRepository };
```

```javascript
// src/repositories/userRepository.js
const { prisma } = require('../lib/prisma');
const { BaseRepository } = require('./baseRepository');

class UserRepository extends BaseRepository {
  constructor() {
    super(prisma, 'user');
  }

  async findByEmail(email) {
    return this.prisma.user.findUnique({
      where: { email },
    });
  }

  async findWithPosts(id) {
    return this.prisma.user.findUnique({
      where: { id },
      include: {
        posts: {
          where: { published: true },
          orderBy: { createdAt: 'desc' },
        },
        profile: true,
      },
    });
  }

  async findActiveUsers(options = {}) {
    return this.paginate({
      ...options,
      where: {
        ...options.where,
        isActive: true,
        status: 'ACTIVE',
      },
    });
  }

  async updateLastLogin(id) {
    return this.update(id, {
      lastLoginAt: new Date(),
    });
  }

  async getTopAuthors(limit = 10) {
    return this.prisma.user.findMany({
      where: {
        posts: { some: { published: true } },
      },
      include: {
        _count: {
          select: { posts: { where: { published: true } } },
        },
      },
      orderBy: {
        posts: { _count: 'desc' },
      },
      take: limit,
    });
  }
}

module.exports = { UserRepository };
```

### Error Handling

```javascript
// src/utils/prismaErrors.js
const { Prisma } = require('@prisma/client');

class DatabaseError extends Error {
  constructor(message, code, meta = {}) {
    super(message);
    this.name = 'DatabaseError';
    this.code = code;
    this.meta = meta;
  }
}

function handlePrismaError(error) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case 'P2002':
        // Unique constraint violation
        const field = error.meta?.target?.[0] || 'field';
        return new DatabaseError(
          `A record with this ${field} already exists`,
          'UNIQUE_CONSTRAINT',
          { field }
        );

      case 'P2003':
        // Foreign key constraint violation
        return new DatabaseError(
          'Referenced record does not exist',
          'FOREIGN_KEY_CONSTRAINT',
          error.meta
        );

      case 'P2025':
        // Record not found
        return new DatabaseError(
          'Record not found',
          'NOT_FOUND',
          error.meta
        );

      case 'P2014':
        // Relation violation
        return new DatabaseError(
          'Invalid relation data',
          'RELATION_VIOLATION',
          error.meta
        );

      default:
        return new DatabaseError(
          'Database operation failed',
          error.code,
          error.meta
        );
    }
  }

  if (error instanceof Prisma.PrismaClientValidationError) {
    return new DatabaseError(
      'Invalid data provided',
      'VALIDATION_ERROR',
      { message: error.message }
    );
  }

  if (error instanceof Prisma.PrismaClientInitializationError) {
    return new DatabaseError(
      'Database connection failed',
      'CONNECTION_ERROR',
      { message: error.message }
    );
  }

  return error;
}

// Usage wrapper
async function withErrorHandling(operation) {
  try {
    return await operation();
  } catch (error) {
    throw handlePrismaError(error);
  }
}

module.exports = { DatabaseError, handlePrismaError, withErrorHandling };
```

### Middleware and Extensions

```javascript
// src/lib/prismaExtended.js
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient().$extends({
  // Add computed fields
  result: {
    user: {
      fullName: {
        needs: { name: true },
        compute(user) {
          return user.name || 'Anonymous';
        },
      },
    },
    post: {
      excerpt: {
        needs: { content: true },
        compute(post) {
          if (!post.content) return '';
          return post.content.length > 200
            ? post.content.substring(0, 200) + '...'
            : post.content;
        },
      },
    },
  },

  // Add custom methods
  model: {
    user: {
      async findByEmailWithPosts(email) {
        return prisma.user.findUnique({
          where: { email },
          include: {
            posts: {
              where: { published: true },
            },
          },
        });
      },

      async softDelete(id) {
        return prisma.user.update({
          where: { id },
          data: {
            status: 'DELETED',
            isActive: false,
            deletedAt: new Date(),
          },
        });
      },
    },

    post: {
      async publish(id) {
        return prisma.post.update({
          where: { id },
          data: {
            published: true,
            publishedAt: new Date(),
          },
        });
      },

      async incrementViews(id) {
        return prisma.post.update({
          where: { id },
          data: {
            viewCount: { increment: 1 },
          },
        });
      },
    },
  },

  // Query hooks
  query: {
    user: {
      async findMany({ args, query }) {
        // Automatically exclude deleted users
        args.where = {
          ...args.where,
          status: { not: 'DELETED' },
        };
        return query(args);
      },
    },

    $allOperations({ operation, model, args, query }) {
      const start = Date.now();
      return query(args).finally(() => {
        const duration = Date.now() - start;
        if (duration > 1000) {
          console.warn(`Slow query: ${model}.${operation} took ${duration}ms`);
        }
      });
    },
  },
});

module.exports = { prisma };
```

### Testing with Prisma

```javascript
// src/tests/setup.js
const { PrismaClient } = require('@prisma/client');
const { execSync } = require('child_process');

const prisma = new PrismaClient();

// Reset database before tests
async function resetDatabase() {
  // Use test database
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

  // Reset migrations
  execSync('npx prisma migrate reset --force', {
    env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL },
  });
}

// Clean up after each test
async function cleanDatabase() {
  const tablenames = await prisma.$queryRaw`
    SELECT tablename FROM pg_tables WHERE schemaname='public'
  `;

  const tables = tablenames
    .map(({ tablename }) => tablename)
    .filter(name => name !== '_prisma_migrations')
    .map(name => `"public"."${name}"`);

  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE ${tables.join(', ')} CASCADE;`
  );
}

// Create test data factory
function createUserFactory(overrides = {}) {
  return {
    email: `test-${Date.now()}@example.com`,
    name: 'Test User',
    role: 'USER',
    isActive: true,
    ...overrides,
  };
}

function createPostFactory(authorId, overrides = {}) {
  const timestamp = Date.now();
  return {
    title: `Test Post ${timestamp}`,
    slug: `test-post-${timestamp}`,
    content: 'Test content',
    authorId,
    published: false,
    ...overrides,
  };
}

module.exports = {
  prisma,
  resetDatabase,
  cleanDatabase,
  createUserFactory,
  createPostFactory,
};
```

```javascript
// src/tests/userRepository.test.js
const { prisma, cleanDatabase, createUserFactory } = require('./setup');
const { UserRepository } = require('../repositories/userRepository');

const userRepository = new UserRepository();

beforeEach(async () => {
  await cleanDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('UserRepository', () => {
  describe('create', () => {
    it('should create a new user', async () => {
      const userData = createUserFactory();

      const user = await userRepository.create(userData);

      expect(user).toHaveProperty('id');
      expect(user.email).toBe(userData.email);
      expect(user.name).toBe(userData.name);
    });

    it('should throw on duplicate email', async () => {
      const userData = createUserFactory();
      await userRepository.create(userData);

      await expect(userRepository.create(userData))
        .rejects
        .toThrow();
    });
  });

  describe('findByEmail', () => {
    it('should find user by email', async () => {
      const userData = createUserFactory();
      await userRepository.create(userData);

      const user = await userRepository.findByEmail(userData.email);

      expect(user).not.toBeNull();
      expect(user.email).toBe(userData.email);
    });

    it('should return null for non-existent email', async () => {
      const user = await userRepository.findByEmail('nonexistent@example.com');

      expect(user).toBeNull();
    });
  });

  describe('paginate', () => {
    it('should return paginated results', async () => {
      // Create 15 users
      for (let i = 0; i < 15; i++) {
        await userRepository.create(createUserFactory());
      }

      const result = await userRepository.paginate({ page: 1, limit: 10 });

      expect(result.data).toHaveLength(10);
      expect(result.meta.total).toBe(15);
      expect(result.meta.totalPages).toBe(2);
      expect(result.meta.hasNext).toBe(true);
    });
  });
});
```

## Questions to Consider

1. How would you handle schema migrations with zero downtime in production?
2. What strategies would you use to optimize Prisma queries for large datasets?
3. How would you implement database sharding with Prisma?
4. What are the trade-offs between using Prisma Client and raw SQL?
5. How would you implement audit logging for all database changes?
6. What approaches would you use to test database transactions?
7. How would you handle connection pooling in a serverless environment?
8. What strategies would you use for implementing soft deletes globally?
