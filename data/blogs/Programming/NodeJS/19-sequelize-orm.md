---
title: "Part 19: Sequelize ORM"
description: "Master Sequelize ORM with model definition, associations, complex queries, migrations, transactions, and advanced patterns"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "sequelize", "orm", "sql", "migrations", "database"]
difficulty: "Intermediate"
readtime: "32"
---

# Part 19: Sequelize ORM

Sequelize is a powerful promise-based ORM for Node.js supporting PostgreSQL, MySQL, MariaDB, SQLite, and SQL Server. This guide covers model definition, associations, queries, migrations, and advanced patterns.

## Table of Contents
1. Sequelize Fundamentals
2. Model Definition
3. Associations and Relationships
4. Querying Data
5. Transactions
6. Migrations and Seeders
7. Hooks and Validation
8. Advanced Patterns

## Sequelize Fundamentals

### Installation and Setup

```javascript
// Install dependencies
// npm install sequelize pg pg-hstore

const { Sequelize, DataTypes, Op } = require('sequelize');

// Basic connection
const sequelize = new Sequelize('database', 'username', 'password', {
  host: 'localhost',
  dialect: 'postgres',

  // Connection pool
  pool: {
    max: 10,
    min: 2,
    acquire: 30000,
    idle: 10000
  },

  // Logging
  logging: console.log, // or false to disable

  // Timezone
  timezone: '+00:00',

  // Define options for all models
  define: {
    timestamps: true,
    underscored: true,
    freezeTableName: true
  }
});

// Test connection
async function testConnection() {
  try {
    await sequelize.authenticate();
    console.log('Connection established successfully.');
  } catch (error) {
    console.error('Unable to connect:', error);
  }
}

// Connection with URL
const sequelize2 = new Sequelize(process.env.DATABASE_URL, {
  dialect: 'postgres',
  dialectOptions: {
    ssl: {
      require: true,
      rejectUnauthorized: false
    }
  }
});
```

### Database Configuration Class

```javascript
const { Sequelize } = require('sequelize');

class Database {
  constructor() {
    this.sequelize = null;
    this.models = {};
  }

  async connect(config) {
    this.sequelize = new Sequelize({
      dialect: config.dialect || 'postgres',
      host: config.host || 'localhost',
      port: config.port || 5432,
      database: config.database,
      username: config.username,
      password: config.password,

      pool: {
        max: config.poolMax || 10,
        min: config.poolMin || 2,
        acquire: config.poolAcquire || 30000,
        idle: config.poolIdle || 10000
      },

      logging: config.logging !== false ? console.log : false,

      define: {
        timestamps: true,
        underscored: true,
        paranoid: config.softDelete || false
      },

      retry: {
        max: 3
      }
    });

    await this.sequelize.authenticate();
    console.log('Database connected');

    return this.sequelize;
  }

  registerModel(name, model) {
    this.models[name] = model;
  }

  getModel(name) {
    return this.models[name];
  }

  async sync(options = {}) {
    await this.sequelize.sync(options);
    console.log('Database synchronized');
  }

  async close() {
    await this.sequelize.close();
    console.log('Database connection closed');
  }

  async healthCheck() {
    try {
      await this.sequelize.authenticate();
      return { healthy: true };
    } catch (error) {
      return { healthy: false, error: error.message };
    }
  }
}

// Singleton
const database = new Database();
module.exports = database;
```

## Model Definition

### Basic Model

