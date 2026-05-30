---
title: "Part 10: Child Processes and Worker Threads"
description: "Leverage multiple CPU cores with child processes and worker threads for parallel execution and CPU-intensive operations"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "child-process", "worker-threads", "parallel", "cpu"]
difficulty: "Advanced"
readtime: "30"
---

# Part 10: Child Processes and Worker Threads

Node.js provides powerful mechanisms for parallel execution and leveraging multiple CPU cores. This guide covers child processes for external command execution and worker threads for CPU-intensive JavaScript operations.

## Table of Contents
1. Child Process Fundamentals
2. Spawn, Exec, Fork Methods
3. Inter-Process Communication
4. Process Management Patterns
5. Worker Threads Deep Dive
6. Thread Communication
7. Thread Pools and Work Distribution
8. Real-World Applications

## Child Process Fundamentals

### Overview of Child Process Module

```javascript
const { spawn, exec, execFile, fork } = require('child_process');

/*
Child Process Methods:

spawn()    - Streams I/O, best for long-running processes
exec()     - Buffers output, best for short commands
execFile() - Like exec but runs file directly (more secure)
fork()     - Special spawn for Node.js processes with IPC
*/

// Basic spawn example
const ls = spawn('ls', ['-la']);

ls.stdout.on('data', (data) => {
  console.log(`stdout: ${data}`);
});

ls.stderr.on('data', (data) => {
  console.error(`stderr: ${data}`);
});

ls.on('close', (code) => {
  console.log(`child process exited with code ${code}`);
});
```

### Understanding Process Streams

```
Parent Process                    Child Process
+------------------+              +------------------+
|                  |    stdin     |                  |
|   child.stdin    | -----------> |   process.stdin  |
|                  |              |                  |
|   child.stdout   | <----------- |   process.stdout |
|                  |    stdout    |                  |
|   child.stderr   | <----------- |   process.stderr |
|                  |    stderr    |                  |
+------------------+              +------------------+
```

## Spawn, Exec, Fork Methods

### spawn() - Streaming Process

```javascript
const { spawn } = require('child_process');

class ProcessRunner {
  // Basic spawn with promise
  static run(command, args = [], options = {}) {
    return new Promise((resolve, reject) => {
      const proc = spawn(command, args, {
        cwd: options.cwd,
        env: { ...process.env, ...options.env },
        shell: options.shell || false
      });

      const stdout = [];
      const stderr = [];

      proc.stdout.on('data', (data) => {
        stdout.push(data);
        if (options.onStdout) options.onStdout(data);
      });

      proc.stderr.on('data', (data) => {
        stderr.push(data);
        if (options.onStderr) options.onStderr(data);
      });

      proc.on('error', reject);

      proc.on('close', (code, signal) => {
        resolve({
          code,
          signal,
          stdout: Buffer.concat(stdout).toString(),
          stderr: Buffer.concat(stderr).toString()
        });
      });
    });
  }

  // Spawn with input
  static runWithInput(command, args, input, options = {}) {
    return new Promise((resolve, reject) => {
      const proc = spawn(command, args, options);

      const stdout = [];
      const stderr = [];

      proc.stdout.on('data', (data) => stdout.push(data));
      proc.stderr.on('data', (data) => stderr.push(data));

      proc.on('error', reject);

      proc.on('close', (code) => {
        resolve({
          code,
          stdout: Buffer.concat(stdout).toString(),
          stderr: Buffer.concat(stderr).toString()
        });
      });

      // Write input and close stdin
      proc.stdin.write(input);
      proc.stdin.end();
    });
  }

  // Pipe between processes
  static pipe(commands) {
    return new Promise((resolve, reject) => {
      const processes = [];
      const lastStderr = [];

      for (let i = 0; i < commands.length; i++) {
        const [cmd, ...args] = commands[i];
        const proc = spawn(cmd, args);
        processes.push(proc);

        if (i > 0) {
          // Pipe previous stdout to current stdin
          processes[i - 1].stdout.pipe(proc.stdin);
        }

        if (i === commands.length - 1) {
          // Last process
          const stdout = [];
          proc.stdout.on('data', (data) => stdout.push(data));
          proc.stderr.on('data', (data) => lastStderr.push(data));

          proc.on('close', (code) => {
            resolve({
              code,
              stdout: Buffer.concat(stdout).toString(),
              stderr: Buffer.concat(lastStderr).toString()
            });
          });
        }

        proc.on('error', reject);
      }
    });
  }
}

// Usage examples
async function spawnExamples() {
  // Basic command
  const result = await ProcessRunner.run('ls', ['-la', '/tmp']);
  console.log('Files:', result.stdout);

  // With streaming output
  await ProcessRunner.run('find', ['.', '-name', '*.js'], {
    onStdout: (data) => process.stdout.write(data)
  });

  // With input
  const sorted = await ProcessRunner.runWithInput(
    'sort', [],
    'banana\napple\ncherry\n'
  );
  console.log('Sorted:', sorted.stdout);

  // Piped commands: cat file | grep pattern | wc -l
  const piped = await ProcessRunner.pipe([
    ['cat', './data.txt'],
    ['grep', 'error'],
    ['wc', '-l']
  ]);
  console.log('Error count:', piped.stdout.trim());
}
```

### exec() - Buffered Command Execution

