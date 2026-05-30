---
title: "Part 11: TCP and UDP Networking"
description: "Build custom protocols and high-performance servers using Node.js net and dgram modules for TCP and UDP networking"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "tcp", "udp", "networking", "sockets", "protocols"]
difficulty: "Advanced"
readtime: "28"
---

# Part 11: TCP and UDP Networking

Node.js provides low-level networking capabilities through the net and dgram modules. Understanding these fundamentals is essential for building custom protocols, high-performance servers, and real-time applications.

## Table of Contents
1. TCP Fundamentals
2. Building TCP Servers
3. TCP Client Implementation
4. Connection Management
5. UDP Fundamentals
6. Building UDP Servers
7. Multicasting and Broadcasting
8. Protocol Design Patterns

## TCP Fundamentals

### Understanding TCP in Node.js

```
TCP Connection Lifecycle:

Client                              Server
  |                                   |
  |  -------- SYN --------->          |  (Connection Request)
  |  <------ SYN+ACK ------           |  (Acknowledgment)
  |  -------- ACK --------->          |  (Connection Established)
  |                                   |
  |  <======= DATA ========>          |  (Bidirectional Data Transfer)
  |                                   |
  |  -------- FIN --------->          |  (Close Request)
  |  <------ ACK ----------           |  (Acknowledgment)
  |  <------ FIN ----------           |  (Server Close)
  |  -------- ACK --------->          |  (Final Acknowledgment)
  |                                   |
```

### Basic TCP Server and Client

```javascript
const net = require('net');

// Simple TCP Server
const server = net.createServer((socket) => {
  console.log('Client connected:', socket.remoteAddress, socket.remotePort);

  socket.on('data', (data) => {
    console.log('Received:', data.toString());
    socket.write('Echo: ' + data);
  });

  socket.on('end', () => {
    console.log('Client disconnected');
  });

  socket.on('error', (err) => {
    console.error('Socket error:', err.message);
  });
});

server.listen(3000, () => {
  console.log('Server listening on port 3000');
});

// Simple TCP Client
const client = net.createConnection({ port: 3000 }, () => {
  console.log('Connected to server');
  client.write('Hello, Server!');
});

client.on('data', (data) => {
  console.log('Received:', data.toString());
  client.end();
});

client.on('end', () => {
  console.log('Disconnected from server');
});
```

## Building TCP Servers

### Production-Ready TCP Server

```javascript
const net = require('net');
const { EventEmitter } = require('events');

class TCPServer extends EventEmitter {
  constructor(options = {}) {
    super();
    this.port = options.port || 3000;
    this.host = options.host || '0.0.0.0';
    this.maxConnections = options.maxConnections || 1000;
    this.timeout = options.timeout || 60000;

    this.server = null;
    this.clients = new Map();
    this.clientId = 0;
  }

  start() {
    return new Promise((resolve, reject) => {
      this.server = net.createServer();

      this.server.maxConnections = this.maxConnections;

      this.server.on('connection', (socket) => {
        this.handleConnection(socket);
      });

      this.server.on('error', (err) => {
        this.emit('error', err);
        if (err.code === 'EADDRINUSE') {
          reject(err);
        }
      });

      this.server.on('close', () => {
        this.emit('close');
      });

      this.server.listen(this.port, this.host, () => {
        const addr = this.server.address();
        this.emit('listening', addr);
        resolve(addr);
      });
    });
  }

  handleConnection(socket) {
    const clientId = ++this.clientId;

    const client = {
      id: clientId,
      socket,
      remoteAddress: socket.remoteAddress,
      remotePort: socket.remotePort,
      connectedAt: Date.now(),
      bytesReceived: 0,
      bytesSent: 0
    };

    this.clients.set(clientId, client);

    // Set socket options
    socket.setKeepAlive(true, 30000);
    socket.setTimeout(this.timeout);

    this.emit('connection', client);

    // Handle data
    socket.on('data', (data) => {
      client.bytesReceived += data.length;
      this.emit('data', { client, data });
    });

    // Handle timeout
    socket.on('timeout', () => {
      this.emit('timeout', client);
      socket.end();
    });

    // Handle close
    socket.on('close', (hadError) => {
      this.clients.delete(clientId);
      this.emit('disconnect', { client, hadError });
    });

    // Handle errors
    socket.on('error', (err) => {
      this.emit('clientError', { client, error: err });
    });
  }

  send(clientId, data) {
    const client = this.clients.get(clientId);
    if (client && !client.socket.destroyed) {
      const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data);
      client.bytesSent += buffer.length;
      return client.socket.write(buffer);
    }
    return false;
  }

  broadcast(data, excludeClient = null) {
    const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data);

    for (const [id, client] of this.clients) {
      if (id !== excludeClient && !client.socket.destroyed) {
        client.socket.write(buffer);
        client.bytesSent += buffer.length;
      }
    }
  }

  disconnect(clientId) {
    const client = this.clients.get(clientId);
    if (client) {
      client.socket.end();
    }
  }

  getStats() {
    let totalBytesReceived = 0;
    let totalBytesSent = 0;

    for (const client of this.clients.values()) {
      totalBytesReceived += client.bytesReceived;
      totalBytesSent += client.bytesSent;
    }

    return {
      connections: this.clients.size,
      maxConnections: this.maxConnections,
      totalBytesReceived,
      totalBytesSent
    };
  }

  stop() {
    return new Promise((resolve) => {
      // Close all client connections
      for (const client of this.clients.values()) {
        client.socket.destroy();
      }
      this.clients.clear();

      // Close server
      if (this.server) {
        this.server.close(resolve);
      } else {
        resolve();
      }
    });
  }
}

// Usage
async function runServer() {
  const server = new TCPServer({ port: 3000, timeout: 120000 });

  server.on('listening', (addr) => {
    console.log(`Server listening on ${addr.address}:${addr.port}`);
  });

  server.on('connection', (client) => {
    console.log(`Client ${client.id} connected from ${client.remoteAddress}`);
    server.send(client.id, 'Welcome to the server!\n');
  });

  server.on('data', ({ client, data }) => {
    console.log(`Client ${client.id}:`, data.toString().trim());
    server.send(client.id, `Echo: ${data}`);
  });

  server.on('disconnect', ({ client, hadError }) => {
    console.log(`Client ${client.id} disconnected (error: ${hadError})`);
  });

  await server.start();

  // Stats every 30 seconds
  setInterval(() => {
    console.log('Stats:', server.getStats());
  }, 30000);
}

runServer().catch(console.error);
```

