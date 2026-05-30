---
title: "Part 7: Streams and Buffers"
description: "Master Node.js streams and buffers for efficient data processing, piping, transform streams, and memory-efficient file handling"
date: "2026-05-30"
author: "DevSwiftTools"
category: "Programming"
tags: ["nodejs", "streams", "buffers", "data-processing", "memory"]
difficulty: "Intermediate"
readtime: "28"
---

# Part 7: Streams and Buffers

## Processing Data Efficiently Without Loading Everything Into Memory

---

## The Problem Streams Solve

Imagine processing a 10GB log file to extract error messages:

```javascript
import { readFile, writeFile } from 'fs/promises';

// BAD: Loads entire 10GB file into memory
const content = await readFile('huge-log.txt', 'utf8');
const errors = content.split('\n').filter(line => line.includes('ERROR'));
await writeFile('errors.txt', errors.join('\n'));

// Result: Process crashes with "JavaScript heap out of memory"
```

Streams solve this by processing data in chunks:

```javascript
import { createReadStream, createWriteStream } from 'fs';
import { createInterface } from 'readline';

// GOOD: Processes line by line, constant memory usage
const input = createReadStream('huge-log.txt');
const output = createWriteStream('errors.txt');
const rl = createInterface({ input });

for await (const line of rl) {
    if (line.includes('ERROR')) {
        output.write(line + '\n');
    }
}

output.end();
// Result: Works with any file size, uses ~50MB memory
```

---

## Stream Fundamentals

Streams are collections of data that might not be available all at once. They enable:

1. **Memory efficiency**: Process data piece by piece
2. **Time efficiency**: Start processing before all data arrives
3. **Composability**: Pipe streams together like Unix commands

### The Four Stream Types

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           STREAM TYPES                                       │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  READABLE                          WRITABLE                                  │
│  ─────────                         ────────                                  │
│  Data source                       Data destination                          │
│                                                                              │
│  Examples:                         Examples:                                 │
│  - fs.createReadStream()           - fs.createWriteStream()                  │
│  - http request (incoming)         - http response (outgoing)                │
│  - process.stdin                   - process.stdout                          │
│  - Readable.from(iterable)         - TCP socket (write side)                 │
│                                                                              │
│                                                                              │
│  DUPLEX                            TRANSFORM                                 │
│  ──────                            ─────────                                 │
│  Both readable and writable        Duplex that modifies data                 │
│                                                                              │
│  Examples:                         Examples:                                 │
│  - TCP socket                      - zlib.createGzip()                       │
│  - WebSocket                       - crypto.createCipher()                   │
│  - net.Socket                      - Custom transformations                  │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Readable Streams

Readable streams are sources of data. They operate in two modes: flowing and paused.

### Creating Readable Streams

```javascript
import { createReadStream } from 'fs';
import { Readable } from 'stream';

// From file
const fileStream = createReadStream('./data.txt', {
    encoding: 'utf8',
    highWaterMark: 64 * 1024  // 64KB chunks (default is 64KB)
});

// From array/iterable
const arrayStream = Readable.from(['item1', 'item2', 'item3']);

// From async generator
async function* generateData() {
    for (let i = 0; i < 1000; i++) {
        yield `Line ${i}\n`;
        if (i % 100 === 0) {
            await new Promise(r => setTimeout(r, 10)); // Simulate async
        }
    }
}
const generatorStream = Readable.from(generateData());
```

### Consuming Readable Streams

**Method 1: Event-based (flowing mode)**

```javascript
const stream = createReadStream('./data.txt', 'utf8');

stream.on('data', (chunk) => {
    console.log('Received chunk:', chunk.length, 'bytes');
});

stream.on('end', () => {
    console.log('Stream ended');
});

stream.on('error', (err) => {
    console.error('Stream error:', err.message);
});
```

**Method 2: Async iteration (recommended)**

```javascript
import { createReadStream } from 'fs';

async function processFile(path) {
    const stream = createReadStream(path, 'utf8');

    for await (const chunk of stream) {
        console.log('Chunk:', chunk.length);
    }

    console.log('Done');
}
```

