---
title: "Part 9: File System Operations Deep Dive"
description: "Complete guide to Node.js fs module covering reading, writing, watching files, permissions, and advanced file handling patterns"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "fs", "file-system", "file-handling", "streams"]
difficulty: "Intermediate"
readtime: "26"
---

# Part 9: File System Operations Deep Dive

The fs module is one of Node.js's most powerful core modules. This guide covers everything from basic operations to advanced patterns for building robust file-handling applications.

## Table of Contents
1. File System APIs Overview
2. Reading Files and Directories
3. Writing and Creating Files
4. File Metadata and Permissions
5. Watching File Changes
6. Working with File Descriptors
7. Advanced Patterns
8. Performance Optimization

## File System APIs Overview

### Three API Styles

```javascript
const fs = require('fs');
const fsPromises = require('fs').promises;
// or: const fsPromises = require('fs/promises');

// 1. Callback API (original)
fs.readFile('/path/to/file', 'utf8', (err, data) => {
  if (err) {
    console.error('Error:', err);
    return;
  }
  console.log('Data:', data);
});

// 2. Promise API (modern)
async function readWithPromises() {
  try {
    const data = await fsPromises.readFile('/path/to/file', 'utf8');
    console.log('Data:', data);
  } catch (err) {
    console.error('Error:', err);
  }
}

// 3. Synchronous API (blocking)
try {
  const data = fs.readFileSync('/path/to/file', 'utf8');
  console.log('Data:', data);
} catch (err) {
  console.error('Error:', err);
}
```

### File Paths and the Path Module

```javascript
const path = require('path');
const fs = require('fs').promises;

// Always use path.join for cross-platform compatibility
const filePath = path.join(__dirname, 'data', 'config.json');

// Path operations
console.log('Directory:', path.dirname(filePath));
console.log('Filename:', path.basename(filePath));
console.log('Extension:', path.extname(filePath));
console.log('Without ext:', path.basename(filePath, '.json'));

// Parse path into components
const parsed = path.parse(filePath);
console.log('Parsed:', parsed);
// { root: '/', dir: '/path/to/data', base: 'config.json', ext: '.json', name: 'config' }

// Format components back to path
const formatted = path.format({
  dir: '/home/user',
  name: 'file',
  ext: '.txt'
});
console.log('Formatted:', formatted); // /home/user/file.txt

// Resolve relative paths
const absolute = path.resolve('..', 'other', 'file.js');
console.log('Absolute:', absolute);

// Normalize paths (removes extra slashes, resolves . and ..)
const normalized = path.normalize('/foo/bar//baz/./qux/../file.txt');
console.log('Normalized:', normalized); // /foo/bar/baz/file.txt

// Check if path is absolute
console.log('Is absolute:', path.isAbsolute('/foo/bar')); // true
console.log('Is absolute:', path.isAbsolute('./foo')); // false

// Get relative path between two paths
const relative = path.relative('/foo/bar', '/foo/baz/qux');
console.log('Relative:', relative); // ../baz/qux
```

## Reading Files and Directories

### Reading Files

```javascript
const fs = require('fs').promises;
const { createReadStream } = require('fs');

class FileReader {
  // Read entire file into memory
  static async readAll(filePath, encoding = 'utf8') {
    return fs.readFile(filePath, encoding);
  }

  // Read file as Buffer
  static async readBuffer(filePath) {
    return fs.readFile(filePath);
  }

  // Read JSON file
  static async readJSON(filePath) {
    const content = await fs.readFile(filePath, 'utf8');
    return JSON.parse(content);
  }

  // Read specific bytes
  static async readBytes(filePath, start, length) {
    const handle = await fs.open(filePath, 'r');
    try {
      const buffer = Buffer.alloc(length);
      const { bytesRead } = await handle.read(buffer, 0, length, start);
      return buffer.slice(0, bytesRead);
    } finally {
      await handle.close();
    }
  }

  // Read file line by line (memory efficient)
  static async* readLines(filePath) {
    const readline = require('readline');
    const fileStream = createReadStream(filePath);

    const rl = readline.createInterface({
      input: fileStream,
      crlfDelay: Infinity
    });

    for await (const line of rl) {
      yield line;
    }
  }

  // Read large file in chunks
  static async* readChunks(filePath, chunkSize = 64 * 1024) {
    const handle = await fs.open(filePath, 'r');

    try {
      const buffer = Buffer.alloc(chunkSize);
      let position = 0;

      while (true) {
        const { bytesRead } = await handle.read(buffer, 0, chunkSize, position);
        if (bytesRead === 0) break;

        yield buffer.slice(0, bytesRead);
        position += bytesRead;
      }
    } finally {
      await handle.close();
    }
  }
}

// Usage examples
async function readingExamples() {
  // Read entire file
  const content = await FileReader.readAll('./example.txt');
  console.log('Content:', content);

  // Read JSON
  const config = await FileReader.readJSON('./config.json');
  console.log('Config:', config);

  // Read lines
  console.log('Lines:');
  for await (const line of FileReader.readLines('./example.txt')) {
    console.log('  ', line);
  }

  // Read chunks for large files
  console.log('Chunks:');
  for await (const chunk of FileReader.readChunks('./largefile.bin', 1024)) {
    console.log('  Chunk size:', chunk.length);
  }
}
```

### Reading Directories