### Message Framing

```javascript
const net = require('net');

// Length-prefixed message protocol
class MessageFramer {
  constructor() {
    this.buffer = Buffer.alloc(0);
    this.headerSize = 4; // 4 bytes for message length
  }

  // Add data to buffer and extract complete messages
  push(data) {
    this.buffer = Buffer.concat([this.buffer, data]);
    const messages = [];

    while (this.buffer.length >= this.headerSize) {
      // Read message length
      const messageLength = this.buffer.readUInt32BE(0);

      // Check if complete message is available
      if (this.buffer.length < this.headerSize + messageLength) {
        break;
      }

      // Extract message
      const message = this.buffer.slice(
        this.headerSize,
        this.headerSize + messageLength
      );
      messages.push(message);

      // Remove processed bytes
      this.buffer = this.buffer.slice(this.headerSize + messageLength);
    }

    return messages;
  }

  // Frame a message for sending
  static frame(data) {
    const payload = Buffer.isBuffer(data) ? data : Buffer.from(data);
    const header = Buffer.alloc(4);
    header.writeUInt32BE(payload.length, 0);
    return Buffer.concat([header, payload]);
  }
}

// JSON message protocol
class JSONProtocol {
  constructor() {
    this.framer = new MessageFramer();
  }

  // Decode incoming data
  decode(data) {
    const frames = this.framer.push(data);
    return frames.map(frame => {
      try {
        return JSON.parse(frame.toString());
      } catch {
        return null;
      }
    }).filter(Boolean);
  }

  // Encode outgoing message
  encode(obj) {
    const json = JSON.stringify(obj);
    return MessageFramer.frame(json);
  }
}

// Server with message framing
function createFramedServer(port) {
  const protocols = new Map();

  const server = net.createServer((socket) => {
    const protocol = new JSONProtocol();
    protocols.set(socket, protocol);

    socket.on('data', (data) => {
      const messages = protocol.decode(data);

      for (const msg of messages) {
        console.log('Received message:', msg);

        // Handle message and respond
        const response = protocol.encode({
          type: 'response',
          id: msg.id,
          result: handleMessage(msg)
        });

        socket.write(response);
      }
    });

    socket.on('close', () => {
      protocols.delete(socket);
    });
  });

  server.listen(port, () => {
    console.log(`Framed server listening on port ${port}`);
  });

  return server;
}

function handleMessage(msg) {
  switch (msg.type) {
    case 'ping':
      return { pong: Date.now() };
    case 'echo':
      return { echo: msg.data };
    default:
      return { error: 'Unknown message type' };
  }
}
```