```javascript
const { DataTypes, Model } = require('sequelize');

// Using define method
const User = sequelize.define('User', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  email: {
    type: DataTypes.STRING(255),
    allowNull: false,
    unique: true,
    validate: {
      isEmail: true
    }
  },
  password: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  firstName: {
    type: DataTypes.STRING(100),
    allowNull: false,
    field: 'first_name' // Column name in database
  },
  lastName: {
    type: DataTypes.STRING(100),
    allowNull: false,
    field: 'last_name'
  },
  role: {
    type: DataTypes.ENUM('user', 'admin', 'moderator'),
    defaultValue: 'user'
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    field: 'is_active'
  },
  metadata: {
    type: DataTypes.JSONB,
    defaultValue: {}
  },
  lastLoginAt: {
    type: DataTypes.DATE,
    field: 'last_login_at'
  }
}, {
  tableName: 'users',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  paranoid: true, // Soft delete
  deletedAt: 'deleted_at',

  indexes: [
    { fields: ['email'], unique: true },
    { fields: ['role'] },
    { fields: ['is_active'] },
    { fields: ['created_at'] }
  ]
});

// Class-based model
class Post extends Model {
  // Instance methods
  getExcerpt(length = 100) {
    if (this.content.length <= length) return this.content;
    return this.content.substring(0, length) + '...';
  }

  // Static methods
  static async findPublished() {
    return this.findAll({
      where: { status: 'published' },
      order: [['publishedAt', 'DESC']]
    });
  }
}

Post.init({
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  title: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  slug: {
    type: DataTypes.STRING(255),
    allowNull: false,
    unique: true
  },
  content: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  status: {
    type: DataTypes.ENUM('draft', 'published', 'archived'),
    defaultValue: 'draft'
  },
  publishedAt: {
    type: DataTypes.DATE,
    field: 'published_at'
  },
  viewCount: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    field: 'view_count'
  },
  tags: {
    type: DataTypes.ARRAY(DataTypes.STRING),
    defaultValue: []
  }
}, {
  sequelize,
  tableName: 'posts',
  timestamps: true,
  underscored: true
});
```

### Data Types Reference

```javascript
const { DataTypes } = require('sequelize');

const DataTypesExample = sequelize.define('DataTypesExample', {
  // Strings
  stringField: DataTypes.STRING,           // VARCHAR(255)
  stringLength: DataTypes.STRING(100),     // VARCHAR(100)
  textField: DataTypes.TEXT,               // TEXT
  textTiny: DataTypes.TEXT('tiny'),        // TINYTEXT

  // Numbers
  integerField: DataTypes.INTEGER,         // INTEGER
  bigIntField: DataTypes.BIGINT,           // BIGINT
  floatField: DataTypes.FLOAT,             // FLOAT
  doubleField: DataTypes.DOUBLE,           // DOUBLE
  decimalField: DataTypes.DECIMAL(10, 2),  // DECIMAL(10, 2)

  // Boolean
  booleanField: DataTypes.BOOLEAN,         // BOOLEAN

  // Date/Time
  dateField: DataTypes.DATE,               // TIMESTAMP WITH TIME ZONE
  dateOnlyField: DataTypes.DATEONLY,       // DATE
  timeField: DataTypes.TIME,               // TIME

  // UUID
  uuidField: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4
  },

  // JSON
  jsonField: DataTypes.JSON,               // JSON
  jsonbField: DataTypes.JSONB,             // JSONB (PostgreSQL)

  // Arrays (PostgreSQL)
  arrayField: DataTypes.ARRAY(DataTypes.STRING),
  intArrayField: DataTypes.ARRAY(DataTypes.INTEGER),

  // Enum
  enumField: DataTypes.ENUM('value1', 'value2', 'value3'),

  // Binary
  blobField: DataTypes.BLOB,               // BLOB
  blobMedium: DataTypes.BLOB('medium'),    // MEDIUMBLOB

  // Range (PostgreSQL)
  rangeField: DataTypes.RANGE(DataTypes.INTEGER),
  dateRangeField: DataTypes.RANGE(DataTypes.DATE),

  // Geometry (PostGIS)
  geometryField: DataTypes.GEOMETRY,
  pointField: DataTypes.GEOMETRY('POINT'),

  // Virtual field (computed, not stored)
  fullName: {
    type: DataTypes.VIRTUAL,
    get() {
      return `${this.firstName} ${this.lastName}`;
    }
  }
});
```