```javascript
const fs = require('fs').promises;
const path = require('path');

class DirectoryReader {
  // List directory contents
  static async list(dirPath) {
    return fs.readdir(dirPath);
  }

  // List with file types
  static async listWithTypes(dirPath) {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });

    return entries.map(entry => ({
      name: entry.name,
      isFile: entry.isFile(),
      isDirectory: entry.isDirectory(),
      isSymbolicLink: entry.isSymbolicLink()
    }));
  }

  // Recursive directory listing
  static async* walk(dirPath) {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);

      if (entry.isDirectory()) {
        yield { path: fullPath, type: 'directory' };
        yield* DirectoryReader.walk(fullPath);
      } else {
        yield { path: fullPath, type: 'file' };
      }
    }
  }

  // Find files matching pattern
  static async findFiles(dirPath, pattern) {
    const regex = typeof pattern === 'string'
      ? new RegExp(pattern)
      : pattern;

    const matches = [];

    for await (const entry of DirectoryReader.walk(dirPath)) {
      if (entry.type === 'file' && regex.test(entry.path)) {
        matches.push(entry.path);
      }
    }

    return matches;
  }

  // Get directory tree structure
  static async getTree(dirPath, depth = Infinity) {
    async function buildTree(currentPath, currentDepth) {
      if (currentDepth > depth) return null;

      const stats = await fs.stat(currentPath);
      const name = path.basename(currentPath);

      if (!stats.isDirectory()) {
        return {
          name,
          type: 'file',
          size: stats.size
        };
      }

      const entries = await fs.readdir(currentPath, { withFileTypes: true });
      const children = await Promise.all(
        entries.map(entry =>
          buildTree(path.join(currentPath, entry.name), currentDepth + 1)
        )
      );

      return {
        name,
        type: 'directory',
        children: children.filter(Boolean)
      };
    }

    return buildTree(dirPath, 0);
  }
}

// Usage
async function directoryExamples() {
  // Simple listing
  const files = await DirectoryReader.list('./src');
  console.log('Files:', files);

  // With types
  const entries = await DirectoryReader.listWithTypes('./src');
  console.log('Entries:', entries);

  // Walk recursively
  console.log('\nRecursive walk:');
  for await (const entry of DirectoryReader.walk('./src')) {
    console.log(`  [${entry.type}] ${entry.path}`);
  }

  // Find JavaScript files
  const jsFiles = await DirectoryReader.findFiles('./src', /\.js$/);
  console.log('\nJavaScript files:', jsFiles);

  // Get tree structure
  const tree = await DirectoryReader.getTree('./src', 2);
  console.log('\nDirectory tree:', JSON.stringify(tree, null, 2));
}
```

## Writing and Creating Files

### Writing Files

```javascript
const fs = require('fs').promises;
const { createWriteStream } = require('fs');
const path = require('path');

class FileWriter {
  // Write string or buffer to file
  static async write(filePath, data, options = {}) {
    const { encoding = 'utf8', mode = 0o666, flag = 'w' } = options;
    await fs.writeFile(filePath, data, { encoding, mode, flag });
  }

  // Write JSON to file
  static async writeJSON(filePath, data, pretty = true) {
    const content = pretty
      ? JSON.stringify(data, null, 2)
      : JSON.stringify(data);
    await fs.writeFile(filePath, content, 'utf8');
  }

  // Append to file
  static async append(filePath, data) {
    await fs.appendFile(filePath, data, 'utf8');
  }

  // Write with automatic directory creation
  static async writeWithDirs(filePath, data) {
    const dir = path.dirname(filePath);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(filePath, data);
  }

  // Atomic write (write to temp, then rename)
  static async writeAtomic(filePath, data) {
    const tempPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;

    try {
      await fs.writeFile(tempPath, data);
      await fs.rename(tempPath, filePath);
    } catch (err) {
      // Clean up temp file on error
      try {
        await fs.unlink(tempPath);
      } catch {}
      throw err;
    }
  }

  // Write large data using streams
  static writeStream(filePath, options = {}) {
    return createWriteStream(filePath, options);
  }

  // Write lines to file
  static async writeLines(filePath, lines) {
    const stream = createWriteStream(filePath);

    return new Promise((resolve, reject) => {
      stream.on('error', reject);
      stream.on('finish', resolve);

      for (const line of lines) {
        stream.write(line + '\n');
      }

      stream.end();
    });
  }
}

// Usage examples
async function writingExamples() {
  // Write text file
  await FileWriter.write('./output.txt', 'Hello, World!');

  // Write JSON
  await FileWriter.writeJSON('./config.json', {
    name: 'myapp',
    version: '1.0.0',
    settings: { debug: true }
  });

  // Append to log
  await FileWriter.append('./app.log', `[${new Date().toISOString()}] Started\n`);

  // Write with directory creation
  await FileWriter.writeWithDirs('./data/nested/deep/file.txt', 'Content');

  // Atomic write for critical files
  await FileWriter.writeAtomic('./important.json', JSON.stringify({ critical: true }));

  // Write many lines efficiently
  const lines = Array.from({ length: 10000 }, (_, i) => `Line ${i + 1}`);
  await FileWriter.writeLines('./lines.txt', lines);
}
```

### Creating Directories and Managing Structure