## TCP Client Implementation

### Robust TCP Client

```javascript
const net = require('net');
const { EventEmitter } = require('events');

class TCPClient extends EventEmitter {
  constructor(options = {}) {
    super();
    this.host = options.host || 'localhost';
    this.port = options.port || 3000;
    this.reconnect = options.reconnect !== false;
    this.reconnectDelay = options.reconnectDelay || 1000;
    this.maxReconnectDelay = options.maxReconnectDelay || 30000;
    this.timeout = options.timeout || 30000;

    this.socket = null;
    this.connected = false;
    this.connecting = false;
    this.reconnectAttempts = 0;
    this.reconnectTimer = null;
  }

  connect() {
    if (this.connected || this.connecting) {
      return Promise.resolve();
    }

    this.connecting = true;

    return new Promise((resolve, reject) => {
      this.socket = new net.Socket();

      const onConnect = () => {
        this.connected = true;
        this.connecting = false;
        this.reconnectAttempts = 0;

        this.emit('connect');
        resolve();
      };

      const onError = (err) => {
        if (this.connecting) {
          this.connecting = false;
          reject(err);
        }
        this.emit('error', err);
        this.handleDisconnect();
      };

      this.socket.once('connect', onConnect);
      this.socket.on('error', onError);

      this.socket.on('data', (data) => {
        this.emit('data', data);
      });

      this.socket.on('close', () => {
        this.connected = false;
        this.emit('close');
        this.handleDisconnect();
      });

      this.socket.on('timeout', () => {
        this.emit('timeout');
        this.socket.destroy();
      });

      // Set options
      this.socket.setTimeout(this.timeout);

      // Connect
      this.socket.connect(this.port, this.host);
    });
  }

  handleDisconnect() {
    if (!this.reconnect || this.connecting) {
      return;
    }

    this.reconnectAttempts++;
    const delay = Math.min(
      this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1),
      this.maxReconnectDelay
    );

    this.emit('reconnecting', {
      attempt: this.reconnectAttempts,
      delay
    });

    this.reconnectTimer = setTimeout(() => {
      this.connect().catch(() => {
        // Reconnect failed, will retry
      });
    }, delay);
  }

  send(data) {
    if (!this.connected) {
      return false;
    }

    const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data);
    return this.socket.write(buffer);
  }

  close() {
    this.reconnect = false;

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }

    if (this.socket) {
      this.socket.destroy();
    }
  }
}

// Client with request-response pattern
class RPCClient extends TCPClient {
  constructor(options) {
    super(options);
    this.protocol = new JSONProtocol();
    this.pending = new Map();
    this.requestId = 0;
    this.requestTimeout = options.requestTimeout || 30000;

    this.on('data', (data) => {
      this.handleData(data);
    });
  }

  handleData(data) {
    const messages = this.protocol.decode(data);

    for (const msg of messages) {
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject, timer } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        clearTimeout(timer);

        if (msg.error) {
          reject(new Error(msg.error));
        } else {
          resolve(msg.result);
        }
      } else {
        this.emit('message', msg);
      }
    }
  }

  request(type, data) {
    return new Promise((resolve, reject) => {
      if (!this.connected) {
        reject(new Error('Not connected'));
        return;
      }

      const id = ++this.requestId;

      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('Request timeout'));
      }, this.requestTimeout);

      this.pending.set(id, { resolve, reject, timer });

      const message = this.protocol.encode({ id, type, data });
      this.socket.write(message);
    });
  }
}

// Usage
async function runClient() {
  const client = new RPCClient({
    host: 'localhost',
    port: 3000,
    reconnect: true
  });

  client.on('connect', () => {
    console.log('Connected to server');
  });

  client.on('reconnecting', ({ attempt, delay }) => {
    console.log(`Reconnecting (attempt ${attempt}) in ${delay}ms`);
  });

  client.on('error', (err) => {
    console.error('Client error:', err.message);
  });

  await client.connect();

  // Make RPC calls
  const result = await client.request('ping', {});
  console.log('Ping result:', result);

  const echoResult = await client.request('echo', { message: 'Hello' });
  console.log('Echo result:', echoResult);
}
```

## Connection Management

### Connection Pool