### Getters and Setters

```javascript
const User = sequelize.define('User', {
  firstName: {
    type: DataTypes.STRING,
    get() {
      const rawValue = this.getDataValue('firstName');
      return rawValue ? rawValue.charAt(0).toUpperCase() + rawValue.slice(1) : null;
    },
    set(value) {
      this.setDataValue('firstName', value.toLowerCase());
    }
  },

  password: {
    type: DataTypes.STRING,
    set(value) {
      // Hash password before storing
      const bcrypt = require('bcrypt');
      const hash = bcrypt.hashSync(value, 10);
      this.setDataValue('password', hash);
    }
  },

  email: {
    type: DataTypes.STRING,
    set(value) {
      this.setDataValue('email', value.toLowerCase().trim());
    }
  }
}, {
  // Model-level getters
  getterMethods: {
    fullName() {
      return `${this.firstName} ${this.lastName}`;
    }
  },

  setterMethods: {
    fullName(value) {
      const [first, last] = value.split(' ');
      this.setDataValue('firstName', first);
      this.setDataValue('lastName', last);
    }
  }
});
```

## Associations and Relationships

### Defining Associations

```javascript
// Models
const User = sequelize.define('User', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  name: DataTypes.STRING
});

const Profile = sequelize.define('Profile', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  bio: DataTypes.TEXT,
  avatarUrl: DataTypes.STRING
});

const Post = sequelize.define('Post', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  title: DataTypes.STRING,
  content: DataTypes.TEXT
});

const Comment = sequelize.define('Comment', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  content: DataTypes.TEXT
});

const Tag = sequelize.define('Tag', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  name: DataTypes.STRING
});

const PostTag = sequelize.define('PostTag', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 }
});

// One-to-One
User.hasOne(Profile, {
  foreignKey: 'userId',
  as: 'profile',
  onDelete: 'CASCADE'
});
Profile.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

// One-to-Many
User.hasMany(Post, {
  foreignKey: 'authorId',
  as: 'posts',
  onDelete: 'CASCADE'
});
Post.belongsTo(User, {
  foreignKey: 'authorId',
  as: 'author'
});

// One-to-Many (Post -> Comments)
Post.hasMany(Comment, {
  foreignKey: 'postId',
  as: 'comments',
  onDelete: 'CASCADE'
});
Comment.belongsTo(Post, {
  foreignKey: 'postId',
  as: 'post'
});

// Self-referencing (Comment replies)
Comment.hasMany(Comment, {
  foreignKey: 'parentId',
  as: 'replies'
});
Comment.belongsTo(Comment, {
  foreignKey: 'parentId',
  as: 'parent'
});

// Many-to-Many
Post.belongsToMany(Tag, {
  through: PostTag,
  foreignKey: 'postId',
  otherKey: 'tagId',
  as: 'tags'
});
Tag.belongsToMany(Post, {
  through: PostTag,
  foreignKey: 'tagId',
  otherKey: 'postId',
  as: 'posts'
});

// Many-to-Many with additional attributes
const UserFollower = sequelize.define('UserFollower', {
  followedAt: DataTypes.DATE
});

User.belongsToMany(User, {
  through: UserFollower,
  as: 'followers',
  foreignKey: 'followingId',
  otherKey: 'followerId'
});

User.belongsToMany(User, {
  through: UserFollower,
  as: 'following',
  foreignKey: 'followerId',
  otherKey: 'followingId'
});
```

### Working with Associations