```javascript
const fs = require('fs').promises;
const path = require('path');

class DirectoryManager {
  // Create directory
  static async create(dirPath) {
    await fs.mkdir(dirPath, { recursive: true });
  }

  // Create temp directory
  static async createTemp(prefix = 'tmp-') {
    const os = require('os');
    return fs.mkdtemp(path.join(os.tmpdir(), prefix));
  }

  // Copy directory recursively
  static async copy(src, dest) {
    await fs.mkdir(dest, { recursive: true });

    const entries = await fs.readdir(src, { withFileTypes: true });

    await Promise.all(entries.map(async (entry) => {
      const srcPath = path.join(src, entry.name);
      const destPath = path.join(dest, entry.name);

      if (entry.isDirectory()) {
        await DirectoryManager.copy(srcPath, destPath);
      } else {
        await fs.copyFile(srcPath, destPath);
      }
    }));
  }

  // Move/rename directory
  static async move(src, dest) {
    try {
      // Try rename first (fast, same filesystem)
      await fs.rename(src, dest);
    } catch (err) {
      if (err.code === 'EXDEV') {
        // Cross-device: copy then delete
        await DirectoryManager.copy(src, dest);
        await DirectoryManager.remove(src);
      } else {
        throw err;
      }
    }
  }

  // Remove directory recursively
  static async remove(dirPath) {
    await fs.rm(dirPath, { recursive: true, force: true });
  }

  // Empty directory (keep directory, remove contents)
  static async empty(dirPath) {
    const entries = await fs.readdir(dirPath);

    await Promise.all(entries.map(async (entry) => {
      const fullPath = path.join(dirPath, entry);
      const stats = await fs.stat(fullPath);

      if (stats.isDirectory()) {
        await DirectoryManager.remove(fullPath);
      } else {
        await fs.unlink(fullPath);
      }
    }));
  }

  // Ensure directory exists, create if not
  static async ensure(dirPath) {
    try {
      await fs.access(dirPath);
    } catch {
      await fs.mkdir(dirPath, { recursive: true });
    }
  }

  // Get directory size
  static async getSize(dirPath) {
    let totalSize = 0;

    async function calculateSize(currentPath) {
      const entries = await fs.readdir(currentPath, { withFileTypes: true });

      await Promise.all(entries.map(async (entry) => {
        const fullPath = path.join(currentPath, entry.name);

        if (entry.isDirectory()) {
          await calculateSize(fullPath);
        } else {
          const stats = await fs.stat(fullPath);
          totalSize += stats.size;
        }
      }));
    }

    await calculateSize(dirPath);
    return totalSize;
  }
}

// Project scaffolding example
async function scaffoldProject(projectName) {
  const base = path.join(process.cwd(), projectName);

  const structure = {
    'src': {
      'index.js': 'console.log("Hello!");',
      'utils': {
        'helpers.js': 'module.exports = {};'
      }
    },
    'tests': {
      'index.test.js': 'test("example", () => {});'
    },
    'config': {},
    '.gitignore': 'node_modules\n.env\n',
    'package.json': JSON.stringify({
      name: projectName,
      version: '1.0.0',
      main: 'src/index.js'
    }, null, 2)
  };

  async function createStructure(basePath, struct) {
    for (const [name, content] of Object.entries(struct)) {
      const fullPath = path.join(basePath, name);

      if (typeof content === 'string') {
        await fs.writeFile(fullPath, content);
      } else {
        await fs.mkdir(fullPath, { recursive: true });
        await createStructure(fullPath, content);
      }
    }
  }

  await createStructure(base, structure);
  console.log(`Project ${projectName} created at ${base}`);
}
```

## File Metadata and Permissions

### Reading File Statistics

```javascript
const fs = require('fs').promises;
const path = require('path');

class FileStats {
  static async getStats(filePath) {
    const stats = await fs.stat(filePath);

    return {
      path: filePath,
      size: stats.size,
      sizeFormatted: FileStats.formatSize(stats.size),
      isFile: stats.isFile(),
      isDirectory: stats.isDirectory(),
      isSymbolicLink: stats.isSymbolicLink(),
      created: stats.birthtime,
      modified: stats.mtime,
      accessed: stats.atime,
      changed: stats.ctime,
      mode: stats.mode,
      permissions: FileStats.formatPermissions(stats.mode),
      uid: stats.uid,
      gid: stats.gid,
      blocks: stats.blocks,
      blockSize: stats.blksize
    };
  }

  static formatSize(bytes) {
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let size = bytes;
    let unitIndex = 0;

    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }

    return `${size.toFixed(2)} ${units[unitIndex]}`;
  }

  static formatPermissions(mode) {
    const types = {
      0o40000: 'd', // directory
      0o120000: 'l', // symbolic link
      0o100000: '-'  // regular file
    };

    const type = types[mode & 0o170000] || '?';

    const perms = [
      mode & 0o400 ? 'r' : '-',
      mode & 0o200 ? 'w' : '-',
      mode & 0o100 ? 'x' : '-',
      mode & 0o40 ? 'r' : '-',
      mode & 0o20 ? 'w' : '-',
      mode & 0o10 ? 'x' : '-',
      mode & 0o4 ? 'r' : '-',
      mode & 0o2 ? 'w' : '-',
      mode & 0o1 ? 'x' : '-'
    ];

    return type + perms.join('');
  }

  // Compare files
  static async areEqual(file1, file2) {
    const [stat1, stat2] = await Promise.all([
      fs.stat(file1),
      fs.stat(file2)
    ]);

    // Quick size check
    if (stat1.size !== stat2.size) return false;

    // Compare contents
    const [content1, content2] = await Promise.all([
      fs.readFile(file1),
      fs.readFile(file2)
    ]);

    return content1.equals(content2);
  }

  // Check if file exists
  static async exists(filePath) {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  // Check file age
  static async getAge(filePath) {
    const stats = await fs.stat(filePath);
    return Date.now() - stats.mtime.getTime();
  }
}

// Usage
async function statsExamples() {
  const stats = await FileStats.getStats('./example.txt');
  console.log('File stats:', stats);

  const exists = await FileStats.exists('./maybe.txt');
  console.log('Exists:', exists);

  const age = await FileStats.getAge('./example.txt');
  console.log('Age (ms):', age);
}
```