```javascript
const net = require('net');
const { EventEmitter } = require('events');

class ConnectionPool extends EventEmitter {
  constructor(options) {
    super();
    this.host = options.host;
    this.port = options.port;
    this.minConnections = options.min || 2;
    this.maxConnections = options.max || 10;
    this.acquireTimeout = options.acquireTimeout || 30000;
    this.idleTimeout = options.idleTimeout || 60000;
    this.connectionTimeout = options.connectionTimeout || 10000;

    this.pool = [];
    this.waiting = [];
    this.allConnections = new Set();
    this.closed = false;
  }

  async initialize() {
    const promises = [];
    for (let i = 0; i < this.minConnections; i++) {
      promises.push(this.createConnection());
    }
    await Promise.all(promises);
  }

  createConnection() {
    return new Promise((resolve, reject) => {
      const socket = new net.Socket();

      const connectionData = {
        socket,
        createdAt: Date.now(),
        lastUsed: Date.now(),
        inUse: false
      };

      const timeout = setTimeout(() => {
        socket.destroy();
        reject(new Error('Connection timeout'));
      }, this.connectionTimeout);

      socket.on('connect', () => {
        clearTimeout(timeout);
        this.allConnections.add(connectionData);
        this.pool.push(connectionData);
        this.emit('connectionCreated');
        resolve(connectionData);
      });

      socket.on('error', (err) => {
        clearTimeout(timeout);
        this.removeConnection(connectionData);
        reject(err);
      });

      socket.on('close', () => {
        this.removeConnection(connectionData);
      });

      socket.connect(this.port, this.host);
    });
  }

  removeConnection(connectionData) {
    this.allConnections.delete(connectionData);

    const poolIdx = this.pool.indexOf(connectionData);
    if (poolIdx !== -1) {
      this.pool.splice(poolIdx, 1);
    }

    // Maintain minimum connections
    if (!this.closed && this.allConnections.size < this.minConnections) {
      this.createConnection().catch(() => {});
    }
  }

  async acquire() {
    if (this.closed) {
      throw new Error('Pool is closed');
    }

    // Try to get from pool
    const available = this.pool.find(c => !c.inUse);
    if (available) {
      available.inUse = true;
      available.lastUsed = Date.now();
      return available;
    }

    // Try to create new connection
    if (this.allConnections.size < this.maxConnections) {
      try {
        const conn = await this.createConnection();
        conn.inUse = true;
        return conn;
      } catch {
        // Fall through to waiting
      }
    }

    // Wait for available connection
    return new Promise((resolve, reject) => {
      const request = { resolve, reject, createdAt: Date.now() };
      this.waiting.push(request);

      const timeout = setTimeout(() => {
        const idx = this.waiting.indexOf(request);
        if (idx !== -1) {
          this.waiting.splice(idx, 1);
          reject(new Error('Acquire timeout'));
        }
      }, this.acquireTimeout);

      request.timeout = timeout;
    });
  }

  release(connectionData) {
    connectionData.inUse = false;
    connectionData.lastUsed = Date.now();

    // Check for waiting requests
    if (this.waiting.length > 0) {
      const request = this.waiting.shift();
      clearTimeout(request.timeout);
      connectionData.inUse = true;
      request.resolve(connectionData);
      return;
    }

    // Return to pool
    if (!this.pool.includes(connectionData)) {
      this.pool.push(connectionData);
    }
  }

  async execute(fn) {
    const conn = await this.acquire();
    try {
      return await fn(conn.socket);
    } finally {
      this.release(conn);
    }
  }

  getStats() {
    return {
      total: this.allConnections.size,
      available: this.pool.filter(c => !c.inUse).length,
      inUse: this.pool.filter(c => c.inUse).length,
      waiting: this.waiting.length
    };
  }

  async close() {
    this.closed = true;

    // Reject waiting requests
    for (const request of this.waiting) {
      clearTimeout(request.timeout);
      request.reject(new Error('Pool closed'));
    }
    this.waiting = [];

    // Close all connections
    for (const conn of this.allConnections) {
      conn.socket.destroy();
    }
    this.allConnections.clear();
    this.pool = [];
  }
}
```

## UDP Fundamentals

### Understanding UDP

```
UDP Characteristics:
- Connectionless: No handshake required
- Unreliable: No delivery guarantee
- Unordered: Packets may arrive out of order
- No congestion control: Application must handle
- Message-oriented: Preserves message boundaries
- Lightweight: Lower overhead than TCP

Use Cases:
- Real-time applications (gaming, VoIP)
- DNS queries
- Streaming media
- Service discovery
- Heartbeats and monitoring
```

### Basic UDP Server and Client