```javascript
const { exec, execFile } = require('child_process');
const util = require('util');

const execPromise = util.promisify(exec);
const execFilePromise = util.promisify(execFile);

class CommandExecutor {
  // Simple command execution
  static async exec(command, options = {}) {
    const defaults = {
      maxBuffer: 10 * 1024 * 1024, // 10MB
      timeout: 30000,
      encoding: 'utf8'
    };

    try {
      const { stdout, stderr } = await execPromise(command, {
        ...defaults,
        ...options
      });
      return { success: true, stdout, stderr };
    } catch (error) {
      return {
        success: false,
        code: error.code,
        stdout: error.stdout,
        stderr: error.stderr,
        error: error.message
      };
    }
  }

  // Execute file directly (more secure)
  static async execFile(file, args = [], options = {}) {
    try {
      const { stdout, stderr } = await execFilePromise(file, args, options);
      return { success: true, stdout, stderr };
    } catch (error) {
      return {
        success: false,
        code: error.code,
        stdout: error.stdout,
        stderr: error.stderr,
        error: error.message
      };
    }
  }

  // Execute with timeout and retry
  static async execWithRetry(command, options = {}) {
    const { retries = 3, retryDelay = 1000, ...execOptions } = options;

    for (let attempt = 1; attempt <= retries; attempt++) {
      const result = await this.exec(command, execOptions);

      if (result.success) {
        return result;
      }

      if (attempt < retries) {
        console.log(`Attempt ${attempt} failed, retrying...`);
        await new Promise(r => setTimeout(r, retryDelay * attempt));
      }
    }

    throw new Error(`Command failed after ${retries} attempts`);
  }

  // Execute multiple commands in parallel
  static async execParallel(commands) {
    const results = await Promise.allSettled(
      commands.map(cmd => this.exec(cmd))
    );

    return results.map((result, index) => ({
      command: commands[index],
      ...result.status === 'fulfilled' ? result.value : { error: result.reason }
    }));
  }
}

// Usage
async function execExamples() {
  // Simple command
  const result = await CommandExecutor.exec('echo "Hello, World!"');
  console.log(result.stdout);

  // Git commands
  const gitStatus = await CommandExecutor.exec('git status --short');
  console.log('Git status:', gitStatus.stdout);

  // With retry
  const npmInstall = await CommandExecutor.execWithRetry('npm install', {
    retries: 3,
    timeout: 60000
  });

  // Parallel execution
  const results = await CommandExecutor.execParallel([
    'node --version',
    'npm --version',
    'git --version'
  ]);
  console.log('Versions:', results.map(r => r.stdout?.trim()));
}
```

### fork() - Node.js Child Processes

```javascript
// parent.js
const { fork } = require('child_process');
const path = require('path');

class NodeProcessManager {
  constructor() {
    this.processes = new Map();
  }

  // Fork a worker process
  fork(scriptPath, options = {}) {
    const id = options.id || Date.now().toString();
    const absolutePath = path.resolve(scriptPath);

    const child = fork(absolutePath, options.args || [], {
      cwd: options.cwd,
      env: { ...process.env, ...options.env, WORKER_ID: id },
      execArgv: options.execArgv || [],
      silent: options.silent || false
    });

    const worker = {
      id,
      process: child,
      pending: new Map(),
      messageId: 0
    };

    child.on('message', (msg) => {
      if (msg.requestId && worker.pending.has(msg.requestId)) {
        const { resolve, reject } = worker.pending.get(msg.requestId);
        worker.pending.delete(msg.requestId);

        if (msg.error) {
          reject(new Error(msg.error));
        } else {
          resolve(msg.result);
        }
      }
    });

    child.on('error', (err) => {
      console.error(`Worker ${id} error:`, err);
    });

    child.on('exit', (code, signal) => {
      console.log(`Worker ${id} exited with code ${code}`);
      this.processes.delete(id);

      // Reject pending requests
      for (const { reject } of worker.pending.values()) {
        reject(new Error('Worker exited'));
      }
    });

    this.processes.set(id, worker);
    return worker;
  }

  // Send message and wait for response
  async send(workerId, action, data) {
    const worker = this.processes.get(workerId);
    if (!worker) {
      throw new Error(`Worker ${workerId} not found`);
    }

    const requestId = ++worker.messageId;

    return new Promise((resolve, reject) => {
      worker.pending.set(requestId, { resolve, reject });

      worker.process.send({
        requestId,
        action,
        data
      });

      // Timeout
      setTimeout(() => {
        if (worker.pending.has(requestId)) {
          worker.pending.delete(requestId);
          reject(new Error('Request timeout'));
        }
      }, 30000);
    });
  }

  // Broadcast to all workers
  broadcast(action, data) {
    for (const worker of this.processes.values()) {
      worker.process.send({ action, data });
    }
  }

  // Kill a worker
  kill(workerId, signal = 'SIGTERM') {
    const worker = this.processes.get(workerId);
    if (worker) {
      worker.process.kill(signal);
      this.processes.delete(workerId);
    }
  }

  // Kill all workers
  killAll(signal = 'SIGTERM') {
    for (const [id] of this.processes) {
      this.kill(id, signal);
    }
  }
}

// worker.js - Child process script
/*
process.on('message', async (msg) => {
  const { requestId, action, data } = msg;

  try {
    let result;

    switch (action) {
      case 'compute':
        result = heavyComputation(data);
        break;
      case 'fetch':
        result = await fetchData(data.url);
        break;
      default:
        throw new Error(`Unknown action: ${action}`);
    }

    process.send({ requestId, result });
  } catch (err) {
    process.send({ requestId, error: err.message });
  }
});

function heavyComputation(data) {
  // CPU-intensive work
  return { computed: true, input: data };
}
*/

// Usage
async function forkExample() {
  const manager = new NodeProcessManager();

  // Fork workers
  const worker1 = manager.fork('./worker.js', { id: 'worker-1' });
  const worker2 = manager.fork('./worker.js', { id: 'worker-2' });

  // Send tasks
  const result1 = await manager.send('worker-1', 'compute', { value: 42 });
  console.log('Result 1:', result1);

  // Broadcast update
  manager.broadcast('updateConfig', { debug: true });

  // Cleanup
  manager.killAll();
}
```