### Managing Permissions

```javascript
const fs = require('fs').promises;

class PermissionManager {
  // Change file mode
  static async chmod(filePath, mode) {
    await fs.chmod(filePath, mode);
  }

  // Make file executable
  static async makeExecutable(filePath) {
    const stats = await fs.stat(filePath);
    // Add execute permission for owner
    await fs.chmod(filePath, stats.mode | 0o100);
  }

  // Make file read-only
  static async makeReadOnly(filePath) {
    await fs.chmod(filePath, 0o444);
  }

  // Restore read-write
  static async makeWritable(filePath) {
    await fs.chmod(filePath, 0o644);
  }

  // Change ownership (requires appropriate permissions)
  static async chown(filePath, uid, gid) {
    await fs.chown(filePath, uid, gid);
  }

  // Update timestamps
  static async touch(filePath, time = new Date()) {
    try {
      await fs.utimes(filePath, time, time);
    } catch (err) {
      if (err.code === 'ENOENT') {
        // Create file if doesn't exist
        await fs.writeFile(filePath, '');
      } else {
        throw err;
      }
    }
  }

  // Check access permissions
  static async checkAccess(filePath) {
    const checks = {
      exists: false,
      readable: false,
      writable: false,
      executable: false
    };

    try {
      await fs.access(filePath, fs.constants.F_OK);
      checks.exists = true;
    } catch {}

    try {
      await fs.access(filePath, fs.constants.R_OK);
      checks.readable = true;
    } catch {}

    try {
      await fs.access(filePath, fs.constants.W_OK);
      checks.writable = true;
    } catch {}

    try {
      await fs.access(filePath, fs.constants.X_OK);
      checks.executable = true;
    } catch {}

    return checks;
  }
}
```

## Watching File Changes

### Basic File Watching

```javascript
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');

class FileWatcher extends EventEmitter {
  constructor(options = {}) {
    super();
    this.watchers = new Map();
    this.debounceDelay = options.debounceDelay || 100;
    this.debounceTimers = new Map();
  }

  // Watch a single file
  watchFile(filePath) {
    const absolutePath = path.resolve(filePath);

    if (this.watchers.has(absolutePath)) {
      return; // Already watching
    }

    const watcher = fs.watch(absolutePath, (eventType, filename) => {
      this.handleChange(absolutePath, eventType, filename);
    });

    watcher.on('error', (err) => {
      this.emit('error', { path: absolutePath, error: err });
    });

    this.watchers.set(absolutePath, watcher);
    this.emit('watching', { path: absolutePath });

    return watcher;
  }

  // Watch a directory
  watchDirectory(dirPath, options = {}) {
    const { recursive = false, filter = null } = options;
    const absolutePath = path.resolve(dirPath);

    const watcher = fs.watch(
      absolutePath,
      { recursive },
      (eventType, filename) => {
        if (!filename) return;

        const fullPath = path.join(absolutePath, filename);

        // Apply filter if provided
        if (filter && !filter(fullPath)) {
          return;
        }

        this.handleChange(fullPath, eventType, filename);
      }
    );

    watcher.on('error', (err) => {
      this.emit('error', { path: absolutePath, error: err });
    });

    this.watchers.set(absolutePath, watcher);
    this.emit('watching', { path: absolutePath, recursive });

    return watcher;
  }

  handleChange(filePath, eventType, filename) {
    // Debounce rapid changes
    const key = filePath;

    if (this.debounceTimers.has(key)) {
      clearTimeout(this.debounceTimers.get(key));
    }

    const timer = setTimeout(() => {
      this.debounceTimers.delete(key);
      this.emitChange(filePath, eventType, filename);
    }, this.debounceDelay);

    this.debounceTimers.set(key, timer);
  }

  async emitChange(filePath, eventType, filename) {
    try {
      const stats = await fs.promises.stat(filePath);
      this.emit('change', {
        path: filePath,
        filename,
        eventType,
        isFile: stats.isFile(),
        isDirectory: stats.isDirectory(),
        size: stats.size,
        mtime: stats.mtime
      });
    } catch (err) {
      if (err.code === 'ENOENT') {
        this.emit('delete', { path: filePath, filename });
      } else {
        this.emit('error', { path: filePath, error: err });
      }
    }
  }

  // Stop watching a specific path
  unwatch(filePath) {
    const absolutePath = path.resolve(filePath);
    const watcher = this.watchers.get(absolutePath);

    if (watcher) {
      watcher.close();
      this.watchers.delete(absolutePath);
      this.emit('unwatched', { path: absolutePath });
    }
  }

  // Stop all watchers
  close() {
    for (const [path, watcher] of this.watchers) {
      watcher.close();
    }
    this.watchers.clear();

    for (const timer of this.debounceTimers.values()) {
      clearTimeout(timer);
    }
    this.debounceTimers.clear();

    this.emit('closed');
  }
}

// Usage
const watcher = new FileWatcher({ debounceDelay: 200 });

watcher.on('watching', ({ path }) => {
  console.log('Started watching:', path);
});

watcher.on('change', ({ path, eventType, size }) => {
  console.log(`Change detected: ${path} (${eventType}, ${size} bytes)`);
});

watcher.on('delete', ({ path }) => {
  console.log('File deleted:', path);
});

watcher.on('error', ({ path, error }) => {
  console.error(`Error watching ${path}:`, error.message);
});

// Watch files and directories
watcher.watchDirectory('./src', {
  recursive: true,
  filter: (p) => p.endsWith('.js')
});

// Cleanup on exit
process.on('SIGINT', () => {
  watcher.close();
  process.exit(0);
});
```

