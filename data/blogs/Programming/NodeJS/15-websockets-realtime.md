---
title: "Part 15: WebSockets and Real-Time Communication"
description: "Build real-time applications with WebSockets, Socket.IO, Server-Sent Events, and scalable real-time architecture patterns"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "websockets", "socket-io", "real-time", "sse"]
difficulty: "Intermediate"
readtime: "30"
---

# Part 15: WebSockets and Real-Time Communication

Real-time communication is essential for modern applications. This guide covers WebSocket fundamentals, Socket.IO, Server-Sent Events, and building scalable real-time systems.

## Table of Contents
1. WebSocket Protocol Fundamentals
2. Native WebSocket Server
3. Socket.IO Deep Dive
4. Server-Sent Events
5. Real-Time Patterns
6. Scaling WebSockets
7. Authentication and Security
8. Practical Applications

## WebSocket Protocol Fundamentals

### Understanding WebSockets

```
HTTP Request-Response:

Client                    Server
  |                         |
  | -------- Request -----> |
  | <------ Response ------ |
  |                         |
  | -------- Request -----> |
  | <------ Response ------ |


WebSocket Full-Duplex:

Client                    Server
  |                         |
  | -- HTTP Upgrade ------> |  (Initial handshake)
  | <---- 101 Switching --- |
  |                         |
  | <====== Messages =====> |  (Bidirectional)
  | <====== Messages =====> |
  |                         |
  | ------ Close --------> |
  | <----- Close --------- |


WebSocket Handshake:

GET /chat HTTP/1.1
Host: server.example.com
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==
Sec-WebSocket-Version: 13

HTTP/1.1 101 Switching Protocols
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo=
```

### WebSocket Frame Structure

```
 0                   1                   2                   3
 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1
+-+-+-+-+-------+-+-------------+-------------------------------+
|F|R|R|R| opcode|M| Payload len |    Extended payload length    |
|I|S|S|S|  (4)  |A|     (7)     |             (16/64)           |
|N|V|V|V|       |S|             |   (if payload len==126/127)   |
| |1|2|3|       |K|             |                               |
+-+-+-+-+-------+-+-------------+ - - - - - - - - - - - - - - - +
|     Extended payload length continued, if payload len == 127  |
+ - - - - - - - - - - - - - - - +-------------------------------+
|                               |Masking-key, if MASK set to 1  |
+-------------------------------+-------------------------------+
| Masking-key (continued)       |          Payload Data         |
+-------------------------------- - - - - - - - - - - - - - - - +
:                     Payload Data continued ...                :
+ - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - +
|                     Payload Data continued ...                |
+---------------------------------------------------------------+

Opcodes:
0x0 - Continuation frame
0x1 - Text frame
0x2 - Binary frame
0x8 - Connection close
0x9 - Ping
0xA - Pong
```

## Native WebSocket Server

### Using the ws Library