## Inter-Process Communication

### Advanced IPC Patterns

```javascript
const { fork } = require('child_process');
const { EventEmitter } = require('events');

class IPCChannel extends EventEmitter {
  constructor(process, options = {}) {
    super();
    this.process = process;
    this.timeout = options.timeout || 30000;
    this.pending = new Map();
    this.requestId = 0;

    this.setupListeners();
  }

  setupListeners() {
    this.process.on('message', (msg) => {
      this.handleMessage(msg);
    });

    this.process.on('error', (err) => {
      this.emit('error', err);
    });

    this.process.on('exit', (code, signal) => {
      this.emit('exit', { code, signal });
      this.rejectAllPending('Process exited');
    });
  }

  handleMessage(msg) {
    // Response to a request
    if (msg.responseId) {
      const pending = this.pending.get(msg.responseId);
      if (pending) {
        this.pending.delete(msg.responseId);
        clearTimeout(pending.timer);

        if (msg.error) {
          pending.reject(new Error(msg.error));
        } else {
          pending.resolve(msg.data);
        }
      }
      return;
    }

    // Incoming request
    if (msg.requestId) {
      this.emit('request', {
        id: msg.requestId,
        type: msg.type,
        data: msg.data,
        reply: (data) => this.sendReply(msg.requestId, data),
        error: (err) => this.sendError(msg.requestId, err)
      });
      return;
    }

    // Event message
    if (msg.event) {
      this.emit(msg.event, msg.data);
    }
  }

  // Send request and wait for response
  request(type, data) {
    return new Promise((resolve, reject) => {
      const id = ++this.requestId;

      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('Request timeout'));
      }, this.timeout);

      this.pending.set(id, { resolve, reject, timer });

      this.process.send({
        requestId: id,
        type,
        data
      });
    });
  }

  // Send reply to a request
  sendReply(requestId, data) {
    this.process.send({
      responseId: requestId,
      data
    });
  }

  // Send error reply
  sendError(requestId, error) {
    this.process.send({
      responseId: requestId,
      error: error.message || error
    });
  }

  // Send one-way event
  emit(event, data) {
    if (event === 'request' || event === 'error' || event === 'exit') {
      return super.emit(event, data);
    }

    this.process.send({ event, data });
    return true;
  }

  rejectAllPending(message) {
    for (const { reject, timer } of this.pending.values()) {
      clearTimeout(timer);
      reject(new Error(message));
    }
    this.pending.clear();
  }
}

// Shared memory using SharedArrayBuffer
class SharedCounter {
  constructor() {
    // Create shared buffer
    this.buffer = new SharedArrayBuffer(4);
    this.view = new Int32Array(this.buffer);
  }

  increment() {
    return Atomics.add(this.view, 0, 1) + 1;
  }

  decrement() {
    return Atomics.sub(this.view, 0, 1) - 1;
  }

  get() {
    return Atomics.load(this.view, 0);
  }

  set(value) {
    Atomics.store(this.view, 0, value);
  }

  // For passing to worker
  getBuffer() {
    return this.buffer;
  }

  // Create from received buffer
  static fromBuffer(buffer) {
    const counter = new SharedCounter();
    counter.buffer = buffer;
    counter.view = new Int32Array(buffer);
    return counter;
  }
}
```

## Process Management Patterns

### Process Pool