```javascript
// Create with associations
async function createUserWithProfile(userData, profileData) {
  const user = await User.create({
    ...userData,
    profile: profileData
  }, {
    include: [{ model: Profile, as: 'profile' }]
  });
  return user;
}

// Create related records
async function createPostForUser(userId, postData) {
  const user = await User.findByPk(userId);
  return user.createPost(postData);
}

// Add to many-to-many
async function addTagsToPost(postId, tagIds) {
  const post = await Post.findByPk(postId);
  await post.addTags(tagIds);
  return post;
}

// Set many-to-many (replace all)
async function setPostTags(postId, tagIds) {
  const post = await Post.findByPk(postId);
  await post.setTags(tagIds);
  return post;
}

// Remove from many-to-many
async function removeTagFromPost(postId, tagId) {
  const post = await Post.findByPk(postId);
  await post.removeTag(tagId);
}

// Query with associations
async function getUserWithPosts(userId) {
  return User.findByPk(userId, {
    include: [
      {
        model: Profile,
        as: 'profile'
      },
      {
        model: Post,
        as: 'posts',
        include: [
          {
            model: Tag,
            as: 'tags'
          },
          {
            model: Comment,
            as: 'comments',
            limit: 5,
            order: [['createdAt', 'DESC']]
          }
        ]
      }
    ]
  });
}

// Eager loading with conditions
async function getPublishedPostsWithAuthors() {
  return Post.findAll({
    where: { status: 'published' },
    include: [
      {
        model: User,
        as: 'author',
        attributes: ['id', 'name'],
        required: true // INNER JOIN
      },
      {
        model: Tag,
        as: 'tags',
        through: { attributes: [] } // Exclude junction table
      }
    ],
    order: [['publishedAt', 'DESC']]
  });
}

// Nested eager loading
async function getPostWithNestedComments(postId) {
  return Post.findByPk(postId, {
    include: [
      {
        model: Comment,
        as: 'comments',
        where: { parentId: null }, // Only top-level
        include: [
          {
            model: Comment,
            as: 'replies',
            include: [
              {
                model: User,
                as: 'author',
                attributes: ['id', 'name']
              }
            ]
          },
          {
            model: User,
            as: 'author',
            attributes: ['id', 'name']
          }
        ]
      }
    ]
  });
}
```

## Querying Data

### Basic Queries

```javascript
const { Op } = require('sequelize');

// Find all
const users = await User.findAll();

// Find with conditions
const activeUsers = await User.findAll({
  where: { isActive: true }
});

// Find one
const user = await User.findOne({
  where: { email: 'john@example.com' }
});

// Find by primary key
const userById = await User.findByPk(userId);

// Find or create
const [user, created] = await User.findOrCreate({
  where: { email: 'john@example.com' },
  defaults: {
    name: 'John Doe',
    role: 'user'
  }
});

// Count
const count = await User.count({
  where: { isActive: true }
});

// Sum, Min, Max, Avg
const totalViews = await Post.sum('viewCount');
const maxViews = await Post.max('viewCount');
const minViews = await Post.min('viewCount');
const avgViews = await Post.aggregate('viewCount', 'avg');
```

### Query Operators

```javascript
const { Op } = require('sequelize');

// Comparison operators
const users = await User.findAll({
  where: {
    // Equal
    role: 'admin',

    // Not equal
    status: { [Op.ne]: 'deleted' },

    // Greater than / Less than
    age: {
      [Op.gt]: 18,
      [Op.lt]: 65
    },

    // Greater/Less than or equal
    score: {
      [Op.gte]: 50,
      [Op.lte]: 100
    },

    // Between
    createdAt: {
      [Op.between]: [startDate, endDate]
    },

    // IN
    role: {
      [Op.in]: ['admin', 'moderator']
    },

    // NOT IN
    status: {
      [Op.notIn]: ['banned', 'deleted']
    },

    // LIKE
    name: {
      [Op.like]: '%John%'
    },

    // ILIKE (case insensitive, PostgreSQL)
    email: {
      [Op.iLike]: '%@gmail.com'
    },

    // Starts with / Ends with
    name: {
      [Op.startsWith]: 'John'
    },
    username: {
      [Op.endsWith]: '_admin'
    },

    // NULL checks
    deletedAt: {
      [Op.is]: null
    },
    verifiedAt: {
      [Op.not]: null
    },

    // Array contains (PostgreSQL)
    tags: {
      [Op.contains]: ['nodejs']
    },

    // Array overlap
    tags: {
      [Op.overlap]: ['nodejs', 'javascript']
    },

    // JSONB (PostgreSQL)
    'metadata.country': 'USA',
    metadata: {
      [Op.contains]: { verified: true }
    }
  }
});

// Logical operators
const filteredUsers = await User.findAll({
  where: {
    // AND (implicit)
    isActive: true,
    role: 'user',

    // OR
    [Op.or]: [
      { role: 'admin' },
      { isVerified: true }
    ],

    // AND (explicit)
    [Op.and]: [
      { age: { [Op.gte]: 18 } },
      { age: { [Op.lte]: 65 } }
    ],

    // NOT
    [Op.not]: {
      status: 'banned'
    }
  }
});
```