**Method 3: Paused mode with read()**

```javascript
const stream = createReadStream('./data.txt');

stream.on('readable', () => {
    let chunk;
    while ((chunk = stream.read()) !== null) {
        console.log('Read chunk:', chunk.length);
    }
});
```

### Custom Readable Stream

```javascript
import { Readable } from 'stream';

class CounterStream extends Readable {
    constructor(max) {
        super({ objectMode: true }); // Enable object mode for non-buffer data
        this.max = max;
        this.current = 0;
    }

    _read() {
        if (this.current < this.max) {
            this.push({ count: this.current++ });
        } else {
            this.push(null); // Signal end of stream
        }
    }
}

const counter = new CounterStream(5);

for await (const item of counter) {
    console.log(item); // { count: 0 }, { count: 1 }, ...
}
```

---

## Writable Streams

Writable streams are destinations for data.

### Creating Writable Streams

```javascript
import { createWriteStream } from 'fs';
import { Writable } from 'stream';

// To file
const fileWriter = createWriteStream('./output.txt', {
    encoding: 'utf8',
    highWaterMark: 16 * 1024  // 16KB buffer
});

// Writing data
fileWriter.write('Hello, ');
fileWriter.write('World!\n');
fileWriter.end(); // Signal no more data
```

### Handling Backpressure

When writing faster than the destination can handle, backpressure occurs:

```javascript
import { createWriteStream } from 'fs';

const writer = createWriteStream('./output.txt');

function writeData(data, callback) {
    // write() returns false when internal buffer is full
    const canContinue = writer.write(data);

    if (!canContinue) {
        // Wait for drain event before continuing
        writer.once('drain', callback);
    } else {
        process.nextTick(callback);
    }
}

// Write a million lines respecting backpressure
async function writeMillionLines() {
    for (let i = 0; i < 1000000; i++) {
        await new Promise(resolve => {
            writeData(`Line ${i}\n`, resolve);
        });
    }
    writer.end();
}
```

### Custom Writable Stream

```javascript
import { Writable } from 'stream';

class DatabaseWriter extends Writable {
    constructor(db) {
        super({ objectMode: true });
        this.db = db;
        this.batch = [];
        this.batchSize = 100;
    }

    async _write(record, encoding, callback) {
        this.batch.push(record);

        if (this.batch.length >= this.batchSize) {
            try {
                await this.db.insertMany(this.batch);
                this.batch = [];
                callback();
            } catch (err) {
                callback(err);
            }
        } else {
            callback();
        }
    }

    async _final(callback) {
        // Flush remaining records
        if (this.batch.length > 0) {
            try {
                await this.db.insertMany(this.batch);
                callback();
            } catch (err) {
                callback(err);
            }
        } else {
            callback();
        }
    }
}
```

---

## Transform Streams

Transform streams modify data as it passes through.

### Built-in Transform Streams

```javascript
import { createReadStream, createWriteStream } from 'fs';
import { createGzip, createGunzip } from 'zlib';
import { pipeline } from 'stream/promises';

// Compress a file
await pipeline(
    createReadStream('input.txt'),
    createGzip(),
    createWriteStream('input.txt.gz')
);

// Decompress a file
await pipeline(
    createReadStream('input.txt.gz'),
    createGunzip(),
    createWriteStream('output.txt')
);
```

### Custom Transform Stream

```javascript
import { Transform } from 'stream';

// Transform that converts to uppercase
class UpperCaseTransform extends Transform {
    _transform(chunk, encoding, callback) {
        const upperCased = chunk.toString().toUpperCase();
        this.push(upperCased);
        callback();
    }
}

// Transform that filters lines
class LineFilter extends Transform {
    constructor(pattern) {
        super();
        this.pattern = pattern;
        this.buffer = '';
    }

    _transform(chunk, encoding, callback) {
        this.buffer += chunk.toString();
        const lines = this.buffer.split('\n');

        // Keep the last incomplete line in buffer
        this.buffer = lines.pop();

        for (const line of lines) {
            if (line.includes(this.pattern)) {
                this.push(line + '\n');
            }
        }

        callback();
    }

    _flush(callback) {
        // Process remaining buffer
        if (this.buffer && this.buffer.includes(this.pattern)) {
            this.push(this.buffer);
        }
        callback();
    }
}

// Usage
import { pipeline } from 'stream/promises';

await pipeline(
    createReadStream('log.txt'),
    new LineFilter('ERROR'),
    new UpperCaseTransform(),
    createWriteStream('errors.txt')
);
```