```javascript
const WebSocket = require('ws');
const http = require('http');
const { v4: uuid } = require('uuid');

class WebSocketServer {
  constructor(options = {}) {
    this.port = options.port || 8080;
    this.path = options.path || '/ws';
    this.heartbeatInterval = options.heartbeatInterval || 30000;

    this.server = null;
    this.wss = null;
    this.clients = new Map();
  }

  start() {
    // Create HTTP server
    this.server = http.createServer((req, res) => {
      res.writeHead(200);
      res.end('WebSocket server running');
    });

    // Create WebSocket server
    this.wss = new WebSocket.Server({
      server: this.server,
      path: this.path,
      verifyClient: this.verifyClient.bind(this)
    });

    this.wss.on('connection', (ws, req) => {
      this.handleConnection(ws, req);
    });

    this.wss.on('error', (err) => {
      console.error('WebSocket server error:', err);
    });

    // Start heartbeat
    this.startHeartbeat();

    // Start HTTP server
    return new Promise((resolve) => {
      this.server.listen(this.port, () => {
        console.log(`WebSocket server listening on port ${this.port}`);
        resolve();
      });
    });
  }

  verifyClient(info, callback) {
    // Verify origin
    const origin = info.origin;
    const allowedOrigins = ['http://localhost:3000', 'https://myapp.com'];

    if (!allowedOrigins.includes(origin)) {
      callback(false, 403, 'Origin not allowed');
      return;
    }

    // Could verify token from query string or cookie here
    // const url = new URL(info.req.url, 'http://localhost');
    // const token = url.searchParams.get('token');

    callback(true);
  }

  handleConnection(ws, req) {
    const clientId = uuid();
    const clientIP = req.socket.remoteAddress;

    const client = {
      id: clientId,
      ws,
      ip: clientIP,
      connectedAt: Date.now(),
      lastPing: Date.now(),
      isAlive: true,
      metadata: {}
    };

    this.clients.set(clientId, client);

    console.log(`Client connected: ${clientId} from ${clientIP}`);

    // Send welcome message
    this.send(clientId, {
      type: 'connected',
      clientId,
      timestamp: Date.now()
    });

    // Handle messages
    ws.on('message', (data, isBinary) => {
      this.handleMessage(client, data, isBinary);
    });

    // Handle pong (heartbeat response)
    ws.on('pong', () => {
      client.isAlive = true;
      client.lastPing = Date.now();
    });

    // Handle close
    ws.on('close', (code, reason) => {
      console.log(`Client disconnected: ${clientId}, code: ${code}`);
      this.clients.delete(clientId);
      this.onDisconnect(client, code, reason);
    });

    // Handle errors
    ws.on('error', (err) => {
      console.error(`Client error ${clientId}:`, err.message);
    });

    this.onConnect(client);
  }

  handleMessage(client, data, isBinary) {
    try {
      const message = isBinary ? data : JSON.parse(data.toString());

      console.log(`Message from ${client.id}:`, message);

      // Route message by type
      switch (message.type) {
        case 'ping':
          this.send(client.id, { type: 'pong', timestamp: Date.now() });
          break;

        case 'subscribe':
          this.handleSubscribe(client, message.channel);
          break;

        case 'unsubscribe':
          this.handleUnsubscribe(client, message.channel);
          break;

        case 'broadcast':
          this.broadcast(message.data, client.id);
          break;

        default:
          this.onMessage(client, message);
      }
    } catch (err) {
      console.error('Message parsing error:', err);
      this.send(client.id, {
        type: 'error',
        message: 'Invalid message format'
      });
    }
  }

  send(clientId, data) {
    const client = this.clients.get(clientId);

    if (!client || client.ws.readyState !== WebSocket.OPEN) {
      return false;
    }

    const message = typeof data === 'string' ? data : JSON.stringify(data);
    client.ws.send(message);
    return true;
  }

  broadcast(data, excludeClientId = null) {
    const message = typeof data === 'string' ? data : JSON.stringify(data);

    for (const [id, client] of this.clients) {
      if (id !== excludeClientId && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(message);
      }
    }
  }

  sendToMany(clientIds, data) {
    const message = typeof data === 'string' ? data : JSON.stringify(data);

    for (const id of clientIds) {
      const client = this.clients.get(id);
      if (client && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(message);
      }
    }
  }

  startHeartbeat() {
    this.heartbeatTimer = setInterval(() => {
      for (const [id, client] of this.clients) {
        if (!client.isAlive) {
          // Client didn't respond to ping
          console.log(`Client ${id} timed out`);
          client.ws.terminate();
          this.clients.delete(id);
          continue;
        }

        client.isAlive = false;
        client.ws.ping();
      }
    }, this.heartbeatInterval);
  }

  // Override these in subclass
  onConnect(client) {}
  onDisconnect(client, code, reason) {}
  onMessage(client, message) {}
  handleSubscribe(client, channel) {}
  handleUnsubscribe(client, channel) {}

  getStats() {
    return {
      connectedClients: this.clients.size,
      clients: Array.from(this.clients.values()).map(c => ({
        id: c.id,
        ip: c.ip,
        connectedAt: c.connectedAt,
        lastPing: c.lastPing
      }))
    };
  }

  stop() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
    }

    // Close all client connections
    for (const client of this.clients.values()) {
      client.ws.close(1001, 'Server shutting down');
    }

    return new Promise((resolve) => {
      this.wss.close(() => {
        this.server.close(resolve);
      });
    });
  }
}

// Usage
const server = new WebSocketServer({ port: 8080 });

server.onConnect = (client) => {
  console.log('New client connected:', client.id);
};

server.onMessage = (client, message) => {
  // Echo message back
  server.send(client.id, {
    type: 'echo',
    original: message,
    timestamp: Date.now()
  });
};

server.start();
```