### Advanced Queries

```javascript
// Ordering
const posts = await Post.findAll({
  order: [
    ['publishedAt', 'DESC'],
    ['title', 'ASC'],
    // Order by association
    [{ model: User, as: 'author' }, 'name', 'ASC']
  ]
});

// Pagination
const page = 1;
const limit = 20;
const { rows, count } = await Post.findAndCountAll({
  where: { status: 'published' },
  limit,
  offset: (page - 1) * limit,
  order: [['createdAt', 'DESC']]
});

// Select specific attributes
const users = await User.findAll({
  attributes: ['id', 'name', 'email']
});

// Exclude attributes
const usersNoPassword = await User.findAll({
  attributes: { exclude: ['password'] }
});

// Rename attributes
const users = await User.findAll({
  attributes: [
    'id',
    ['first_name', 'firstName'],
    [sequelize.fn('UPPER', sequelize.col('name')), 'upperName']
  ]
});

// Aggregate functions
const stats = await Post.findAll({
  attributes: [
    'status',
    [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
    [sequelize.fn('SUM', sequelize.col('view_count')), 'totalViews'],
    [sequelize.fn('AVG', sequelize.col('view_count')), 'avgViews']
  ],
  group: ['status']
});

// Subqueries
const usersWithPostCount = await User.findAll({
  attributes: {
    include: [
      [
        sequelize.literal(`(
          SELECT COUNT(*)
          FROM posts
          WHERE posts.author_id = "User".id
        )`),
        'postCount'
      ]
    ]
  }
});

// Raw queries
const [results, metadata] = await sequelize.query(
  'SELECT * FROM users WHERE role = :role',
  {
    replacements: { role: 'admin' },
    type: sequelize.QueryTypes.SELECT
  }
);

// Using query builder for complex queries
const posts = await Post.findAll({
  where: sequelize.where(
    sequelize.fn('LOWER', sequelize.col('title')),
    { [Op.like]: '%javascript%' }
  )
});
```

## Transactions

### Basic Transactions