### Object Mode Transforms

```javascript
import { Transform } from 'stream';

class JsonParser extends Transform {
    constructor() {
        super({
            readableObjectMode: true,  // Output objects
            writableObjectMode: false  // Input is strings/buffers
        });
        this.buffer = '';
    }

    _transform(chunk, encoding, callback) {
        this.buffer += chunk.toString();
        const lines = this.buffer.split('\n');
        this.buffer = lines.pop();

        for (const line of lines) {
            if (line.trim()) {
                try {
                    this.push(JSON.parse(line));
                } catch (err) {
                    // Skip invalid JSON
                }
            }
        }
        callback();
    }
}

class JsonStringifier extends Transform {
    constructor() {
        super({
            readableObjectMode: false, // Output strings
            writableObjectMode: true   // Input is objects
        });
    }

    _transform(obj, encoding, callback) {
        this.push(JSON.stringify(obj) + '\n');
        callback();
    }
}
```

---

## Piping and Pipeline

### Basic Piping

```javascript
import { createReadStream, createWriteStream } from 'fs';
import { createGzip } from 'zlib';

// Simple pipe chain
createReadStream('input.txt')
    .pipe(createGzip())
    .pipe(createWriteStream('input.txt.gz'));

// Problem: Error handling is tricky
// If any stream errors, others may not clean up properly
```

### Pipeline (Recommended)

```javascript
import { pipeline } from 'stream/promises';
import { createReadStream, createWriteStream } from 'fs';
import { createGzip } from 'zlib';

// Pipeline handles errors and cleanup automatically
try {
    await pipeline(
        createReadStream('input.txt'),
        createGzip(),
        createWriteStream('input.txt.gz')
    );
    console.log('Compression complete');
} catch (err) {
    console.error('Pipeline failed:', err.message);
}
```

### Pipeline with Transform Functions

```javascript
import { pipeline } from 'stream/promises';
import { createReadStream, createWriteStream } from 'fs';
import { Transform } from 'stream';

await pipeline(
    createReadStream('data.txt'),

    // Inline transform using async generator
    async function* (source) {
        for await (const chunk of source) {
            yield chunk.toString().toUpperCase();
        }
    },

    // Another transform
    async function* (source) {
        for await (const chunk of source) {
            yield `[${new Date().toISOString()}] ${chunk}`;
        }
    },

    createWriteStream('output.txt')
);
```

---

## Duplex Streams

Duplex streams are both readable and writable, like TCP sockets.

```javascript
import { Duplex } from 'stream';

class EchoStream extends Duplex {
    constructor() {
        super();
        this.data = [];
    }

    _write(chunk, encoding, callback) {
        // Store data written to the stream
        this.data.push(chunk);
        callback();
    }

    _read(size) {
        // Return stored data when read
        if (this.data.length > 0) {
            this.push(this.data.shift());
        } else {
            this.push(null);
        }
    }
}

// Usage with TCP
import { createServer } from 'net';

const server = createServer((socket) => {
    // socket is a duplex stream
    socket.on('data', (data) => {
        console.log('Received:', data.toString());
        socket.write('Echo: ' + data);
    });
});

server.listen(3000);
```

---

## Stream Utilities

### Combining Streams