### WebSocket Client

```javascript
class WebSocketClient {
  constructor(url, options = {}) {
    this.url = url;
    this.reconnect = options.reconnect !== false;
    this.reconnectDelay = options.reconnectDelay || 1000;
    this.maxReconnectDelay = options.maxReconnectDelay || 30000;
    this.heartbeatInterval = options.heartbeatInterval || 25000;

    this.ws = null;
    this.reconnectAttempts = 0;
    this.reconnectTimer = null;
    this.heartbeatTimer = null;
    this.messageQueue = [];
    this.handlers = new Map();
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.url);

      this.ws.onopen = () => {
        console.log('WebSocket connected');
        this.reconnectAttempts = 0;
        this.startHeartbeat();
        this.flushMessageQueue();
        this.emit('connected');
        resolve();
      };

      this.ws.onmessage = (event) => {
        this.handleMessage(event.data);
      };

      this.ws.onclose = (event) => {
        console.log(`WebSocket closed: ${event.code} ${event.reason}`);
        this.stopHeartbeat();
        this.emit('disconnected', { code: event.code, reason: event.reason });
        this.attemptReconnect();
      };

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        this.emit('error', error);
        reject(error);
      };
    });
  }

  handleMessage(data) {
    try {
      const message = JSON.parse(data);
      this.emit('message', message);

      // Route by message type
      if (message.type && this.handlers.has(message.type)) {
        this.handlers.get(message.type)(message);
      }
    } catch {
      this.emit('message', data);
    }
  }

  send(data) {
    const message = typeof data === 'string' ? data : JSON.stringify(data);

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(message);
      return true;
    }

    // Queue message for later
    this.messageQueue.push(message);
    return false;
  }

  flushMessageQueue() {
    while (this.messageQueue.length > 0) {
      const message = this.messageQueue.shift();
      this.ws.send(message);
    }
  }

  on(type, handler) {
    this.handlers.set(type, handler);
  }

  off(type) {
    this.handlers.delete(type);
  }

  emit(event, data) {
    if (this.handlers.has(event)) {
      this.handlers.get(event)(data);
    }
  }

  startHeartbeat() {
    this.heartbeatTimer = setInterval(() => {
      if (this.ws.readyState === WebSocket.OPEN) {
        this.send({ type: 'ping', timestamp: Date.now() });
      }
    }, this.heartbeatInterval);
  }

  stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  attemptReconnect() {
    if (!this.reconnect) return;

    this.reconnectAttempts++;
    const delay = Math.min(
      this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1),
      this.maxReconnectDelay
    );

    console.log(`Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);

    this.reconnectTimer = setTimeout(() => {
      this.connect().catch(() => {
        // Will retry
      });
    }, delay);
  }

  close() {
    this.reconnect = false;

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }

    this.stopHeartbeat();

    if (this.ws) {
      this.ws.close(1000, 'Client closing');
    }
  }
}

// Usage
const client = new WebSocketClient('ws://localhost:8080/ws');

client.on('connected', () => {
  console.log('Connected to server');
  client.send({ type: 'subscribe', channel: 'updates' });
});

client.on('message', (message) => {
  console.log('Received:', message);
});

client.on('pong', (message) => {
  console.log('Pong received:', message.timestamp);
});

client.connect().catch(console.error);
```

## Socket.IO Deep Dive

### Socket.IO Server

```javascript
const { Server } = require('socket.io');
const http = require('http');

class SocketIOServer {
  constructor(httpServer, options = {}) {
    this.io = new Server(httpServer, {
      cors: {
        origin: options.corsOrigins || '*',
        methods: ['GET', 'POST'],
        credentials: true
      },
      pingTimeout: options.pingTimeout || 60000,
      pingInterval: options.pingInterval || 25000,
      transports: ['websocket', 'polling'],
      allowUpgrades: true
    });

    this.users = new Map();
    this.rooms = new Map();

    this.setupMiddleware();
    this.setupEventHandlers();
  }