```javascript
const dgram = require('dgram');

// UDP Server
const server = dgram.createSocket('udp4');

server.on('error', (err) => {
  console.error('Server error:', err);
  server.close();
});

server.on('message', (msg, rinfo) => {
  console.log(`Received from ${rinfo.address}:${rinfo.port}: ${msg}`);

  // Send response
  const response = Buffer.from(`Echo: ${msg}`);
  server.send(response, rinfo.port, rinfo.address, (err) => {
    if (err) console.error('Send error:', err);
  });
});

server.on('listening', () => {
  const addr = server.address();
  console.log(`Server listening on ${addr.address}:${addr.port}`);
});

server.bind(41234);

// UDP Client
const client = dgram.createSocket('udp4');

const message = Buffer.from('Hello, Server!');

client.send(message, 41234, 'localhost', (err) => {
  if (err) {
    console.error('Send error:', err);
    client.close();
  }
});

client.on('message', (msg, rinfo) => {
  console.log(`Received: ${msg}`);
  client.close();
});
```

## Building UDP Servers

### Production UDP Server

```javascript
const dgram = require('dgram');
const { EventEmitter } = require('events');

class UDPServer extends EventEmitter {
  constructor(options = {}) {
    super();
    this.port = options.port || 41234;
    this.host = options.host || '0.0.0.0';
    this.type = options.type || 'udp4';
    this.reuseAddr = options.reuseAddr !== false;

    this.socket = null;
    this.clients = new Map();
    this.messageHandlers = new Map();
  }

  start() {
    return new Promise((resolve, reject) => {
      this.socket = dgram.createSocket({
        type: this.type,
        reuseAddr: this.reuseAddr
      });

      this.socket.on('error', (err) => {
        this.emit('error', err);
        if (!this.socket) reject(err);
      });

      this.socket.on('message', (msg, rinfo) => {
        this.handleMessage(msg, rinfo);
      });

      this.socket.on('listening', () => {
        const addr = this.socket.address();
        this.emit('listening', addr);
        resolve(addr);
      });

      this.socket.bind(this.port, this.host);
    });
  }

  handleMessage(msg, rinfo) {
    const clientKey = `${rinfo.address}:${rinfo.port}`;

    // Track client
    if (!this.clients.has(clientKey)) {
      this.clients.set(clientKey, {
        address: rinfo.address,
        port: rinfo.port,
        firstSeen: Date.now(),
        lastSeen: Date.now(),
        messageCount: 0
      });
      this.emit('newClient', this.clients.get(clientKey));
    }

    const client = this.clients.get(clientKey);
    client.lastSeen = Date.now();
    client.messageCount++;

    // Try to parse as JSON
    let parsed;
    try {
      parsed = JSON.parse(msg.toString());
    } catch {
      parsed = { raw: msg };
    }

    // Check for registered handler
    if (parsed.type && this.messageHandlers.has(parsed.type)) {
      const handler = this.messageHandlers.get(parsed.type);
      handler(parsed, rinfo, (response) => {
        this.send(response, rinfo.port, rinfo.address);
      });
    }

    this.emit('message', {
      data: parsed,
      raw: msg,
      client,
      rinfo
    });
  }

  // Register message type handler
  on(eventOrType, handler) {
    if (typeof eventOrType === 'string' && eventOrType.startsWith('msg:')) {
      const type = eventOrType.slice(4);
      this.messageHandlers.set(type, handler);
      return this;
    }
    return super.on(eventOrType, handler);
  }

  send(data, port, address) {
    return new Promise((resolve, reject) => {
      const buffer = Buffer.isBuffer(data)
        ? data
        : Buffer.from(typeof data === 'string' ? data : JSON.stringify(data));

      this.socket.send(buffer, port, address, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }

  broadcast(data, excludeAddress = null) {
    const buffer = Buffer.isBuffer(data)
      ? data
      : Buffer.from(typeof data === 'string' ? data : JSON.stringify(data));

    const promises = [];
    for (const [key, client] of this.clients) {
      if (key !== excludeAddress) {
        promises.push(
          this.send(buffer, client.port, client.address)
        );
      }
    }
    return Promise.all(promises);
  }

  // Clean up stale clients
  cleanupClients(maxAge = 300000) {
    const now = Date.now();
    for (const [key, client] of this.clients) {
      if (now - client.lastSeen > maxAge) {
        this.clients.delete(key);
        this.emit('clientTimeout', client);
      }
    }
  }

  getStats() {
    return {
      clients: this.clients.size,
      address: this.socket?.address()
    };
  }

  stop() {
    return new Promise((resolve) => {
      if (this.socket) {
        this.socket.close(resolve);
        this.socket = null;
      } else {
        resolve();
      }
    });
  }
}

// Usage
async function runUDPServer() {
  const server = new UDPServer({ port: 41234 });

  server.on('listening', (addr) => {
    console.log(`UDP server listening on ${addr.address}:${addr.port}`);
  });

  server.on('newClient', (client) => {
    console.log(`New client: ${client.address}:${client.port}`);
  });

  // Register typed message handlers
  server.on('msg:ping', (msg, rinfo, reply) => {
    reply({ type: 'pong', timestamp: Date.now() });
  });

  server.on('msg:echo', (msg, rinfo, reply) => {
    reply({ type: 'echo', data: msg.data });
  });

  server.on('message', ({ data, client }) => {
    console.log(`Message from ${client.address}:`, data);
  });

  await server.start();

  // Cleanup stale clients every minute
  setInterval(() => {
    server.cleanupClients();
  }, 60000);
}

runUDPServer().catch(console.error);
```