```javascript
import { PassThrough } from 'stream';
import { createReadStream } from 'fs';

// Merge multiple readable streams
function mergeStreams(...streams) {
    const merged = new PassThrough();
    let activeStreams = streams.length;

    for (const stream of streams) {
        stream.pipe(merged, { end: false });
        stream.on('end', () => {
            activeStreams--;
            if (activeStreams === 0) {
                merged.end();
            }
        });
        stream.on('error', (err) => merged.destroy(err));
    }

    return merged;
}

const combined = mergeStreams(
    createReadStream('file1.txt'),
    createReadStream('file2.txt'),
    createReadStream('file3.txt')
);

for await (const chunk of combined) {
    console.log(chunk.toString());
}
```

### Splitting Streams (Tee)

```javascript
import { PassThrough } from 'stream';
import { createReadStream, createWriteStream } from 'fs';
import { pipeline } from 'stream/promises';

function tee(source) {
    const stream1 = new PassThrough();
    const stream2 = new PassThrough();

    source.on('data', (chunk) => {
        stream1.write(chunk);
        stream2.write(chunk);
    });

    source.on('end', () => {
        stream1.end();
        stream2.end();
    });

    source.on('error', (err) => {
        stream1.destroy(err);
        stream2.destroy(err);
    });

    return [stream1, stream2];
}

// Write to file and console simultaneously
const [fileStream, consoleStream] = tee(createReadStream('input.txt'));

fileStream.pipe(createWriteStream('copy.txt'));
consoleStream.pipe(process.stdout);
```

### Collecting Stream Data

```javascript
import { Readable } from 'stream';

// Collect all chunks into array
async function streamToArray(stream) {
    const chunks = [];
    for await (const chunk of stream) {
        chunks.push(chunk);
    }
    return chunks;
}

// Collect into string
async function streamToString(stream) {
    const chunks = await streamToArray(stream);
    return Buffer.concat(chunks).toString();
}

// Collect into buffer
async function streamToBuffer(stream) {
    const chunks = await streamToArray(stream);
    return Buffer.concat(chunks);
}

// Modern approach using built-in
import { text, json, buffer } from 'stream/consumers';

const textContent = await text(createReadStream('file.txt'));
const jsonContent = await json(createReadStream('data.json'));
const bufferContent = await buffer(createReadStream('image.png'));
```

---

## HTTP Streaming

### Streaming Response

```javascript
import { createServer } from 'http';
import { createReadStream } from 'fs';
import { stat } from 'fs/promises';
import { pipeline } from 'stream/promises';

const server = createServer(async (req, res) => {
    const filePath = './large-video.mp4';

    try {
        const stats = await stat(filePath);

        res.writeHead(200, {
            'Content-Type': 'video/mp4',
            'Content-Length': stats.size
        });

        await pipeline(
            createReadStream(filePath),
            res
        );
    } catch (err) {
        res.writeHead(404);
        res.end('File not found');
    }
});

server.listen(3000);
```

### Streaming Request Body

```javascript
import { createServer } from 'http';
import { createWriteStream } from 'fs';
import { pipeline } from 'stream/promises';

const server = createServer(async (req, res) => {
    if (req.method === 'POST' && req.url === '/upload') {
        try {
            await pipeline(
                req,
                createWriteStream('./uploaded-file')
            );

            res.writeHead(200);
            res.end('Upload complete');
        } catch (err) {
            res.writeHead(500);
            res.end('Upload failed');
        }
    } else {
        res.writeHead(404);
        res.end('Not found');
    }
});

server.listen(3000);
```

### Server-Sent Events (SSE)

```javascript
import { createServer } from 'http';

const server = createServer((req, res) => {
    if (req.url === '/events') {
        res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive'
        });

        // Send events every second
        const interval = setInterval(() => {
            const data = {
                time: new Date().toISOString(),
                value: Math.random()
            };
            res.write(`data: ${JSON.stringify(data)}\n\n`);
        }, 1000);

        req.on('close', () => {
            clearInterval(interval);
        });
    } else {
        res.writeHead(404);
        res.end();
    }
});

server.listen(3000);
```

---

## Practical Examples

### CSV Processing