```javascript
// Managed transaction (auto-commit/rollback)
async function transferCredits(fromUserId, toUserId, amount) {
  const result = await sequelize.transaction(async (t) => {
    const fromUser = await User.findByPk(fromUserId, {
      lock: true,
      transaction: t
    });

    if (fromUser.credits < amount) {
      throw new Error('Insufficient credits');
    }

    await fromUser.decrement('credits', {
      by: amount,
      transaction: t
    });

    const toUser = await User.findByPk(toUserId, { transaction: t });
    await toUser.increment('credits', {
      by: amount,
      transaction: t
    });

    // Create transaction record
    const record = await Transaction.create({
      fromUserId,
      toUserId,
      amount,
      type: 'transfer'
    }, { transaction: t });

    return record;
  });

  return result;
}

// Unmanaged transaction
async function createOrderWithItems(orderData, items) {
  const t = await sequelize.transaction();

  try {
    const order = await Order.create(orderData, { transaction: t });

    for (const item of items) {
      await OrderItem.create({
        ...item,
        orderId: order.id
      }, { transaction: t });

      // Update inventory
      await Product.decrement('stock', {
        by: item.quantity,
        where: { id: item.productId },
        transaction: t
      });
    }

    await t.commit();
    return order;

  } catch (error) {
    await t.rollback();
    throw error;
  }
}

// Transaction with isolation level
async function isolatedOperation() {
  return sequelize.transaction({
    isolationLevel: Sequelize.Transaction.ISOLATION_LEVELS.SERIALIZABLE
  }, async (t) => {
    // Operations here
  });
}

// Nested transactions (savepoints)
async function nestedOperation() {
  return sequelize.transaction(async (t1) => {
    await User.create({ name: 'User 1' }, { transaction: t1 });

    try {
      await sequelize.transaction({ transaction: t1 }, async (t2) => {
        await User.create({ name: 'User 2' }, { transaction: t2 });
        throw new Error('Rollback nested');
      });
    } catch (error) {
      // Nested transaction rolled back, outer continues
      console.log('Nested rolled back');
    }

    await User.create({ name: 'User 3' }, { transaction: t1 });
  });
}
```

## Migrations and Seeders

### Migration Files

```javascript
// migrations/20240115000001-create-users.js
'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('users', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true
      },
      email: {
        type: Sequelize.STRING(255),
        allowNull: false,
        unique: true
      },
      password: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      first_name: {
        type: Sequelize.STRING(100),
        allowNull: false
      },
      last_name: {
        type: Sequelize.STRING(100),
        allowNull: false
      },
      role: {
        type: Sequelize.ENUM('user', 'admin', 'moderator'),
        defaultValue: 'user'
      },
      is_active: {
        type: Sequelize.BOOLEAN,
        defaultValue: true
      },
      metadata: {
        type: Sequelize.JSONB,
        defaultValue: {}
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      deleted_at: {
        type: Sequelize.DATE,
        allowNull: true
      }
    });

    // Add indexes
    await queryInterface.addIndex('users', ['email']);
    await queryInterface.addIndex('users', ['role']);
    await queryInterface.addIndex('users', ['is_active']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('users');
  }
};

// migrations/20240115000002-add-user-avatar.js
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('users', 'avatar_url', {
      type: Sequelize.STRING(500),
      allowNull: true
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('users', 'avatar_url');
  }
};

// migrations/20240115000003-create-posts.js
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('posts', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true
      },
      author_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      title: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      slug: {
        type: Sequelize.STRING(255),
        allowNull: false,
        unique: true
      },
      content: {
        type: Sequelize.TEXT,
        allowNull: false
      },
      status: {
        type: Sequelize.ENUM('draft', 'published', 'archived'),
        defaultValue: 'draft'
      },
      view_count: {
        type: Sequelize.INTEGER,
        defaultValue: 0
      },
      published_at: {
        type: Sequelize.DATE,
        allowNull: true
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false
      }
    });

    await queryInterface.addIndex('posts', ['author_id']);
    await queryInterface.addIndex('posts', ['status']);
    await queryInterface.addIndex('posts', ['published_at']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('posts');
  }
};
```

### Seeders

```javascript
// seeders/20240115000001-demo-users.js
'use strict';
const bcrypt = require('bcrypt');
const { v4: uuidv4 } = require('uuid');

module.exports = {
  async up(queryInterface, Sequelize) {
    const hashedPassword = await bcrypt.hash('password123', 10);

    await queryInterface.bulkInsert('users', [
      {
        id: uuidv4(),
        email: 'admin@example.com',
        password: hashedPassword,
        first_name: 'Admin',
        last_name: 'User',
        role: 'admin',
        is_active: true,
        metadata: JSON.stringify({}),
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: uuidv4(),
        email: 'john@example.com',
        password: hashedPassword,
        first_name: 'John',
        last_name: 'Doe',
        role: 'user',
        is_active: true,
        metadata: JSON.stringify({}),
        created_at: new Date(),
        updated_at: new Date()
      }
    ]);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('users', null, {});
  }
};
```