### Reliable UDP Layer

```javascript
const dgram = require('dgram');
const crypto = require('crypto');

class ReliableUDP {
  constructor(options = {}) {
    this.socket = dgram.createSocket('udp4');
    this.timeout = options.timeout || 3000;
    this.maxRetries = options.maxRetries || 3;
    this.pending = new Map();
    this.received = new Map();
    this.messageId = 0;
    this.receivedCleanupInterval = 60000;

    this.socket.on('message', (msg, rinfo) => {
      this.handleMessage(msg, rinfo);
    });

    // Clean up old received message IDs
    setInterval(() => {
      this.cleanupReceived();
    }, this.receivedCleanupInterval);
  }

  handleMessage(msg, rinfo) {
    try {
      const packet = JSON.parse(msg.toString());

      // Handle ACK
      if (packet.type === 'ack') {
        const pending = this.pending.get(packet.id);
        if (pending) {
          clearTimeout(pending.timer);
          this.pending.delete(packet.id);
          pending.resolve();
        }
        return;
      }

      // Check for duplicate
      const key = `${rinfo.address}:${rinfo.port}:${packet.id}`;
      if (this.received.has(key)) {
        // Resend ACK
        this.sendAck(packet.id, rinfo.port, rinfo.address);
        return;
      }

      // Record received
      this.received.set(key, Date.now());

      // Send ACK
      this.sendAck(packet.id, rinfo.port, rinfo.address);

      // Emit message
      this.onMessage?.(packet.data, rinfo);

    } catch (err) {
      console.error('Parse error:', err);
    }
  }

  sendAck(id, port, address) {
    const ack = JSON.stringify({ type: 'ack', id });
    this.socket.send(ack, port, address);
  }

  send(data, port, address) {
    return new Promise((resolve, reject) => {
      const id = ++this.messageId;
      const packet = JSON.stringify({ id, data });

      let retries = 0;

      const attempt = () => {
        this.socket.send(packet, port, address, (err) => {
          if (err) {
            reject(err);
            return;
          }
        });

        const timer = setTimeout(() => {
          retries++;
          if (retries >= this.maxRetries) {
            this.pending.delete(id);
            reject(new Error('Send failed: max retries exceeded'));
          } else {
            attempt();
          }
        }, this.timeout);

        this.pending.set(id, { resolve, reject, timer });
      };

      attempt();
    });
  }

  cleanupReceived() {
    const now = Date.now();
    for (const [key, timestamp] of this.received) {
      if (now - timestamp > this.receivedCleanupInterval) {
        this.received.delete(key);
      }
    }
  }

  bind(port, host) {
    return new Promise((resolve) => {
      this.socket.bind(port, host, resolve);
    });
  }

  close() {
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(new Error('Socket closed'));
    }
    this.pending.clear();
    this.socket.close();
  }
}

// Usage
async function reliableUDPExample() {
  const sender = new ReliableUDP();
  const receiver = new ReliableUDP();

  receiver.onMessage = (data, rinfo) => {
    console.log('Received reliably:', data);
  };

  await receiver.bind(41235);
  await sender.bind(41236);

  try {
    await sender.send({ message: 'Hello!' }, 41235, 'localhost');
    console.log('Message delivered successfully');
  } catch (err) {
    console.error('Delivery failed:', err.message);
  }
}
```

## Multicasting and Broadcasting

### UDP Multicast