### Advanced File Watcher with Checksums

```javascript
const fs = require('fs').promises;
const crypto = require('crypto');
const path = require('path');
const { EventEmitter } = require('events');

class ContentWatcher extends EventEmitter {
  constructor(options = {}) {
    super();
    this.checksums = new Map();
    this.pollInterval = options.pollInterval || 1000;
    this.watchedPaths = new Set();
    this.polling = false;
    this.pollTimer = null;
  }

  async calculateChecksum(filePath) {
    try {
      const content = await fs.readFile(filePath);
      return crypto.createHash('md5').update(content).digest('hex');
    } catch (err) {
      if (err.code === 'ENOENT') {
        return null;
      }
      throw err;
    }
  }

  async add(filePath) {
    const absolutePath = path.resolve(filePath);
    this.watchedPaths.add(absolutePath);

    // Calculate initial checksum
    const checksum = await this.calculateChecksum(absolutePath);
    this.checksums.set(absolutePath, checksum);

    if (!this.polling) {
      this.startPolling();
    }
  }

  remove(filePath) {
    const absolutePath = path.resolve(filePath);
    this.watchedPaths.delete(absolutePath);
    this.checksums.delete(absolutePath);

    if (this.watchedPaths.size === 0) {
      this.stopPolling();
    }
  }

  startPolling() {
    this.polling = true;
    this.poll();
  }

  stopPolling() {
    this.polling = false;
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
  }

  async poll() {
    if (!this.polling) return;

    for (const filePath of this.watchedPaths) {
      const currentChecksum = await this.calculateChecksum(filePath);
      const previousChecksum = this.checksums.get(filePath);

      if (currentChecksum !== previousChecksum) {
        this.checksums.set(filePath, currentChecksum);

        if (previousChecksum === null && currentChecksum !== null) {
          this.emit('created', { path: filePath });
        } else if (currentChecksum === null) {
          this.emit('deleted', { path: filePath });
        } else {
          this.emit('modified', { path: filePath });
        }
      }
    }

    this.pollTimer = setTimeout(() => this.poll(), this.pollInterval);
  }

  close() {
    this.stopPolling();
    this.watchedPaths.clear();
    this.checksums.clear();
  }
}

// Usage
async function watchWithChecksums() {
  const watcher = new ContentWatcher({ pollInterval: 500 });

  watcher.on('modified', ({ path }) => {
    console.log('File modified:', path);
  });

  watcher.on('created', ({ path }) => {
    console.log('File created:', path);
  });

  watcher.on('deleted', ({ path }) => {
    console.log('File deleted:', path);
  });

  await watcher.add('./config.json');
  await watcher.add('./settings.json');

  console.log('Watching for content changes...');
}
```

## Working with File Descriptors

### Low-Level File Operations

```javascript
const fs = require('fs').promises;

class LowLevelFile {
  constructor(handle) {
    this.handle = handle;
  }

  static async open(filePath, flags = 'r', mode = 0o666) {
    const handle = await fs.open(filePath, flags, mode);
    return new LowLevelFile(handle);
  }

  // Read at specific position
  async readAt(position, length) {
    const buffer = Buffer.alloc(length);
    const { bytesRead } = await this.handle.read(buffer, 0, length, position);
    return buffer.slice(0, bytesRead);
  }

  // Write at specific position
  async writeAt(position, data) {
    const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data);
    const { bytesWritten } = await this.handle.write(buffer, 0, buffer.length, position);
    return bytesWritten;
  }

  // Get file stats
  async stat() {
    return this.handle.stat();
  }

  // Truncate file
  async truncate(length) {
    return this.handle.truncate(length);
  }

  // Sync to disk
  async sync() {
    return this.handle.sync();
  }

  // Sync data only (not metadata)
  async datasync() {
    return this.handle.datasync();
  }

  async close() {
    return this.handle.close();
  }
}

// Usage: Random access file
async function randomAccessExample() {
  const file = await LowLevelFile.open('./data.bin', 'r+');

  try {
    // Read header (first 16 bytes)
    const header = await file.readAt(0, 16);
    console.log('Header:', header);

    // Read record at specific position
    const record = await file.readAt(1024, 64);
    console.log('Record:', record);

    // Update record
    await file.writeAt(1024, Buffer.from('Updated data'));
    await file.sync();

  } finally {
    await file.close();
  }
}
```

### Memory-Mapped-Like Operations