## Hooks and Validation

### Model Hooks

```javascript
const User = sequelize.define('User', {
  // ... attributes
}, {
  hooks: {
    // Before/After validation
    beforeValidate: (user, options) => {
      if (user.email) {
        user.email = user.email.toLowerCase();
      }
    },

    // Before/After create
    beforeCreate: async (user, options) => {
      if (user.password) {
        const bcrypt = require('bcrypt');
        user.password = await bcrypt.hash(user.password, 10);
      }
    },

    afterCreate: async (user, options) => {
      // Send welcome email
      await emailService.sendWelcome(user.email);
    },

    // Before/After update
    beforeUpdate: async (user, options) => {
      if (user.changed('password')) {
        const bcrypt = require('bcrypt');
        user.password = await bcrypt.hash(user.password, 10);
      }
    },

    // Before/After destroy
    beforeDestroy: async (user, options) => {
      // Clean up related data
      await user.getPosts().then(posts => {
        return Promise.all(posts.map(p => p.destroy()));
      });
    },

    // Before/After bulk operations
    beforeBulkCreate: (instances, options) => {
      for (const instance of instances) {
        instance.email = instance.email.toLowerCase();
      }
    }
  }
});

// Alternative: Add hooks after definition
User.addHook('beforeSave', 'normalizeEmail', (user) => {
  if (user.email) {
    user.email = user.email.toLowerCase();
  }
});

// Remove hook
User.removeHook('beforeSave', 'normalizeEmail');
```

### Validation

```javascript
const User = sequelize.define('User', {
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      isEmail: {
        msg: 'Must be a valid email address'
      },
      notEmpty: {
        msg: 'Email cannot be empty'
      },
      isUnique: async function(value) {
        const user = await User.findOne({ where: { email: value } });
        if (user && user.id !== this.id) {
          throw new Error('Email already in use');
        }
      }
    }
  },

  password: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      len: {
        args: [8, 100],
        msg: 'Password must be between 8 and 100 characters'
      },
      isStrong(value) {
        if (!/[A-Z]/.test(value)) {
          throw new Error('Password must contain uppercase letter');
        }
        if (!/[a-z]/.test(value)) {
          throw new Error('Password must contain lowercase letter');
        }
        if (!/[0-9]/.test(value)) {
          throw new Error('Password must contain number');
        }
      }
    }
  },

  age: {
    type: DataTypes.INTEGER,
    validate: {
      isInt: true,
      min: {
        args: [0],
        msg: 'Age must be positive'
      },
      max: {
        args: [150],
        msg: 'Age cannot exceed 150'
      }
    }
  },

  website: {
    type: DataTypes.STRING,
    validate: {
      isUrl: {
        msg: 'Must be a valid URL'
      }
    }
  },

  status: {
    type: DataTypes.STRING,
    validate: {
      isIn: {
        args: [['active', 'inactive', 'pending']],
        msg: 'Invalid status value'
      }
    }
  }
}, {
  // Model-level validation
  validate: {
    bothNamesOrNone() {
      if ((this.firstName === null) !== (this.lastName === null)) {
        throw new Error('Provide both first and last name or neither');
      }
    }
  }
});
```

## Advanced Patterns

### Repository Pattern