```javascript
const { fork } = require('child_process');
const path = require('path');

class ProcessPool {
  constructor(scriptPath, options = {}) {
    this.scriptPath = path.resolve(scriptPath);
    this.size = options.size || require('os').cpus().length;
    this.maxQueueSize = options.maxQueueSize || 1000;
    this.idleTimeout = options.idleTimeout || 60000;

    this.workers = [];
    this.available = [];
    this.queue = [];
    this.taskId = 0;
  }

  async initialize() {
    for (let i = 0; i < this.size; i++) {
      await this.createWorker();
    }
    console.log(`Process pool initialized with ${this.size} workers`);
  }

  createWorker() {
    return new Promise((resolve, reject) => {
      const worker = fork(this.scriptPath);

      const workerInfo = {
        process: worker,
        id: this.workers.length,
        busy: false,
        taskCount: 0,
        currentTask: null
      };

      worker.on('message', (msg) => {
        this.handleWorkerMessage(workerInfo, msg);
      });

      worker.on('error', (err) => {
        console.error(`Worker ${workerInfo.id} error:`, err);
        this.handleWorkerExit(workerInfo);
      });

      worker.on('exit', (code) => {
        if (code !== 0) {
          console.error(`Worker ${workerInfo.id} exited with code ${code}`);
        }
        this.handleWorkerExit(workerInfo);
      });

      // Wait for ready signal
      worker.once('message', (msg) => {
        if (msg.type === 'ready') {
          this.workers.push(workerInfo);
          this.available.push(workerInfo);
          resolve(workerInfo);
        }
      });

      // Timeout for initialization
      setTimeout(() => {
        reject(new Error('Worker initialization timeout'));
      }, 10000);
    });
  }

  handleWorkerMessage(workerInfo, msg) {
    if (msg.type === 'result' && workerInfo.currentTask) {
      const task = workerInfo.currentTask;
      workerInfo.currentTask = null;
      workerInfo.busy = false;
      workerInfo.taskCount++;

      if (msg.error) {
        task.reject(new Error(msg.error));
      } else {
        task.resolve(msg.result);
      }

      this.available.push(workerInfo);
      this.processQueue();
    }
  }

  handleWorkerExit(workerInfo) {
    // Remove from arrays
    const workerIdx = this.workers.indexOf(workerInfo);
    if (workerIdx !== -1) {
      this.workers.splice(workerIdx, 1);
    }

    const availIdx = this.available.indexOf(workerInfo);
    if (availIdx !== -1) {
      this.available.splice(availIdx, 1);
    }

    // Reject current task
    if (workerInfo.currentTask) {
      workerInfo.currentTask.reject(new Error('Worker died'));
    }

    // Spawn replacement
    this.createWorker().catch(console.error);
  }

  execute(taskType, data) {
    return new Promise((resolve, reject) => {
      const task = {
        id: ++this.taskId,
        type: taskType,
        data,
        resolve,
        reject,
        createdAt: Date.now()
      };

      if (this.available.length > 0) {
        this.assignTask(task);
      } else if (this.queue.length < this.maxQueueSize) {
        this.queue.push(task);
      } else {
        reject(new Error('Queue full'));
      }
    });
  }

  assignTask(task) {
    const worker = this.available.pop();
    worker.busy = true;
    worker.currentTask = task;

    worker.process.send({
      type: 'task',
      taskId: task.id,
      taskType: task.type,
      data: task.data
    });
  }

  processQueue() {
    while (this.queue.length > 0 && this.available.length > 0) {
      const task = this.queue.shift();
      this.assignTask(task);
    }
  }

  getStats() {
    return {
      totalWorkers: this.workers.length,
      availableWorkers: this.available.length,
      busyWorkers: this.workers.length - this.available.length,
      queueLength: this.queue.length,
      totalTasks: this.workers.reduce((sum, w) => sum + w.taskCount, 0)
    };
  }

  async shutdown(timeout = 5000) {
    // Reject queued tasks
    for (const task of this.queue) {
      task.reject(new Error('Pool shutting down'));
    }
    this.queue = [];

    // Wait for busy workers
    const deadline = Date.now() + timeout;
    while (this.available.length < this.workers.length) {
      if (Date.now() > deadline) break;
      await new Promise(r => setTimeout(r, 100));
    }

    // Kill all workers
    for (const worker of this.workers) {
      worker.process.kill();
    }
    this.workers = [];
    this.available = [];
  }
}

// pool-worker.js
/*
process.send({ type: 'ready' });

process.on('message', async (msg) => {
  if (msg.type === 'task') {
    try {
      const result = await handleTask(msg.taskType, msg.data);
      process.send({ type: 'result', taskId: msg.taskId, result });
    } catch (err) {
      process.send({ type: 'result', taskId: msg.taskId, error: err.message });
    }
  }
});

async function handleTask(type, data) {
  switch (type) {
    case 'compute':
      return computeIntensive(data);
    case 'transform':
      return transformData(data);
    default:
      throw new Error(`Unknown task type: ${type}`);
  }
}
*/
```

## Worker Threads Deep Dive

### Basic Worker Thread Usage

```javascript
const {
  Worker,
  isMainThread,
  parentPort,
  workerData,
  threadId
} = require('worker_threads');

// Main thread
if (isMainThread) {
  // Create worker
  const worker = new Worker(__filename, {
    workerData: { input: 'Hello from main' }
  });

  worker.on('message', (msg) => {
    console.log('Main received:', msg);
  });

  worker.on('error', (err) => {
    console.error('Worker error:', err);
  });

  worker.on('exit', (code) => {
    console.log('Worker exited with code:', code);
  });

  // Send message to worker
  worker.postMessage({ command: 'process', value: 42 });
}
// Worker thread
else {
  console.log('Worker started with data:', workerData);
  console.log('Thread ID:', threadId);

  parentPort.on('message', (msg) => {
    console.log('Worker received:', msg);

    // Process and send result
    const result = msg.value * 2;
    parentPort.postMessage({ result });
  });
}
```

### Worker Thread Class Wrapper