  setupMiddleware() {
    // Authentication middleware
    this.io.use(async (socket, next) => {
      const token = socket.handshake.auth.token ||
                    socket.handshake.query.token;

      if (!token) {
        return next(new Error('Authentication required'));
      }

      try {
        const user = await this.verifyToken(token);
        socket.user = user;
        next();
      } catch (err) {
        next(new Error('Invalid token'));
      }
    });

    // Logging middleware
    this.io.use((socket, next) => {
      console.log(`Connection attempt from ${socket.handshake.address}`);
      next();
    });
  }

  setupEventHandlers() {
    this.io.on('connection', (socket) => {
      this.handleConnection(socket);
    });
  }

  handleConnection(socket) {
    const user = socket.user;
    console.log(`User connected: ${user.id} (${socket.id})`);

    // Track user
    this.users.set(user.id, {
      socketId: socket.id,
      user,
      connectedAt: Date.now()
    });

    // Notify others
    socket.broadcast.emit('user:online', {
      userId: user.id,
      name: user.name
    });

    // Join user's personal room
    socket.join(`user:${user.id}`);

    // Handle room operations
    socket.on('room:join', (roomId) => this.handleJoinRoom(socket, roomId));
    socket.on('room:leave', (roomId) => this.handleLeaveRoom(socket, roomId));

    // Handle messages
    socket.on('message:send', (data) => this.handleMessage(socket, data));
    socket.on('message:typing', (data) => this.handleTyping(socket, data));

    // Handle disconnect
    socket.on('disconnect', (reason) => {
      this.handleDisconnect(socket, reason);
    });

    // Error handling
    socket.on('error', (err) => {
      console.error(`Socket error (${socket.id}):`, err);
    });
  }

  handleJoinRoom(socket, roomId) {
    socket.join(roomId);

    if (!this.rooms.has(roomId)) {
      this.rooms.set(roomId, new Set());
    }
    this.rooms.get(roomId).add(socket.user.id);

    // Notify room members
    socket.to(roomId).emit('room:userJoined', {
      roomId,
      userId: socket.user.id,
      name: socket.user.name
    });

    // Send current members to joining user
    const members = Array.from(this.rooms.get(roomId));
    socket.emit('room:members', { roomId, members });

    console.log(`User ${socket.user.id} joined room ${roomId}`);
  }

  handleLeaveRoom(socket, roomId) {
    socket.leave(roomId);

    const room = this.rooms.get(roomId);
    if (room) {
      room.delete(socket.user.id);
      if (room.size === 0) {
        this.rooms.delete(roomId);
      }
    }

    socket.to(roomId).emit('room:userLeft', {
      roomId,
      userId: socket.user.id
    });

    console.log(`User ${socket.user.id} left room ${roomId}`);
  }

  handleMessage(socket, data) {
    const { roomId, content, type = 'text' } = data;

    const message = {
      id: Date.now().toString(),
      roomId,
      senderId: socket.user.id,
      senderName: socket.user.name,
      content,
      type,
      timestamp: Date.now()
    };

    // Send to room members
    this.io.to(roomId).emit('message:new', message);

    // Could persist message here
    // await this.messageService.save(message);
  }

  handleTyping(socket, data) {
    const { roomId, isTyping } = data;

    socket.to(roomId).emit('message:typing', {
      roomId,
      userId: socket.user.id,
      name: socket.user.name,
      isTyping
    });
  }

  handleDisconnect(socket, reason) {
    const user = socket.user;
    console.log(`User disconnected: ${user.id}, reason: ${reason}`);

    this.users.delete(user.id);

    // Remove from all rooms
    for (const [roomId, members] of this.rooms) {
      if (members.has(user.id)) {
        members.delete(user.id);
        this.io.to(roomId).emit('room:userLeft', {
          roomId,
          userId: user.id
        });
      }
    }

    // Notify others
    socket.broadcast.emit('user:offline', {
      userId: user.id
    });
  }

  // Send to specific user
  sendToUser(userId, event, data) {
    this.io.to(`user:${userId}`).emit(event, data);
  }