```javascript
const fs = require('fs').promises;
const path = require('path');

class StructuredFile {
  constructor(handle, recordSize) {
    this.handle = handle;
    this.recordSize = recordSize;
  }

  static async open(filePath, recordSize) {
    const handle = await fs.open(filePath, 'r+');
    return new StructuredFile(handle, recordSize);
  }

  static async create(filePath, recordSize, recordCount) {
    // Pre-allocate file
    const handle = await fs.open(filePath, 'w+');
    const emptyRecord = Buffer.alloc(recordSize);

    for (let i = 0; i < recordCount; i++) {
      await handle.write(emptyRecord, 0, recordSize, i * recordSize);
    }

    return new StructuredFile(handle, recordSize);
  }

  async getRecord(index) {
    const position = index * this.recordSize;
    const buffer = Buffer.alloc(this.recordSize);
    await this.handle.read(buffer, 0, this.recordSize, position);
    return buffer;
  }

  async setRecord(index, data) {
    const position = index * this.recordSize;
    const buffer = Buffer.alloc(this.recordSize);

    if (Buffer.isBuffer(data)) {
      data.copy(buffer, 0, 0, Math.min(data.length, this.recordSize));
    } else {
      Buffer.from(JSON.stringify(data)).copy(buffer);
    }

    await this.handle.write(buffer, 0, this.recordSize, position);
  }

  async getRecordCount() {
    const stats = await this.handle.stat();
    return Math.floor(stats.size / this.recordSize);
  }

  async* iterate() {
    const count = await this.getRecordCount();
    for (let i = 0; i < count; i++) {
      yield { index: i, data: await this.getRecord(i) };
    }
  }

  async close() {
    await this.handle.close();
  }
}

// Usage
async function structuredFileExample() {
  // Create file with 100 records of 128 bytes each
  const file = await StructuredFile.create('./records.dat', 128, 100);

  // Write some records
  await file.setRecord(0, { id: 1, name: 'Alice', score: 95 });
  await file.setRecord(1, { id: 2, name: 'Bob', score: 87 });

  // Read records
  const record0 = await file.getRecord(0);
  console.log('Record 0:', record0.toString().replace(/\0+$/, ''));

  // Iterate all records
  console.log('All records:');
  for await (const { index, data } of file.iterate()) {
    const content = data.toString().replace(/\0+$/, '');
    if (content) {
      console.log(`  [${index}]: ${content}`);
    }
  }

  await file.close();
}
```

## Advanced Patterns

### File Locking

```javascript
const fs = require('fs').promises;
const path = require('path');

class FileLock {
  constructor(filePath) {
    this.filePath = filePath;
    this.lockPath = `${filePath}.lock`;
    this.handle = null;
  }

  async acquire(timeout = 10000) {
    const startTime = Date.now();
    const checkInterval = 100;

    while (true) {
      try {
        // Try to create lock file exclusively
        this.handle = await fs.open(this.lockPath, 'wx');

        // Write process info
        await this.handle.write(JSON.stringify({
          pid: process.pid,
          acquired: new Date().toISOString()
        }));

        return true;
      } catch (err) {
        if (err.code !== 'EEXIST') {
          throw err;
        }

        // Check timeout
        if (Date.now() - startTime > timeout) {
          throw new Error('Lock acquisition timeout');
        }

        // Check if lock is stale
        if (await this.isStale()) {
          await this.forceRelease();
          continue;
        }

        // Wait and retry
        await new Promise(r => setTimeout(r, checkInterval));
      }
    }
  }

  async isStale(maxAge = 60000) {
    try {
      const stats = await fs.stat(this.lockPath);
      return Date.now() - stats.mtime.getTime() > maxAge;
    } catch {
      return false;
    }
  }

  async forceRelease() {
    try {
      await fs.unlink(this.lockPath);
    } catch {}
  }

  async release() {
    if (this.handle) {
      await this.handle.close();
      this.handle = null;
    }
    await this.forceRelease();
  }

  async withLock(fn) {
    await this.acquire();
    try {
      return await fn();
    } finally {
      await this.release();
    }
  }
}

// Usage
async function lockedOperation() {
  const lock = new FileLock('./shared-data.json');

  await lock.withLock(async () => {
    // Read current data
    const data = JSON.parse(await fs.readFile('./shared-data.json', 'utf8'));

    // Modify
    data.counter = (data.counter || 0) + 1;
    data.lastModified = new Date().toISOString();

    // Write back
    await fs.writeFile('./shared-data.json', JSON.stringify(data, null, 2));

    console.log('Updated counter to:', data.counter);
  });
}
```

### Transaction-Like File Operations

```javascript
const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');

class FileTransaction {
  constructor(workDir) {
    this.workDir = workDir;
    this.operations = [];
    this.backups = new Map();
    this.tempFiles = new Set();
  }

  static async create(workDir = '.') {
    const txId = crypto.randomBytes(8).toString('hex');
    const txDir = path.join(workDir, `.tx-${txId}`);
    await fs.mkdir(txDir, { recursive: true });

    const tx = new FileTransaction(txDir);
    tx.txDir = txDir;
    return tx;
  }

  // Queue a write operation
  async write(filePath, content) {
    const absolutePath = path.resolve(filePath);

    // Backup existing file
    if (!this.backups.has(absolutePath)) {
      try {
        const existing = await fs.readFile(absolutePath);
        const backupPath = path.join(this.txDir, path.basename(absolutePath) + '.bak');
        await fs.writeFile(backupPath, existing);
        this.backups.set(absolutePath, backupPath);
      } catch (err) {
        if (err.code !== 'ENOENT') throw err;
        this.backups.set(absolutePath, null); // New file
      }
    }

    this.operations.push({
      type: 'write',
      path: absolutePath,
      content
    });
  }

  // Queue a delete operation
  async delete(filePath) {
    const absolutePath = path.resolve(filePath);

    // Backup existing file
    if (!this.backups.has(absolutePath)) {
      try {
        const existing = await fs.readFile(absolutePath);
        const backupPath = path.join(this.txDir, path.basename(absolutePath) + '.bak');
        await fs.writeFile(backupPath, existing);
        this.backups.set(absolutePath, backupPath);
      } catch (err) {
        if (err.code !== 'ENOENT') throw err;
      }
    }

    this.operations.push({
      type: 'delete',
      path: absolutePath
    });
  }

  // Execute all operations
  async commit() {
    try {
      for (const op of this.operations) {
        if (op.type === 'write') {
          await fs.mkdir(path.dirname(op.path), { recursive: true });
          await fs.writeFile(op.path, op.content);
        } else if (op.type === 'delete') {
          await fs.unlink(op.path);
        }
      }

      // Success - clean up
      await this.cleanup();

    } catch (err) {
      // Rollback on error
      await this.rollback();
      throw err;
    }
  }

  // Rollback all changes
  async rollback() {
    for (const [originalPath, backupPath] of this.backups) {
      try {
        if (backupPath) {
          // Restore from backup
          const backup = await fs.readFile(backupPath);
          await fs.writeFile(originalPath, backup);
        } else {
          // Remove newly created file
          await fs.unlink(originalPath);
        }
      } catch {}
    }

    await this.cleanup();
  }

  async cleanup() {
    try {
      await fs.rm(this.txDir, { recursive: true, force: true });
    } catch {}
  }
}

// Usage
async function transactionalUpdate() {
  const tx = await FileTransaction.create();

  try {
    await tx.write('./config/app.json', JSON.stringify({ version: '2.0' }));
    await tx.write('./config/db.json', JSON.stringify({ host: 'localhost' }));
    await tx.delete('./config/old-settings.json');

    await tx.commit();
    console.log('Transaction committed');

  } catch (err) {
    console.error('Transaction failed, rolled back:', err.message);
  }
}
```