```javascript
const { Worker, isMainThread } = require('worker_threads');
const path = require('path');
const { EventEmitter } = require('events');

class ThreadWorker extends EventEmitter {
  constructor(scriptPath, options = {}) {
    super();
    this.scriptPath = path.resolve(scriptPath);
    this.worker = null;
    this.pending = new Map();
    this.requestId = 0;
    this.options = options;
  }

  start() {
    this.worker = new Worker(this.scriptPath, {
      workerData: this.options.workerData,
      resourceLimits: this.options.resourceLimits
    });

    this.worker.on('message', (msg) => this.handleMessage(msg));
    this.worker.on('error', (err) => this.emit('error', err));
    this.worker.on('exit', (code) => this.handleExit(code));

    return new Promise((resolve) => {
      this.worker.once('online', resolve);
    });
  }

  handleMessage(msg) {
    if (msg.requestId && this.pending.has(msg.requestId)) {
      const { resolve, reject, timer } = this.pending.get(msg.requestId);
      this.pending.delete(msg.requestId);
      clearTimeout(timer);

      if (msg.error) {
        reject(new Error(msg.error));
      } else {
        resolve(msg.result);
      }
    } else if (msg.event) {
      this.emit(msg.event, msg.data);
    }
  }

  handleExit(code) {
    for (const { reject, timer } of this.pending.values()) {
      clearTimeout(timer);
      reject(new Error(`Worker exited with code ${code}`));
    }
    this.pending.clear();
    this.emit('exit', code);
  }

  execute(type, data, timeout = 30000) {
    return new Promise((resolve, reject) => {
      const requestId = ++this.requestId;

      const timer = setTimeout(() => {
        this.pending.delete(requestId);
        reject(new Error('Request timeout'));
      }, timeout);

      this.pending.set(requestId, { resolve, reject, timer });

      this.worker.postMessage({ requestId, type, data });
    });
  }

  postMessage(data) {
    this.worker.postMessage(data);
  }

  terminate() {
    return this.worker.terminate();
  }
}

// Worker script template
/*
const { parentPort, workerData } = require('worker_threads');

parentPort.on('message', async (msg) => {
  const { requestId, type, data } = msg;

  try {
    const result = await processTask(type, data);
    parentPort.postMessage({ requestId, result });
  } catch (err) {
    parentPort.postMessage({ requestId, error: err.message });
  }
});

async function processTask(type, data) {
  switch (type) {
    case 'hash':
      return computeHash(data);
    case 'compress':
      return compressData(data);
    default:
      throw new Error(`Unknown task: ${type}`);
  }
}
*/

// Usage
async function workerExample() {
  const worker = new ThreadWorker('./compute-worker.js', {
    workerData: { algorithm: 'sha256' }
  });

  await worker.start();

  const result = await worker.execute('hash', { input: 'hello' });
  console.log('Hash result:', result);

  await worker.terminate();
}
```

## Thread Communication

### Shared Memory with SharedArrayBuffer

```javascript
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');

// Shared memory patterns
class SharedMemory {
  constructor(size) {
    this.buffer = new SharedArrayBuffer(size);
    this.view = new DataView(this.buffer);
  }

  // Atomic operations
  readInt32(offset) {
    const arr = new Int32Array(this.buffer, offset, 1);
    return Atomics.load(arr, 0);
  }

  writeInt32(offset, value) {
    const arr = new Int32Array(this.buffer, offset, 1);
    Atomics.store(arr, 0, value);
  }

  incrementInt32(offset) {
    const arr = new Int32Array(this.buffer, offset, 1);
    return Atomics.add(arr, 0, 1);
  }

  compareAndSwap(offset, expected, replacement) {
    const arr = new Int32Array(this.buffer, offset, 1);
    return Atomics.compareExchange(arr, 0, expected, replacement);
  }

  // Wait and notify
  wait(offset, expectedValue, timeout) {
    const arr = new Int32Array(this.buffer, offset, 1);
    return Atomics.wait(arr, 0, expectedValue, timeout);
  }

  notify(offset, count = 1) {
    const arr = new Int32Array(this.buffer, offset, 1);
    return Atomics.notify(arr, 0, count);
  }

  getBuffer() {
    return this.buffer;
  }

  static fromBuffer(buffer) {
    const mem = new SharedMemory(0);
    mem.buffer = buffer;
    mem.view = new DataView(buffer);
    return mem;
  }
}

// Ring buffer for thread-safe queue
class SharedRingBuffer {
  constructor(capacity, itemSize) {
    // Layout: [readPos(4), writePos(4), ...items]
    const headerSize = 8;
    const bufferSize = headerSize + capacity * itemSize;

    this.buffer = new SharedArrayBuffer(bufferSize);
    this.header = new Int32Array(this.buffer, 0, 2);
    this.data = new Uint8Array(this.buffer, headerSize);
    this.capacity = capacity;
    this.itemSize = itemSize;
  }

  push(item) {
    const writePos = Atomics.load(this.header, 1);
    const readPos = Atomics.load(this.header, 0);

    const nextWrite = (writePos + 1) % this.capacity;
    if (nextWrite === readPos) {
      return false; // Buffer full
    }

    // Write item
    const offset = writePos * this.itemSize;
    const itemBuffer = Buffer.from(JSON.stringify(item));
    for (let i = 0; i < Math.min(itemBuffer.length, this.itemSize); i++) {
      this.data[offset + i] = itemBuffer[i];
    }

    // Update write position
    Atomics.store(this.header, 1, nextWrite);
    return true;
  }

  pop() {
    const readPos = Atomics.load(this.header, 0);
    const writePos = Atomics.load(this.header, 1);

    if (readPos === writePos) {
      return null; // Buffer empty
    }

    // Read item
    const offset = readPos * this.itemSize;
    const itemBytes = this.data.slice(offset, offset + this.itemSize);
    const itemStr = Buffer.from(itemBytes).toString().replace(/\0+$/, '');
    const item = JSON.parse(itemStr);

    // Update read position
    Atomics.store(this.header, 0, (readPos + 1) % this.capacity);
    return item;
  }

  size() {
    const readPos = Atomics.load(this.header, 0);
    const writePos = Atomics.load(this.header, 1);
    return (writePos - readPos + this.capacity) % this.capacity;
  }
}

// Example: Multi-threaded counter
if (isMainThread) {
  const sharedMem = new SharedMemory(4);

  const workers = [];
  for (let i = 0; i < 4; i++) {
    const worker = new Worker(__filename, {
      workerData: { buffer: sharedMem.getBuffer(), increments: 1000 }
    });
    workers.push(worker);
  }

  Promise.all(workers.map(w => new Promise(r => w.on('exit', r))))
    .then(() => {
      console.log('Final count:', sharedMem.readInt32(0));
      // Should be 4000 (4 workers x 1000 increments)
    });
} else {
  const sharedMem = SharedMemory.fromBuffer(workerData.buffer);

  for (let i = 0; i < workerData.increments; i++) {
    sharedMem.incrementInt32(0);
  }

  parentPort.close();
}
```