```javascript
class BaseRepository {
  constructor(model) {
    this.model = model;
  }

  async findById(id, options = {}) {
    return this.model.findByPk(id, options);
  }

  async findOne(where, options = {}) {
    return this.model.findOne({ where, ...options });
  }

  async findAll(options = {}) {
    return this.model.findAll(options);
  }

  async create(data, options = {}) {
    return this.model.create(data, options);
  }

  async update(id, data, options = {}) {
    const instance = await this.findById(id);
    if (!instance) return null;
    return instance.update(data, options);
  }

  async delete(id, options = {}) {
    const instance = await this.findById(id);
    if (!instance) return false;
    await instance.destroy(options);
    return true;
  }

  async paginate(options = {}) {
    const { page = 1, limit = 20, where = {}, order = [['createdAt', 'DESC']], include } = options;

    const { rows, count } = await this.model.findAndCountAll({
      where,
      order,
      include,
      limit,
      offset: (page - 1) * limit
    });

    return {
      data: rows,
      meta: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit)
      }
    };
  }
}

class UserRepository extends BaseRepository {
  constructor() {
    super(User);
  }

  async findByEmail(email) {
    return this.findOne({ email: email.toLowerCase() });
  }

  async findActive() {
    return this.findAll({
      where: { isActive: true },
      order: [['createdAt', 'DESC']]
    });
  }

  async findWithPosts(id) {
    return this.findById(id, {
      include: [{ model: Post, as: 'posts' }]
    });
  }
}
```

### Scopes

```javascript
const Post = sequelize.define('Post', {
  // ... attributes
}, {
  scopes: {
    // Default scope
    published: {
      where: { status: 'published' }
    },

    // Scope with parameter
    byAuthor(authorId) {
      return {
        where: { authorId }
      };
    },

    // Scope with includes
    withAuthor: {
      include: [{
        model: User,
        as: 'author',
        attributes: ['id', 'name']
      }]
    },

    // Scope with ordering
    recent: {
      order: [['createdAt', 'DESC']],
      limit: 10
    },

    // Complex scope
    popular: {
      where: {
        viewCount: { [Op.gte]: 1000 }
      },
      order: [['viewCount', 'DESC']]
    }
  }
});

// Usage
const publishedPosts = await Post.scope('published').findAll();
const authorPosts = await Post.scope({ method: ['byAuthor', userId] }).findAll();
const recentPublished = await Post.scope(['published', 'recent', 'withAuthor']).findAll();

// Add default scope
Post.addScope('defaultScope', {
  where: { deletedAt: null }
});
```

### Soft Delete Implementation

```javascript
const { Model, DataTypes } = require('sequelize');

class SoftDeleteModel extends Model {
  static init(attributes, options) {
    return super.init({
      ...attributes,
      deletedAt: {
        type: DataTypes.DATE,
        allowNull: true
      }
    }, {
      ...options,
      paranoid: true,
      deletedAt: 'deletedAt'
    });
  }

  async softDelete() {
    this.deletedAt = new Date();
    return this.save();
  }

  async restore() {
    this.deletedAt = null;
    return this.save();
  }

  static async findAllIncludingDeleted(options = {}) {
    return this.findAll({
      ...options,
      paranoid: false
    });
  }

  static async findDeleted(options = {}) {
    return this.findAll({
      ...options,
      paranoid: false,
      where: {
        ...options.where,
        deletedAt: { [Op.ne]: null }
      }
    });
  }
}
```

## Summary

Key concepts covered:
- Sequelize setup and configuration
- Model definition with data types
- Associations (one-to-one, one-to-many, many-to-many)
- Query operators and advanced queries
- Transactions with isolation levels
- Migrations and seeders
- Hooks and validation
- Repository pattern and scopes

Best practices:
1. Use migrations for schema changes
2. Define associations in a separate file
3. Use scopes for reusable query conditions
4. Implement proper validation
5. Use transactions for related operations
6. Leverage hooks for cross-cutting concerns
7. Use the repository pattern for data access
8. Enable soft delete for important data

## Questions to Consider

1. When should you use raw queries vs Sequelize methods?
2. How do you handle complex joins efficiently?
3. What's the best approach for bulk operations?
4. How do you optimize N+1 query problems?
5. When should you use eager vs lazy loading?