### Copy-on-Write Directory

```javascript
const fs = require('fs').promises;
const path = require('path');

class COWDirectory {
  constructor(sourceDir, workDir) {
    this.sourceDir = path.resolve(sourceDir);
    this.workDir = path.resolve(workDir);
    this.modified = new Set();
    this.deleted = new Set();
  }

  async initialize() {
    await fs.mkdir(this.workDir, { recursive: true });
  }

  async read(relativePath) {
    const workPath = path.join(this.workDir, relativePath);
    const sourcePath = path.join(this.sourceDir, relativePath);

    if (this.deleted.has(relativePath)) {
      throw new Error(`ENOENT: ${relativePath}`);
    }

    try {
      return await fs.readFile(workPath);
    } catch (err) {
      if (err.code === 'ENOENT') {
        return fs.readFile(sourcePath);
      }
      throw err;
    }
  }

  async write(relativePath, content) {
    const workPath = path.join(this.workDir, relativePath);

    await fs.mkdir(path.dirname(workPath), { recursive: true });
    await fs.writeFile(workPath, content);

    this.modified.add(relativePath);
    this.deleted.delete(relativePath);
  }

  async delete(relativePath) {
    const workPath = path.join(this.workDir, relativePath);

    try {
      await fs.unlink(workPath);
    } catch {}

    this.deleted.add(relativePath);
    this.modified.delete(relativePath);
  }

  async commit() {
    // Apply deletions to source
    for (const relativePath of this.deleted) {
      const sourcePath = path.join(this.sourceDir, relativePath);
      try {
        await fs.unlink(sourcePath);
      } catch {}
    }

    // Copy modifications to source
    for (const relativePath of this.modified) {
      const workPath = path.join(this.workDir, relativePath);
      const sourcePath = path.join(this.sourceDir, relativePath);

      const content = await fs.readFile(workPath);
      await fs.mkdir(path.dirname(sourcePath), { recursive: true });
      await fs.writeFile(sourcePath, content);
    }

    // Clear work directory
    await this.discard();
  }

  async discard() {
    await fs.rm(this.workDir, { recursive: true, force: true });
    this.modified.clear();
    this.deleted.clear();
  }

  getChanges() {
    return {
      modified: Array.from(this.modified),
      deleted: Array.from(this.deleted)
    };
  }
}
```

## Performance Optimization

### Efficient Large File Processing

```javascript
const fs = require('fs');
const { Transform, pipeline } = require('stream');
const { promisify } = require('util');

const pipelineAsync = promisify(pipeline);

class LargeFileProcessor {
  // Process file in streaming fashion
  static async processLines(inputPath, outputPath, transformFn) {
    const readline = require('readline');
    const input = fs.createReadStream(inputPath);
    const output = fs.createWriteStream(outputPath);

    const rl = readline.createInterface({ input });

    for await (const line of rl) {
      const transformed = await transformFn(line);
      if (transformed !== null) {
        output.write(transformed + '\n');
      }
    }

    output.end();

    return new Promise((resolve) => {
      output.on('finish', resolve);
    });
  }

  // Parallel chunk processing
  static async processChunksParallel(filePath, chunkSize, processFn, concurrency = 4) {
    const stats = await fs.promises.stat(filePath);
    const fileSize = stats.size;
    const chunks = Math.ceil(fileSize / chunkSize);

    const results = [];
    let activeWorkers = 0;
    let nextChunk = 0;

    return new Promise((resolve, reject) => {
      const processNext = async () => {
        if (nextChunk >= chunks) {
          if (activeWorkers === 0) {
            resolve(results);
          }
          return;
        }

        const chunkIndex = nextChunk++;
        activeWorkers++;

        const start = chunkIndex * chunkSize;
        const end = Math.min(start + chunkSize, fileSize);

        const stream = fs.createReadStream(filePath, { start, end: end - 1 });
        const buffers = [];

        stream.on('data', (chunk) => buffers.push(chunk));
        stream.on('end', async () => {
          try {
            const data = Buffer.concat(buffers);
            const result = await processFn(data, chunkIndex);
            results[chunkIndex] = result;
          } catch (err) {
            reject(err);
            return;
          }

          activeWorkers--;
          processNext();
        });
        stream.on('error', reject);
      };

      // Start initial workers
      for (let i = 0; i < concurrency; i++) {
        processNext();
      }
    });
  }

  // Memory-efficient file copy
  static async copyWithProgress(src, dest, onProgress) {
    const stats = await fs.promises.stat(src);
    const totalSize = stats.size;
    let copiedSize = 0;

    const input = fs.createReadStream(src);
    const output = fs.createWriteStream(dest);

    const progressStream = new Transform({
      transform(chunk, encoding, callback) {
        copiedSize += chunk.length;
        if (onProgress) {
          onProgress({
            copied: copiedSize,
            total: totalSize,
            percentage: (copiedSize / totalSize * 100).toFixed(2)
          });
        }
        callback(null, chunk);
      }
    });

    await pipelineAsync(input, progressStream, output);

    return { size: totalSize };
  }
}

// Usage
async function processingExamples() {
  // Process log file
  await LargeFileProcessor.processLines(
    './access.log',
    './errors.log',
    (line) => {
      if (line.includes('ERROR')) {
        return line;
      }
      return null;
    }
  );

  // Copy with progress
  await LargeFileProcessor.copyWithProgress(
    './large-file.zip',
    './backup.zip',
    ({ percentage }) => {
      process.stdout.write(`\rCopying: ${percentage}%`);
    }
  );
  console.log('\nCopy complete');
}
```