### Message Channels

```javascript
const {
  Worker,
  isMainThread,
  MessageChannel,
  parentPort
} = require('worker_threads');

// Create dedicated communication channels
class ChannelManager {
  constructor() {
    this.channels = new Map();
  }

  createChannel(name) {
    const { port1, port2 } = new MessageChannel();
    this.channels.set(name, { port1, port2 });
    return { port1, port2 };
  }

  getChannel(name) {
    return this.channels.get(name);
  }
}

// Worker with multiple channels
if (isMainThread) {
  const manager = new ChannelManager();

  // Create channels for different purposes
  const { port1: logPort1, port2: logPort2 } = manager.createChannel('logs');
  const { port1: dataPort1, port2: dataPort2 } = manager.createChannel('data');

  const worker = new Worker(__filename, {
    workerData: {
      logPort: logPort2,
      dataPort: dataPort2
    },
    transferList: [logPort2, dataPort2]
  });

  // Listen on log channel
  logPort1.on('message', (msg) => {
    console.log('[LOG]', msg);
  });

  // Listen on data channel
  dataPort1.on('message', (msg) => {
    console.log('[DATA]', msg);
  });

  // Send data to worker
  dataPort1.postMessage({ task: 'process', value: 100 });
} else {
  const { logPort, dataPort } = workerData;

  // Send logs through log channel
  logPort.postMessage('Worker started');

  // Handle data on data channel
  dataPort.on('message', (msg) => {
    logPort.postMessage(`Processing: ${JSON.stringify(msg)}`);
    const result = msg.value * 2;
    dataPort.postMessage({ result });
  });
}
```

## Thread Pools and Work Distribution

### Worker Thread Pool