  // Send to room
  sendToRoom(roomId, event, data) {
    this.io.to(roomId).emit(event, data);
  }

  // Broadcast to all
  broadcast(event, data) {
    this.io.emit(event, data);
  }

  // Get online users
  getOnlineUsers() {
    return Array.from(this.users.values());
  }

  // Get room members
  getRoomMembers(roomId) {
    const room = this.rooms.get(roomId);
    return room ? Array.from(room) : [];
  }

  async verifyToken(token) {
    // Implement token verification
    // Return user object or throw error
    return { id: 'user-1', name: 'John Doe' };
  }
}

// Usage
const httpServer = http.createServer();
const socketServer = new SocketIOServer(httpServer, {
  corsOrigins: ['http://localhost:3000']
});

httpServer.listen(3000, () => {
  console.log('Server running on port 3000');
});
```

### Socket.IO Client

```javascript
const { io } = require('socket.io-client');

class SocketIOClient {
  constructor(url, options = {}) {
    this.url = url;
    this.options = options;
    this.socket = null;
    this.handlers = new Map();
  }

  connect(token) {
    return new Promise((resolve, reject) => {
      this.socket = io(this.url, {
        auth: { token },
        transports: ['websocket'],
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        timeout: 10000
      });

      this.socket.on('connect', () => {
        console.log('Connected:', this.socket.id);
        resolve(this.socket);
      });

      this.socket.on('connect_error', (err) => {
        console.error('Connection error:', err.message);
        reject(err);
      });

      this.socket.on('disconnect', (reason) => {
        console.log('Disconnected:', reason);
        this.emit('disconnected', reason);
      });

      this.socket.on('reconnect', (attemptNumber) => {
        console.log('Reconnected after', attemptNumber, 'attempts');
      });

      this.socket.on('reconnect_error', (err) => {
        console.error('Reconnection error:', err.message);
      });

      // Setup message handlers
      this.setupHandlers();
    });
  }

  setupHandlers() {
    // User events
    this.socket.on('user:online', (data) => {
      this.emit('userOnline', data);
    });

    this.socket.on('user:offline', (data) => {
      this.emit('userOffline', data);
    });

    // Room events
    this.socket.on('room:members', (data) => {
      this.emit('roomMembers', data);
    });

    this.socket.on('room:userJoined', (data) => {
      this.emit('userJoinedRoom', data);
    });

    this.socket.on('room:userLeft', (data) => {
      this.emit('userLeftRoom', data);
    });

    // Message events
    this.socket.on('message:new', (message) => {
      this.emit('newMessage', message);
    });

    this.socket.on('message:typing', (data) => {
      this.emit('userTyping', data);
    });
  }

  joinRoom(roomId) {
    this.socket.emit('room:join', roomId);
  }

  leaveRoom(roomId) {
    this.socket.emit('room:leave', roomId);
  }

  sendMessage(roomId, content, type = 'text') {
    this.socket.emit('message:send', { roomId, content, type });
  }

  sendTyping(roomId, isTyping) {
    this.socket.emit('message:typing', { roomId, isTyping });
  }

  on(event, handler) {
    this.handlers.set(event, handler);
  }

  off(event) {
    this.handlers.delete(event);
  }

  emit(event, data) {
    const handler = this.handlers.get(event);
    if (handler) {
      handler(data);
    }
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
    }
  }
}

// Usage
const client = new SocketIOClient('http://localhost:3000');

client.on('newMessage', (message) => {
  console.log('New message:', message);
});

client.on('userTyping', (data) => {
  console.log(`${data.name} is typing...`);
});

client.connect('user-token')
  .then(() => {
    client.joinRoom('room-1');
    client.sendMessage('room-1', 'Hello everyone!');
  })
  .catch(console.error);
```

## Server-Sent Events

### SSE Server

```javascript
const http = require('http');
const { EventEmitter } = require('events');

class SSEServer extends EventEmitter {
  constructor() {
    super();
    this.clients = new Map();
    this.clientId = 0;
  }