```javascript
const dgram = require('dgram');

class MulticastGroup {
  constructor(options = {}) {
    this.multicastAddress = options.address || '224.0.0.114';
    this.port = options.port || 5000;
    this.socket = null;
    this.ttl = options.ttl || 128;
  }

  join() {
    return new Promise((resolve, reject) => {
      this.socket = dgram.createSocket({
        type: 'udp4',
        reuseAddr: true
      });

      this.socket.on('error', reject);

      this.socket.bind(this.port, () => {
        try {
          this.socket.addMembership(this.multicastAddress);
          this.socket.setMulticastTTL(this.ttl);
          this.socket.setMulticastLoopback(true);

          this.socket.removeListener('error', reject);
          this.socket.on('error', (err) => {
            this.onError?.(err);
          });

          resolve();
        } catch (err) {
          reject(err);
        }
      });

      this.socket.on('message', (msg, rinfo) => {
        this.onMessage?.(msg, rinfo);
      });
    });
  }

  send(data) {
    return new Promise((resolve, reject) => {
      const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data);

      this.socket.send(
        buffer,
        0,
        buffer.length,
        this.port,
        this.multicastAddress,
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  leave() {
    if (this.socket) {
      try {
        this.socket.dropMembership(this.multicastAddress);
      } catch {}
      this.socket.close();
    }
  }
}

// Service discovery using multicast
class ServiceDiscovery {
  constructor(options = {}) {
    this.serviceName = options.name || 'my-service';
    this.servicePort = options.port || 3000;
    this.multicast = new MulticastGroup({
      address: '224.0.0.114',
      port: 5353
    });
    this.services = new Map();
    this.announceInterval = null;
  }

  async start() {
    await this.multicast.join();

    this.multicast.onMessage = (msg, rinfo) => {
      this.handleMessage(msg, rinfo);
    };

    // Announce periodically
    this.announceInterval = setInterval(() => {
      this.announce();
    }, 5000);

    // Initial announcement
    this.announce();
  }

  handleMessage(msg, rinfo) {
    try {
      const data = JSON.parse(msg.toString());

      if (data.type === 'announce') {
        const key = `${data.name}@${rinfo.address}:${data.port}`;
        this.services.set(key, {
          name: data.name,
          address: rinfo.address,
          port: data.port,
          metadata: data.metadata,
          lastSeen: Date.now()
        });
      } else if (data.type === 'query' && data.name === this.serviceName) {
        this.announce();
      } else if (data.type === 'goodbye') {
        const key = `${data.name}@${rinfo.address}:${data.port}`;
        this.services.delete(key);
      }
    } catch {}
  }

  announce() {
    this.multicast.send(JSON.stringify({
      type: 'announce',
      name: this.serviceName,
      port: this.servicePort,
      metadata: {
        version: '1.0.0',
        pid: process.pid
      }
    }));
  }

  query(serviceName) {
    this.multicast.send(JSON.stringify({
      type: 'query',
      name: serviceName
    }));
  }

  getServices(name = null) {
    const now = Date.now();
    const services = [];

    for (const [key, service] of this.services) {
      // Filter stale services
      if (now - service.lastSeen > 15000) {
        this.services.delete(key);
        continue;
      }

      if (!name || service.name === name) {
        services.push(service);
      }
    }

    return services;
  }

  stop() {
    if (this.announceInterval) {
      clearInterval(this.announceInterval);
    }

    // Send goodbye
    this.multicast.send(JSON.stringify({
      type: 'goodbye',
      name: this.serviceName,
      port: this.servicePort
    })).finally(() => {
      this.multicast.leave();
    });
  }
}

// Usage
async function discoveryExample() {
  const discovery = new ServiceDiscovery({
    name: 'api-server',
    port: 3000
  });

  await discovery.start();
  console.log('Service discovery started');

  // Query for services
  setInterval(() => {
    const services = discovery.getServices();
    console.log('Known services:', services);
  }, 10000);

  process.on('SIGINT', () => {
    discovery.stop();
    process.exit(0);
  });
}
```

## Protocol Design Patterns

### Custom Binary Protocol