```javascript
const { Worker } = require('worker_threads');
const path = require('path');
const os = require('os');

class ThreadPool {
  constructor(scriptPath, options = {}) {
    this.scriptPath = path.resolve(scriptPath);
    this.size = options.size || os.cpus().length;
    this.maxQueueSize = options.maxQueueSize || 1000;

    this.workers = [];
    this.availableWorkers = [];
    this.taskQueue = [];
    this.taskId = 0;
  }

  async initialize() {
    const promises = [];
    for (let i = 0; i < this.size; i++) {
      promises.push(this.createWorker(i));
    }
    await Promise.all(promises);
  }

  createWorker(id) {
    return new Promise((resolve, reject) => {
      const worker = new Worker(this.scriptPath, {
        workerData: { workerId: id }
      });

      const workerInfo = {
        worker,
        id,
        busy: false,
        currentTask: null,
        completedTasks: 0
      };

      worker.on('message', (msg) => {
        this.handleWorkerMessage(workerInfo, msg);
      });

      worker.on('error', (err) => {
        console.error(`Thread ${id} error:`, err);
        this.handleWorkerError(workerInfo, err);
      });

      worker.on('exit', (code) => {
        if (code !== 0) {
          console.error(`Thread ${id} exited with code ${code}`);
          this.replaceWorker(workerInfo);
        }
      });

      worker.once('online', () => {
        this.workers.push(workerInfo);
        this.availableWorkers.push(workerInfo);
        resolve(workerInfo);
      });
    });
  }

  handleWorkerMessage(workerInfo, msg) {
    if (workerInfo.currentTask) {
      const task = workerInfo.currentTask;
      workerInfo.currentTask = null;
      workerInfo.busy = false;
      workerInfo.completedTasks++;

      if (msg.error) {
        task.reject(new Error(msg.error));
      } else {
        task.resolve(msg.result);
      }

      this.availableWorkers.push(workerInfo);
      this.processQueue();
    }
  }

  handleWorkerError(workerInfo, error) {
    if (workerInfo.currentTask) {
      workerInfo.currentTask.reject(error);
      workerInfo.currentTask = null;
    }
    workerInfo.busy = false;
  }

  async replaceWorker(oldWorker) {
    const index = this.workers.indexOf(oldWorker);
    if (index !== -1) {
      this.workers.splice(index, 1);
    }

    const availIndex = this.availableWorkers.indexOf(oldWorker);
    if (availIndex !== -1) {
      this.availableWorkers.splice(availIndex, 1);
    }

    await this.createWorker(oldWorker.id);
    this.processQueue();
  }

  execute(taskType, data) {
    return new Promise((resolve, reject) => {
      if (this.taskQueue.length >= this.maxQueueSize) {
        reject(new Error('Task queue full'));
        return;
      }

      const task = {
        id: ++this.taskId,
        type: taskType,
        data,
        resolve,
        reject,
        queuedAt: Date.now()
      };

      if (this.availableWorkers.length > 0) {
        this.assignTask(task);
      } else {
        this.taskQueue.push(task);
      }
    });
  }

  assignTask(task) {
    const worker = this.availableWorkers.pop();
    worker.busy = true;
    worker.currentTask = task;

    worker.worker.postMessage({
      taskId: task.id,
      type: task.type,
      data: task.data
    });
  }

  processQueue() {
    while (this.taskQueue.length > 0 && this.availableWorkers.length > 0) {
      const task = this.taskQueue.shift();
      this.assignTask(task);
    }
  }

  // Execute tasks in parallel with results in order
  async map(items, taskType) {
    const promises = items.map((item, index) => {
      return this.execute(taskType, { item, index });
    });
    return Promise.all(promises);
  }

  // Execute with concurrency limit
  async mapLimit(items, taskType, limit) {
    const results = new Array(items.length);
    let index = 0;

    const executeNext = async () => {
      while (index < items.length) {
        const currentIndex = index++;
        const result = await this.execute(taskType, {
          item: items[currentIndex],
          index: currentIndex
        });
        results[currentIndex] = result;
      }
    };

    const workers = Array.from({ length: Math.min(limit, items.length) }, executeNext);
    await Promise.all(workers);

    return results;
  }

  getStats() {
    return {
      totalWorkers: this.workers.length,
      availableWorkers: this.availableWorkers.length,
      busyWorkers: this.workers.length - this.availableWorkers.length,
      queueLength: this.taskQueue.length,
      totalTasksCompleted: this.workers.reduce((sum, w) => sum + w.completedTasks, 0)
    };
  }

  async shutdown() {
    // Reject queued tasks
    for (const task of this.taskQueue) {
      task.reject(new Error('Pool shutting down'));
    }
    this.taskQueue = [];

    // Terminate all workers
    await Promise.all(this.workers.map(w => w.worker.terminate()));
    this.workers = [];
    this.availableWorkers = [];
  }
}

// Thread pool worker template
/*
const { parentPort, workerData } = require('worker_threads');

parentPort.on('message', async (msg) => {
  try {
    const result = await processTask(msg.type, msg.data);
    parentPort.postMessage({ taskId: msg.taskId, result });
  } catch (err) {
    parentPort.postMessage({ taskId: msg.taskId, error: err.message });
  }
});

async function processTask(type, data) {
  switch (type) {
    case 'fibonacci':
      return fibonacci(data.n);
    case 'prime':
      return isPrime(data.n);
    default:
      throw new Error(`Unknown task: ${type}`);
  }
}

function fibonacci(n) {
  if (n <= 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}

function isPrime(n) {
  if (n < 2) return false;
  for (let i = 2; i <= Math.sqrt(n); i++) {
    if (n % i === 0) return false;
  }
  return true;
}
*/

// Usage
async function threadPoolExample() {
  const pool = new ThreadPool('./compute-worker.js', { size: 4 });
  await pool.initialize();

  // Execute individual tasks
  const fib30 = await pool.execute('fibonacci', { n: 30 });
  console.log('Fibonacci(30):', fib30);

  // Map over array
  const numbers = [100003, 100019, 100043, 100049, 100057];
  const primeResults = await pool.map(numbers, 'prime');
  console.log('Prime checks:', primeResults);

  console.log('Stats:', pool.getStats());

  await pool.shutdown();
}
```

## Real-World Applications

### Image Processing Pipeline

```javascript
const { Worker, parentPort, workerData } = require('worker_threads');
const sharp = require('sharp');
const path = require('path');

// Image processing thread pool
class ImageProcessor {
  constructor(options = {}) {
    this.workers = [];
    this.size = options.workers || require('os').cpus().length;
    this.available = [];
    this.queue = [];
  }

  async initialize() {
    for (let i = 0; i < this.size; i++) {
      const worker = new Worker(path.join(__dirname, 'image-worker.js'));

      const workerInfo = {
        worker,
        busy: false,
        currentTask: null
      };

      worker.on('message', (msg) => {
        if (workerInfo.currentTask) {
          const task = workerInfo.currentTask;
          workerInfo.currentTask = null;
          workerInfo.busy = false;

          if (msg.error) {
            task.reject(new Error(msg.error));
          } else {
            task.resolve(msg.result);
          }

          this.available.push(workerInfo);
          this.processQueue();
        }
      });

      this.workers.push(workerInfo);
      this.available.push(workerInfo);
    }
  }

  processQueue() {
    while (this.queue.length > 0 && this.available.length > 0) {
      const task = this.queue.shift();
      const worker = this.available.pop();
      worker.busy = true;
      worker.currentTask = task;
      worker.worker.postMessage(task.data);
    }
  }

  process(operation, options) {
    return new Promise((resolve, reject) => {
      const task = {
        data: { operation, options },
        resolve,
        reject
      };

      if (this.available.length > 0) {
        const worker = this.available.pop();
        worker.busy = true;
        worker.currentTask = task;
        worker.worker.postMessage(task.data);
      } else {
        this.queue.push(task);
      }
    });
  }

  async resize(inputPath, outputPath, width, height) {
    return this.process('resize', { inputPath, outputPath, width, height });
  }

  async thumbnail(inputPath, outputPath, size = 200) {
    return this.process('thumbnail', { inputPath, outputPath, size });
  }

  async convert(inputPath, outputPath, format) {
    return this.process('convert', { inputPath, outputPath, format });
  }

  async batch(operations) {
    return Promise.all(operations.map(op => this.process(op.operation, op.options)));
  }

  async shutdown() {
    await Promise.all(this.workers.map(w => w.worker.terminate()));
  }
}

// image-worker.js
/*
const { parentPort } = require('worker_threads');
const sharp = require('sharp');

parentPort.on('message', async (msg) => {
  try {
    const result = await processImage(msg.operation, msg.options);
    parentPort.postMessage({ result });
  } catch (err) {
    parentPort.postMessage({ error: err.message });
  }
});

async function processImage(operation, options) {
  const { inputPath, outputPath } = options;

  switch (operation) {
    case 'resize':
      await sharp(inputPath)
        .resize(options.width, options.height)
        .toFile(outputPath);
      return { success: true, output: outputPath };

    case 'thumbnail':
      await sharp(inputPath)
        .resize(options.size, options.size, { fit: 'cover' })
        .toFile(outputPath);
      return { success: true, output: outputPath };

    case 'convert':
      await sharp(inputPath)
        .toFormat(options.format)
        .toFile(outputPath);
      return { success: true, output: outputPath };

    default:
      throw new Error(`Unknown operation: ${operation}`);
  }
}
*/
```