### Caching and Buffering

```javascript
const fs = require('fs').promises;
const path = require('path');

class FileCache {
  constructor(options = {}) {
    this.maxSize = options.maxSize || 100 * 1024 * 1024; // 100MB
    this.maxAge = options.maxAge || 60000; // 1 minute
    this.cache = new Map();
    this.currentSize = 0;
  }

  async get(filePath) {
    const absolutePath = path.resolve(filePath);
    const cached = this.cache.get(absolutePath);

    if (cached) {
      // Check if still valid
      const stats = await fs.stat(absolutePath);

      if (stats.mtimeMs === cached.mtime && Date.now() - cached.cachedAt < this.maxAge) {
        cached.hits++;
        return cached.data;
      }

      // Stale - remove
      this.remove(absolutePath);
    }

    // Load and cache
    const data = await fs.readFile(absolutePath);
    const stats = await fs.stat(absolutePath);

    this.set(absolutePath, data, stats.mtimeMs);
    return data;
  }

  set(absolutePath, data, mtime) {
    // Evict if needed
    while (this.currentSize + data.length > this.maxSize && this.cache.size > 0) {
      this.evictOldest();
    }

    this.cache.set(absolutePath, {
      data,
      mtime,
      cachedAt: Date.now(),
      hits: 0
    });
    this.currentSize += data.length;
  }

  remove(absolutePath) {
    const cached = this.cache.get(absolutePath);
    if (cached) {
      this.currentSize -= cached.data.length;
      this.cache.delete(absolutePath);
    }
  }

  evictOldest() {
    let oldest = null;
    let oldestTime = Infinity;

    for (const [path, entry] of this.cache) {
      if (entry.cachedAt < oldestTime) {
        oldest = path;
        oldestTime = entry.cachedAt;
      }
    }

    if (oldest) {
      this.remove(oldest);
    }
  }

  getStats() {
    let totalHits = 0;
    for (const entry of this.cache.values()) {
      totalHits += entry.hits;
    }

    return {
      entries: this.cache.size,
      size: this.currentSize,
      sizeFormatted: `${(this.currentSize / 1024 / 1024).toFixed(2)} MB`,
      totalHits
    };
  }

  clear() {
    this.cache.clear();
    this.currentSize = 0;
  }
}

// Write buffer for batching writes
class WriteBuffer {
  constructor(options = {}) {
    this.buffers = new Map();
    this.flushInterval = options.flushInterval || 1000;
    this.maxBufferSize = options.maxBufferSize || 64 * 1024; // 64KB
    this.timer = setInterval(() => this.flushAll(), this.flushInterval);
  }

  async write(filePath, data) {
    const absolutePath = path.resolve(filePath);

    if (!this.buffers.has(absolutePath)) {
      this.buffers.set(absolutePath, []);
    }

    const buffer = this.buffers.get(absolutePath);
    buffer.push(data);

    // Check if should flush
    const totalSize = buffer.reduce((sum, d) => sum + d.length, 0);
    if (totalSize >= this.maxBufferSize) {
      await this.flush(absolutePath);
    }
  }

  async flush(filePath) {
    const buffer = this.buffers.get(filePath);
    if (!buffer || buffer.length === 0) return;

    const content = buffer.join('');
    this.buffers.set(filePath, []);

    await fs.appendFile(filePath, content);
  }

  async flushAll() {
    for (const filePath of this.buffers.keys()) {
      await this.flush(filePath);
    }
  }

  async close() {
    clearInterval(this.timer);
    await this.flushAll();
  }
}
```

## Summary

Key concepts covered:
- Three API styles: callback, promise, synchronous
- Path manipulation for cross-platform compatibility
- Reading files efficiently: whole, lines, chunks
- Directory operations: listing, walking, scaffolding
- File metadata and permissions management
- File watching with debouncing and checksums
- Low-level operations with file descriptors
- Advanced patterns: locking, transactions, copy-on-write
- Performance optimization: streaming, caching, buffering

Best practices:
1. Use the Promises API for modern async code
2. Always use path.join() for cross-platform paths
3. Stream large files instead of loading entirely into memory
4. Handle ENOENT errors gracefully
5. Use atomic writes for critical data
6. Implement proper file locking for concurrent access
7. Cache frequently accessed files
8. Clean up file handles and watchers

## Questions to Consider

1. When would you use synchronous vs asynchronous file operations?
2. How would you handle file corruption in critical applications?
3. What strategies prevent data loss during system crashes?
4. How do you efficiently process files larger than available memory?
5. When is file watching preferable to polling?