  handleRequest(req, res) {
    // Set SSE headers
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'X-Accel-Buffering': 'no' // Disable nginx buffering
    });

    const clientId = ++this.clientId;

    const client = {
      id: clientId,
      res,
      connectedAt: Date.now(),
      lastEventId: req.headers['last-event-id'] || '0'
    };

    this.clients.set(clientId, client);

    console.log(`SSE client connected: ${clientId}`);

    // Send initial connection event
    this.sendEvent(clientId, 'connected', { clientId });

    // Send any missed events based on lastEventId
    if (client.lastEventId !== '0') {
      this.sendMissedEvents(client);
    }

    // Handle client disconnect
    req.on('close', () => {
      console.log(`SSE client disconnected: ${clientId}`);
      this.clients.delete(clientId);
      this.emit('clientDisconnected', clientId);
    });

    // Keep connection alive with comments
    const keepAlive = setInterval(() => {
      if (res.writableEnded) {
        clearInterval(keepAlive);
        return;
      }
      res.write(': keepalive\n\n');
    }, 15000);

    this.emit('clientConnected', client);
  }

  sendEvent(clientId, event, data, id) {
    const client = this.clients.get(clientId);
    if (!client || client.res.writableEnded) {
      return false;
    }

    let message = '';

    if (id) {
      message += `id: ${id}\n`;
    }

    if (event) {
      message += `event: ${event}\n`;
    }

    const dataStr = typeof data === 'string' ? data : JSON.stringify(data);
    message += `data: ${dataStr}\n\n`;

    client.res.write(message);
    return true;
  }

  broadcast(event, data, id) {
    for (const clientId of this.clients.keys()) {
      this.sendEvent(clientId, event, data, id);
    }
  }

  sendToMany(clientIds, event, data, id) {
    for (const clientId of clientIds) {
      this.sendEvent(clientId, event, data, id);
    }
  }

  // Override to implement event recovery
  sendMissedEvents(client) {
    // Implement based on your event storage
  }

  getClientCount() {
    return this.clients.size;
  }

  close(clientId) {
    const client = this.clients.get(clientId);
    if (client) {
      client.res.end();
      this.clients.delete(clientId);
    }
  }

  closeAll() {
    for (const client of this.clients.values()) {
      client.res.end();
    }
    this.clients.clear();
  }
}

// Express integration
const express = require('express');

function createSSEApp() {
  const app = express();
  const sseServer = new SSEServer();

  // SSE endpoint
  app.get('/events', (req, res) => {
    sseServer.handleRequest(req, res);
  });

  // Send event endpoint
  app.post('/broadcast', express.json(), (req, res) => {
    const { event, data } = req.body;
    sseServer.broadcast(event, data, Date.now().toString());
    res.json({ success: true, clients: sseServer.getClientCount() });
  });

  // Stats endpoint
  app.get('/stats', (req, res) => {
    res.json({ clients: sseServer.getClientCount() });
  });

  return { app, sseServer };
}

// Usage
const { app, sseServer } = createSSEApp();

// Simulate periodic updates
setInterval(() => {
  sseServer.broadcast('heartbeat', {
    timestamp: Date.now(),
    clients: sseServer.getClientCount()
  });
}, 5000);

app.listen(3000, () => {
  console.log('SSE server running on port 3000');
});
```

### SSE Client

```javascript
class SSEClient {
  constructor(url, options = {}) {
    this.url = url;
    this.reconnect = options.reconnect !== false;
    this.reconnectDelay = options.reconnectDelay || 3000;
    this.lastEventId = options.lastEventId || null;

    this.eventSource = null;
    this.handlers = new Map();
  }

  connect() {
    let url = this.url;
    if (this.lastEventId) {
      url += `?lastEventId=${this.lastEventId}`;
    }

    this.eventSource = new EventSource(url);

    this.eventSource.onopen = () => {
      console.log('SSE connected');
      this.emit('connected');
    };

    this.eventSource.onerror = (err) => {
      console.error('SSE error:', err);

      if (this.eventSource.readyState === EventSource.CLOSED) {
        this.emit('disconnected');

        if (this.reconnect) {
          setTimeout(() => this.connect(), this.reconnectDelay);
        }
      }
    };

    // Default message handler
    this.eventSource.onmessage = (event) => {
      this.lastEventId = event.lastEventId;
      this.handleEvent('message', event.data);
    };

    // Setup named event handlers
    for (const [eventName] of this.handlers) {
      if (eventName !== 'connected' && eventName !== 'disconnected') {
        this.addEventSourceListener(eventName);
      }
    }
  }