```javascript
// Binary protocol definition
const Protocol = {
  HEADER_SIZE: 8,

  MessageTypes: {
    PING: 0x01,
    PONG: 0x02,
    DATA: 0x03,
    ACK: 0x04,
    ERROR: 0x05
  },

  // Encode message
  encode(type, payload = Buffer.alloc(0)) {
    const payloadBuffer = Buffer.isBuffer(payload)
      ? payload
      : Buffer.from(JSON.stringify(payload));

    const header = Buffer.alloc(this.HEADER_SIZE);

    // Magic number (2 bytes)
    header.writeUInt16BE(0xCAFE, 0);

    // Version (1 byte)
    header.writeUInt8(1, 2);

    // Message type (1 byte)
    header.writeUInt8(type, 3);

    // Payload length (4 bytes)
    header.writeUInt32BE(payloadBuffer.length, 4);

    return Buffer.concat([header, payloadBuffer]);
  },

  // Decode message
  decode(buffer) {
    if (buffer.length < this.HEADER_SIZE) {
      return { complete: false, bytesNeeded: this.HEADER_SIZE - buffer.length };
    }

    // Verify magic number
    const magic = buffer.readUInt16BE(0);
    if (magic !== 0xCAFE) {
      throw new Error('Invalid magic number');
    }

    const version = buffer.readUInt8(2);
    const type = buffer.readUInt8(3);
    const payloadLength = buffer.readUInt32BE(4);

    const totalLength = this.HEADER_SIZE + payloadLength;

    if (buffer.length < totalLength) {
      return {
        complete: false,
        bytesNeeded: totalLength - buffer.length
      };
    }

    const payload = buffer.slice(this.HEADER_SIZE, totalLength);
    const remaining = buffer.slice(totalLength);

    return {
      complete: true,
      message: { version, type, payload },
      remaining
    };
  }
};

// Protocol handler
class ProtocolHandler {
  constructor() {
    this.buffer = Buffer.alloc(0);
    this.handlers = new Map();
  }

  register(type, handler) {
    this.handlers.set(type, handler);
  }

  push(data) {
    this.buffer = Buffer.concat([this.buffer, data]);
    this.processBuffer();
  }

  processBuffer() {
    while (this.buffer.length >= Protocol.HEADER_SIZE) {
      try {
        const result = Protocol.decode(this.buffer);

        if (!result.complete) {
          break;
        }

        this.buffer = result.remaining;
        this.handleMessage(result.message);

      } catch (err) {
        // Protocol error - skip one byte and try again
        this.buffer = this.buffer.slice(1);
      }
    }
  }

  handleMessage(message) {
    const handler = this.handlers.get(message.type);
    if (handler) {
      handler(message);
    }
  }
}

// Server using custom protocol
const net = require('net');

function createProtocolServer(port) {
  const server = net.createServer((socket) => {
    const handler = new ProtocolHandler();

    handler.register(Protocol.MessageTypes.PING, (msg) => {
      const response = Protocol.encode(Protocol.MessageTypes.PONG);
      socket.write(response);
    });

    handler.register(Protocol.MessageTypes.DATA, (msg) => {
      console.log('Received data:', msg.payload.toString());
      const ack = Protocol.encode(Protocol.MessageTypes.ACK);
      socket.write(ack);
    });

    socket.on('data', (data) => {
      handler.push(data);
    });
  });

  server.listen(port, () => {
    console.log(`Protocol server listening on port ${port}`);
  });

  return server;
}

// Client using custom protocol
async function createProtocolClient(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port }, () => {
      const handler = new ProtocolHandler();

      handler.register(Protocol.MessageTypes.PONG, () => {
        console.log('Received pong');
      });

      handler.register(Protocol.MessageTypes.ACK, () => {
        console.log('Received ack');
      });

      socket.on('data', (data) => {
        handler.push(data);
      });

      const client = {
        ping() {
          socket.write(Protocol.encode(Protocol.MessageTypes.PING));
        },
        send(data) {
          socket.write(Protocol.encode(Protocol.MessageTypes.DATA, data));
        },
        close() {
          socket.end();
        }
      };

      resolve(client);
    });
  });
}
```

## Summary

Key concepts covered:
- TCP connection lifecycle and socket management
- Building production-ready TCP servers and clients
- Message framing for TCP streams
- Connection pooling for TCP
- UDP characteristics and use cases
- Reliable UDP implementation
- Multicast and broadcast communication
- Custom binary protocol design

TCP vs UDP selection:
- TCP: Reliability required, ordered delivery, connection-oriented
- UDP: Low latency, broadcasts, real-time, loss-tolerant

Best practices:
1. Implement proper message framing for TCP
2. Handle partial reads and connection drops
3. Use connection pools for TCP clients
4. Implement heartbeats for connection health
5. Consider reliability layer for UDP if needed
6. Use multicast for service discovery
7. Design protocols with versioning in mind

## Questions to Consider

1. When would you choose UDP over TCP for your application?
2. How do you handle message boundaries in TCP streams?
3. What strategies ensure reliable delivery over UDP?
4. How would you implement connection failover?
5. When is multicast preferable to multiple unicast connections?