### Parallel Data Processing

```javascript
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const fs = require('fs').promises;
const path = require('path');

class ParallelDataProcessor {
  constructor(workerScript, workerCount = require('os').cpus().length) {
    this.workerScript = workerScript;
    this.workerCount = workerCount;
    this.workers = [];
  }

  async processFile(filePath, chunkSize = 1024 * 1024) {
    const stats = await fs.stat(filePath);
    const fileSize = stats.size;
    const chunks = [];

    // Divide file into chunks
    for (let start = 0; start < fileSize; start += chunkSize) {
      const end = Math.min(start + chunkSize, fileSize);
      chunks.push({ start, end, filePath });
    }

    // Distribute chunks to workers
    const results = await this.processChunks(chunks);

    // Combine results
    return this.combineResults(results);
  }

  async processChunks(chunks) {
    const results = new Array(chunks.length);
    let nextChunk = 0;

    const workerPromises = [];

    for (let i = 0; i < Math.min(this.workerCount, chunks.length); i++) {
      const worker = new Worker(this.workerScript);

      const promise = new Promise((resolve, reject) => {
        const processNext = () => {
          if (nextChunk >= chunks.length) {
            worker.terminate();
            resolve();
            return;
          }

          const chunkIndex = nextChunk++;
          worker.postMessage({ chunkIndex, ...chunks[chunkIndex] });
        };

        worker.on('message', (msg) => {
          results[msg.chunkIndex] = msg.result;
          processNext();
        });

        worker.on('error', reject);
        processNext();
      });

      workerPromises.push(promise);
    }

    await Promise.all(workerPromises);
    return results;
  }

  combineResults(results) {
    // Override in subclass
    return results;
  }
}

// Word count example
class ParallelWordCounter extends ParallelDataProcessor {
  constructor() {
    super(path.join(__dirname, 'wordcount-worker.js'));
  }

  combineResults(results) {
    const combined = {};
    for (const result of results) {
      for (const [word, count] of Object.entries(result)) {
        combined[word] = (combined[word] || 0) + count;
      }
    }
    return combined;
  }
}

// wordcount-worker.js
/*
const { parentPort } = require('worker_threads');
const fs = require('fs');

parentPort.on('message', (msg) => {
  const { chunkIndex, filePath, start, end } = msg;

  const stream = fs.createReadStream(filePath, { start, end: end - 1 });
  let data = '';

  stream.on('data', (chunk) => {
    data += chunk;
  });

  stream.on('end', () => {
    const words = data.toLowerCase().match(/\b\w+\b/g) || [];
    const wordCount = {};

    for (const word of words) {
      wordCount[word] = (wordCount[word] || 0) + 1;
    }

    parentPort.postMessage({ chunkIndex, result: wordCount });
  });
});
*/

// Usage
async function parallelProcessingExample() {
  const counter = new ParallelWordCounter();
  const wordCounts = await counter.processFile('./large-text.txt');

  const topWords = Object.entries(wordCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  console.log('Top 10 words:', topWords);
}
```

## Summary

Key concepts covered:
- Child processes for external command execution
- spawn(), exec(), execFile(), fork() differences
- Inter-process communication (IPC) patterns
- Worker threads for CPU-intensive JavaScript operations
- SharedArrayBuffer for shared memory between threads
- Message channels for dedicated communication
- Thread pools for work distribution
- Process and thread lifecycle management

When to use each:
- Child processes: External commands, separate memory, isolation needed
- Worker threads: CPU-intensive JavaScript, shared memory needed, faster communication

Best practices:
1. Use thread pools for CPU-bound tasks
2. Prefer worker threads over child processes for JavaScript computation
3. Use SharedArrayBuffer cautiously with proper atomic operations
4. Handle worker errors and exits gracefully
5. Implement proper cleanup on process/thread termination
6. Monitor queue sizes to prevent memory issues
7. Use message channels for organized communication

## Questions to Consider

1. When would you choose child processes over worker threads?
2. How do you handle graceful shutdown with active tasks?
3. What are the tradeoffs of SharedArrayBuffer vs message passing?
4. How would you implement work stealing between threads?
5. What strategies prevent thread pool starvation?