  addEventSourceListener(eventName) {
    this.eventSource.addEventListener(eventName, (event) => {
      this.lastEventId = event.lastEventId;
      this.handleEvent(eventName, event.data);
    });
  }

  handleEvent(eventName, data) {
    let parsed;
    try {
      parsed = JSON.parse(data);
    } catch {
      parsed = data;
    }

    this.emit(eventName, parsed);
  }

  on(event, handler) {
    this.handlers.set(event, handler);

    if (this.eventSource && event !== 'connected' && event !== 'disconnected') {
      this.addEventSourceListener(event);
    }
  }

  off(event) {
    this.handlers.delete(event);
  }

  emit(event, data) {
    const handler = this.handlers.get(event);
    if (handler) {
      handler(data);
    }
  }

  close() {
    this.reconnect = false;
    if (this.eventSource) {
      this.eventSource.close();
    }
  }
}

// Browser usage
const sseClient = new SSEClient('/events');

sseClient.on('connected', () => {
  console.log('Connected to SSE');
});

sseClient.on('heartbeat', (data) => {
  console.log('Heartbeat:', data);
});

sseClient.on('notification', (data) => {
  console.log('Notification:', data);
});

sseClient.connect();
```

## Real-Time Patterns

### Pub/Sub Pattern

```javascript
class PubSubServer {
  constructor(io) {
    this.io = io;
    this.channels = new Map();
  }

  subscribe(socket, channel) {
    socket.join(channel);

    if (!this.channels.has(channel)) {
      this.channels.set(channel, new Set());
    }
    this.channels.get(channel).add(socket.id);

    socket.emit('subscribed', { channel });
  }

  unsubscribe(socket, channel) {
    socket.leave(channel);

    const subscribers = this.channels.get(channel);
    if (subscribers) {
      subscribers.delete(socket.id);
      if (subscribers.size === 0) {
        this.channels.delete(channel);
      }
    }

    socket.emit('unsubscribed', { channel });
  }

  publish(channel, data) {
    this.io.to(channel).emit('message', {
      channel,
      data,
      timestamp: Date.now()
    });
  }

  getSubscriberCount(channel) {
    const subscribers = this.channels.get(channel);
    return subscribers ? subscribers.size : 0;
  }

  getChannels() {
    return Array.from(this.channels.keys());
  }
}
```

### Presence System

```javascript
class PresenceSystem {
  constructor(io) {
    this.io = io;
    this.users = new Map();
    this.socketToUser = new Map();
  }

  userConnected(socket, user) {
    const userId = user.id;

    // Track socket to user mapping
    this.socketToUser.set(socket.id, userId);

    // Add to user's socket list
    if (!this.users.has(userId)) {
      this.users.set(userId, {
        user,
        sockets: new Set(),
        status: 'online',
        lastSeen: Date.now()
      });

      // First connection - broadcast online
      socket.broadcast.emit('presence:online', {
        userId,
        user: { id: user.id, name: user.name }
      });
    }

    this.users.get(userId).sockets.add(socket.id);
  }

  userDisconnected(socket) {
    const userId = this.socketToUser.get(socket.id);
    if (!userId) return;

    this.socketToUser.delete(socket.id);

    const userData = this.users.get(userId);
    if (!userData) return;

    userData.sockets.delete(socket.id);
    userData.lastSeen = Date.now();

    // Last socket disconnected
    if (userData.sockets.size === 0) {
      // Wait before marking offline (handle reconnects)
      setTimeout(() => {
        const current = this.users.get(userId);
        if (current && current.sockets.size === 0) {
          this.users.delete(userId);
          this.io.emit('presence:offline', {
            userId,
            lastSeen: current.lastSeen
          });
        }
      }, 5000);
    }
  }

  updateStatus(userId, status) {
    const userData = this.users.get(userId);
    if (!userData) return;

    userData.status = status;

    this.io.emit('presence:status', {
      userId,
      status
    });
  }