```javascript
import { createReadStream, createWriteStream } from 'fs';
import { Transform } from 'stream';
import { pipeline } from 'stream/promises';

class CsvParser extends Transform {
    constructor() {
        super({ objectMode: true });
        this.headers = null;
        this.buffer = '';
    }

    _transform(chunk, encoding, callback) {
        this.buffer += chunk.toString();
        const lines = this.buffer.split('\n');
        this.buffer = lines.pop(); // Keep incomplete line

        for (const line of lines) {
            if (!line.trim()) continue;

            const values = line.split(',').map(v => v.trim());

            if (!this.headers) {
                this.headers = values;
            } else {
                const obj = {};
                this.headers.forEach((header, i) => {
                    obj[header] = values[i];
                });
                this.push(obj);
            }
        }
        callback();
    }
}

class CsvStringifier extends Transform {
    constructor() {
        super({ objectMode: true });
        this.headerWritten = false;
    }

    _transform(obj, encoding, callback) {
        if (!this.headerWritten) {
            this.push(Object.keys(obj).join(',') + '\n');
            this.headerWritten = true;
        }
        this.push(Object.values(obj).join(',') + '\n');
        callback();
    }
}

// Process CSV: filter and transform
await pipeline(
    createReadStream('input.csv'),
    new CsvParser(),
    async function* (source) {
        for await (const row of source) {
            if (parseInt(row.age) >= 18) {
                yield {
                    ...row,
                    name: row.name.toUpperCase()
                };
            }
        }
    },
    new CsvStringifier(),
    createWriteStream('output.csv')
);
```

### Log Processing Pipeline

```javascript
import { createReadStream, createWriteStream } from 'fs';
import { pipeline } from 'stream/promises';
import { createGunzip } from 'zlib';

async function processLogs(inputPath, outputPath) {
    const errorCounts = new Map();

    await pipeline(
        createReadStream(inputPath),
        createGunzip(),
        async function* (source) {
            let buffer = '';

            for await (const chunk of source) {
                buffer += chunk.toString();
                const lines = buffer.split('\n');
                buffer = lines.pop();

                for (const line of lines) {
                    if (line.includes('ERROR')) {
                        // Extract error type
                        const match = line.match(/ERROR: (\w+)/);
                        if (match) {
                            const errorType = match[1];
                            errorCounts.set(
                                errorType,
                                (errorCounts.get(errorType) || 0) + 1
                            );
                        }
                        yield line + '\n';
                    }
                }
            }
        },
        createWriteStream(outputPath)
    );

    return errorCounts;
}

const counts = await processLogs('app.log.gz', 'errors.log');
console.log('Error counts:', Object.fromEntries(counts));
```

---

## Summary

Streams enable efficient data processing:

| Type | Purpose | Example |
|------|---------|---------|
| Readable | Data source | File read, HTTP request body |
| Writable | Data destination | File write, HTTP response |
| Transform | Modify data | Compression, parsing |
| Duplex | Bidirectional | TCP socket |

Key patterns:
- Use `pipeline()` for proper error handling and cleanup
- Handle backpressure to prevent memory issues
- Use object mode for non-buffer data
- Async iteration is the cleanest consumption method

---

## Questions to Think About

1. **When should you use streams vs reading entire files?**

Use streams for large files, network data, or when you can process incrementally. Use full reads for small files or when you need random access.

2. **What causes backpressure and how do you handle it?**

Backpressure occurs when a writable stream's buffer fills up. Handle it by pausing writes until the 'drain' event or use pipeline() which handles it automatically.

3. **Why use pipeline() instead of pipe()?**

pipeline() properly handles errors across the chain, destroys all streams on error, and returns a promise. pipe() requires manual error handling on each stream.

4. **When would you use object mode?**

When streaming structured data (objects, arrays) rather than raw bytes. Common for database records, parsed JSON, or transformed data.

5. **How do streams help with HTTP?**

They enable streaming responses (video, large files) without buffering, streaming uploads without memory issues, and real-time data (SSE, WebSocket-like patterns).

---

*Next: Part 8 - Events and EventEmitter, where we build event-driven architectures and understand Node.js's event system deeply.*