  getOnlineUsers() {
    return Array.from(this.users.entries()).map(([id, data]) => ({
      id,
      name: data.user.name,
      status: data.status,
      connections: data.sockets.size
    }));
  }

  isOnline(userId) {
    return this.users.has(userId) && this.users.get(userId).sockets.size > 0;
  }
}
```

### Rate Limiting for WebSockets

```javascript
class WebSocketRateLimiter {
  constructor(options = {}) {
    this.windowMs = options.windowMs || 60000;
    this.maxRequests = options.maxRequests || 100;
    this.clients = new Map();
  }

  check(clientId) {
    const now = Date.now();
    let clientData = this.clients.get(clientId);

    if (!clientData) {
      clientData = { count: 0, windowStart: now };
      this.clients.set(clientId, clientData);
    }

    // Reset window if expired
    if (now - clientData.windowStart > this.windowMs) {
      clientData.count = 0;
      clientData.windowStart = now;
    }

    clientData.count++;

    if (clientData.count > this.maxRequests) {
      return {
        allowed: false,
        retryAfter: Math.ceil((this.windowMs - (now - clientData.windowStart)) / 1000)
      };
    }

    return { allowed: true, remaining: this.maxRequests - clientData.count };
  }

  middleware() {
    return (socket, next) => {
      const originalEmit = socket.emit.bind(socket);
      const limiter = this;

      socket.emit = function(event, ...args) {
        // Don't limit system events
        if (['disconnect', 'error'].includes(event)) {
          return originalEmit(event, ...args);
        }

        const result = limiter.check(socket.id);

        if (!result.allowed) {
          return originalEmit('rate_limited', {
            message: 'Too many messages',
            retryAfter: result.retryAfter
          });
        }

        return originalEmit(event, ...args);
      };

      next();
    };
  }

  cleanup() {
    const now = Date.now();
    for (const [clientId, data] of this.clients) {
      if (now - data.windowStart > this.windowMs * 2) {
        this.clients.delete(clientId);
      }
    }
  }
}
```

## Scaling WebSockets

### Redis Adapter for Socket.IO

```javascript
const { Server } = require('socket.io');
const { createAdapter } = require('@socket.io/redis-adapter');
const { createClient } = require('redis');

async function createScalableServer(httpServer) {
  const pubClient = createClient({ url: 'redis://localhost:6379' });
  const subClient = pubClient.duplicate();

  await Promise.all([pubClient.connect(), subClient.connect()]);

  const io = new Server(httpServer);
  io.adapter(createAdapter(pubClient, subClient));

  return io;
}

// Sticky sessions with cluster
const cluster = require('cluster');
const http = require('http');
const { setupPrimary, setupWorker } = require('@socket.io/sticky');

if (cluster.isPrimary) {
  const httpServer = http.createServer();

  setupPrimary(httpServer, {
    loadBalancingMethod: 'least-connection'
  });

  httpServer.listen(3000);

  for (let i = 0; i < require('os').cpus().length; i++) {
    cluster.fork();
  }

} else {
  const httpServer = http.createServer();
  const io = new Server(httpServer);

  setupWorker(io);

  io.on('connection', (socket) => {
    console.log(`Worker ${process.pid}: connection ${socket.id}`);
  });
}
```

## Summary

Key concepts covered:
- WebSocket protocol fundamentals
- Native ws library implementation
- Socket.IO features and patterns
- Server-Sent Events for one-way updates
- Real-time patterns (pub/sub, presence)
- Authentication and security
- Scaling strategies with Redis

When to use each:
- WebSocket: Full-duplex, custom protocol needs
- Socket.IO: Rich features, fallback support, rooms
- SSE: Server-to-client updates only, simpler setup

Best practices:
1. Implement heartbeat/ping-pong
2. Handle reconnection gracefully
3. Authenticate connections
4. Rate limit messages
5. Use rooms/channels for efficient broadcasting
6. Plan for horizontal scaling from the start

## Questions to Consider

1. When would you choose WebSocket over Socket.IO?
2. How do you handle authentication in WebSocket connections?
3. What strategies ensure message delivery reliability?
4. How do you scale WebSocket servers horizontally?
5. When is SSE a better choice than WebSocket?
