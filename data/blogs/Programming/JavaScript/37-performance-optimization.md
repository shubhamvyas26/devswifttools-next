---
title: "Part 37: Performance Optimization"
description: "Profiling, optimization techniques, Web Vitals, and best practices for high-performance JavaScript"
date: "2026-06-03"
author: "DevSwiftTools"
category: "Programming"
tags: ["javascript", "performance", "optimization", "profiling", "web-vitals"]
difficulty: "Advanced"
readtime: "35"
---

# Part 37: Performance Optimization

## Writing Fast, Efficient JavaScript

---

## Measuring Performance

### Performance API

```javascript
// High-resolution timing
const start = performance.now();
heavyOperation();
const end = performance.now();
console.log(`Operation took ${end - start}ms`);

// Performance marks and measures
performance.mark('start-process');
processData();
performance.mark('end-process');

performance.measure('process-data', 'start-process', 'end-process');

const measures = performance.getEntriesByType('measure');
console.log(measures[0].duration);

// Clear marks and measures
performance.clearMarks();
performance.clearMeasures();

// Resource timing
const resources = performance.getEntriesByType('resource');
resources.forEach(resource => {
    console.log(`${resource.name}: ${resource.duration}ms`);
});

// Navigation timing
const navigation = performance.getEntriesByType('navigation')[0];
console.log('DOM Content Loaded:', navigation.domContentLoadedEventEnd);
console.log('Page Load:', navigation.loadEventEnd);
```

### Console Timing

```javascript
// Simple timing
console.time('myOperation');
for (let i = 0; i < 1000000; i++) {
    // work
}
console.timeEnd('myOperation');  // myOperation: 15.234ms

// Nested timing
console.time('total');
console.time('part1');
part1();
console.timeEnd('part1');
console.time('part2');
part2();
console.timeEnd('part2');
console.timeEnd('total');
```

### Benchmarking

```javascript
function benchmark(name, fn, iterations = 1000) {
    // Warmup
    for (let i = 0; i < 100; i++) fn();

    const times = [];
    for (let i = 0; i < iterations; i++) {
        const start = performance.now();
        fn();
        times.push(performance.now() - start);
    }

    times.sort((a, b) => a - b);
    const median = times[Math.floor(times.length / 2)];
    const mean = times.reduce((a, b) => a + b) / times.length;
    const min = times[0];
    const max = times[times.length - 1];

    console.log(`${name}:`);
    console.log(`  Min: ${min.toFixed(3)}ms`);
    console.log(`  Max: ${max.toFixed(3)}ms`);
    console.log(`  Mean: ${mean.toFixed(3)}ms`);
    console.log(`  Median: ${median.toFixed(3)}ms`);
}

// Compare implementations
benchmark('Array.forEach', () => {
    [1,2,3,4,5].forEach(x => x * 2);
});

benchmark('for loop', () => {
    const arr = [1,2,3,4,5];
    for (let i = 0; i < arr.length; i++) {
        arr[i] * 2;
    }
});
```

---

## JavaScript Optimization

### Avoid Unnecessary Work

```javascript
// BAD: Recalculating in loop
for (let i = 0; i < items.length; i++) {
    // items.length checked every iteration
}

// GOOD: Cache length
const len = items.length;
for (let i = 0; i < len; i++) {
    // Length cached
}

// BAD: Repeated DOM queries
for (let i = 0; i < 100; i++) {
    document.getElementById('output').innerHTML += i;
}

// GOOD: Cache reference and batch
const output = document.getElementById('output');
let html = '';
for (let i = 0; i < 100; i++) {
    html += i;
}
output.innerHTML = html;
```

### Optimize Loops

```javascript
// Loop unrolling (for very hot loops)
// Before
for (let i = 0; i < n; i++) {
    process(arr[i]);
}

// After (process 4 at a time)
const remainder = n % 4;
let i = 0;
while (i < remainder) {
    process(arr[i++]);
}
while (i < n) {
    process(arr[i++]);
    process(arr[i++]);
    process(arr[i++]);
    process(arr[i++]);
}

// Early exit
function findItem(arr, predicate) {
    for (const item of arr) {
        if (predicate(item)) {
            return item;  // Exit as soon as found
        }
    }
    return null;
}

// Use appropriate method
// some() for existence check (exits early)
const hasNegative = numbers.some(n => n < 0);

// find() for first match (exits early)
const firstNegative = numbers.find(n => n < 0);
```

### Optimize Objects

```javascript
// Initialize all properties upfront
// BAD: Dynamic property addition
function createUser(name) {
    const user = {};
    user.name = name;
    if (name.length > 10) {
        user.longName = true;  // Changes object shape
    }
    return user;
}

// GOOD: Consistent shape
function createUser(name) {
    return {
        name,
        longName: name.length > 10
    };
}

// Avoid deleting properties
// BAD: delete changes hidden class
delete obj.property;

// GOOD: Set to undefined or use Map
obj.property = undefined;

// Use Maps for dynamic keys
const map = new Map();
map.set(dynamicKey, value);
```

### Optimize Arrays

```javascript
// Pre-allocate when size is known
// BAD
const arr = [];
for (let i = 0; i < 10000; i++) {
    arr.push(i);
}

// GOOD
const arr = new Array(10000);
for (let i = 0; i < 10000; i++) {
    arr[i] = i;
}

// Use typed arrays for numbers
const numbers = new Float64Array(10000);
for (let i = 0; i < 10000; i++) {
    numbers[i] = Math.random();
}

// Avoid holes in arrays
// BAD: Sparse array
const sparse = [];
sparse[0] = 1;
sparse[1000] = 2;  // Hole between 1 and 1000

// GOOD: Dense array
const dense = [1];
// ... fill sequentially
```

### String Optimization

```javascript
// Use template literals for complex strings
// BAD: Multiple concatenations
const str = 'Hello ' + name + '! You have ' + count + ' messages.';

// GOOD: Template literal
const str = `Hello ${name}! You have ${count} messages.`;

// Join for building from array
const parts = ['Hello', name, 'welcome', 'back'];
const str = parts.join(' ');

// For many concatenations, use array + join
const builder = [];
for (let i = 0; i < 1000; i++) {
    builder.push(`Item ${i}`);
}
const result = builder.join('\n');
```

---

## Memory Optimization

### Avoid Memory Leaks

```javascript
// 1. Forgotten timers
// BAD: Timer keeps reference
const data = loadHugeData();
setInterval(() => {
    console.log(data.length);  // data never released
}, 1000);

// GOOD: Clear timer when done
const intervalId = setInterval(...);
// Later:
clearInterval(intervalId);

// 2. Detached DOM nodes
// BAD: Reference keeps node in memory
const button = document.getElementById('button');
document.body.removeChild(button);
// button still references the node!

// GOOD: Null the reference
const button = document.getElementById('button');
document.body.removeChild(button);
button = null;

// 3. Closures holding references
// BAD: Closure captures large object
function createHandler(largeData) {
    return function() {
        // Only uses length but captures entire largeData
        console.log(largeData.length);
    };
}

// GOOD: Only capture what's needed
function createHandler(largeData) {
    const length = largeData.length;
    return function() {
        console.log(length);
    };
}

// 4. Event listeners
// BAD: Listener not removed
element.addEventListener('click', handler);
// element removed but handler keeps references

// GOOD: Remove listener
element.removeEventListener('click', handler);
```

### Reduce Allocations

```javascript
// Object pooling for frequently created objects
class ObjectPool {
    constructor(createFn, resetFn, initialSize = 10) {
        this.createFn = createFn;
        this.resetFn = resetFn;
        this.pool = [];

        for (let i = 0; i < initialSize; i++) {
            this.pool.push(createFn());
        }
    }

    acquire() {
        return this.pool.length > 0
            ? this.pool.pop()
            : this.createFn();
    }

    release(obj) {
        this.resetFn(obj);
        this.pool.push(obj);
    }
}

// Usage for particles
const particlePool = new ObjectPool(
    () => ({ x: 0, y: 0, vx: 0, vy: 0 }),
    (p) => { p.x = p.y = p.vx = p.vy = 0; }
);

// Reuse objects instead of creating new ones
function updatePosition(point, dx, dy) {
    point.x += dx;
    point.y += dy;
    return point;  // Return same object
}
```

### WeakMap and WeakSet

```javascript
// Store metadata without preventing garbage collection
const metadata = new WeakMap();

function processElement(element) {
    if (!metadata.has(element)) {
        metadata.set(element, {
            processed: true,
            timestamp: Date.now()
        });
    }
    // When element is removed from DOM, metadata is also collected
}

// Cache with automatic cleanup
const cache = new WeakMap();

function expensiveOperation(obj) {
    if (cache.has(obj)) {
        return cache.get(obj);
    }
    const result = /* expensive computation */;
    cache.set(obj, result);
    return result;
}
```

---

## DOM Optimization

### Minimize Reflows

```javascript
// BAD: Multiple reflows
element.style.width = '100px';
element.style.height = '100px';
element.style.margin = '10px';

// GOOD: Batch style changes
element.style.cssText = 'width: 100px; height: 100px; margin: 10px';
// Or use class
element.className = 'styled';

// BAD: Read-write-read-write pattern
const width = element.offsetWidth;  // Read (triggers layout)
element.style.width = width + 10 + 'px';  // Write
const height = element.offsetHeight;  // Read (another layout!)
element.style.height = height + 10 + 'px';  // Write

// GOOD: Batch reads, then batch writes
const width = element.offsetWidth;
const height = element.offsetHeight;
element.style.width = width + 10 + 'px';
element.style.height = height + 10 + 'px';
```

### Use Document Fragments

```javascript
// BAD: Multiple DOM insertions
const list = document.getElementById('list');
for (let i = 0; i < 1000; i++) {
    const item = document.createElement('li');
    item.textContent = `Item ${i}`;
    list.appendChild(item);  // 1000 reflows!
}

// GOOD: Use fragment
const list = document.getElementById('list');
const fragment = document.createDocumentFragment();
for (let i = 0; i < 1000; i++) {
    const item = document.createElement('li');
    item.textContent = `Item ${i}`;
    fragment.appendChild(item);
}
list.appendChild(fragment);  // Single reflow
```

### Virtual DOM Concepts

```javascript
// Diffing and patching (simplified)
function diff(oldNode, newNode) {
    // If nodes are different types, replace
    if (oldNode.type !== newNode.type) {
        return { type: 'REPLACE', node: newNode };
    }

    // If text nodes with different content
    if (typeof oldNode === 'string' && oldNode !== newNode) {
        return { type: 'TEXT', content: newNode };
    }

    // Check props
    const propPatches = diffProps(oldNode.props, newNode.props);

    // Check children
    const childPatches = diffChildren(oldNode.children, newNode.children);

    return { propPatches, childPatches };
}

// Apply only necessary changes
function patch(element, patches) {
    if (patches.type === 'REPLACE') {
        element.replaceWith(createElement(patches.node));
    } else if (patches.type === 'TEXT') {
        element.textContent = patches.content;
    }
    // ... apply prop and child patches
}
```

---

## Async Optimization

### Debouncing and Throttling

```javascript
// Debounce: Wait until activity stops
function debounce(fn, delay) {
    let timeoutId;
    return function(...args) {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => fn.apply(this, args), delay);
    };
}

// Usage: Search input
const search = debounce(async (query) => {
    const results = await fetchResults(query);
    displayResults(results);
}, 300);

input.addEventListener('input', (e) => search(e.target.value));

// Throttle: Limit call frequency
function throttle(fn, limit) {
    let lastCall = 0;
    return function(...args) {
        const now = Date.now();
        if (now - lastCall >= limit) {
            lastCall = now;
            fn.apply(this, args);
        }
    };
}

// Usage: Scroll handler
const handleScroll = throttle(() => {
    updateScrollPosition();
}, 100);

window.addEventListener('scroll', handleScroll);
```

### Web Workers

```javascript
// Main thread
const worker = new Worker('worker.js');

worker.postMessage({ type: 'PROCESS', data: largeArray });

worker.onmessage = (event) => {
    const { result } = event.data;
    updateUI(result);
};

// worker.js
self.onmessage = (event) => {
    const { type, data } = event.data;

    if (type === 'PROCESS') {
        const result = heavyComputation(data);
        self.postMessage({ result });
    }
};

function heavyComputation(data) {
    // CPU-intensive work that won't block main thread
    return data.map(x => complexTransform(x));
}
```

### Request Animation Frame

```javascript
// Smooth animations
function animate(element, property, start, end, duration) {
    const startTime = performance.now();

    function frame(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);

        // Easing function
        const eased = easeOutCubic(progress);
        const value = start + (end - start) * eased;

        element.style[property] = value + 'px';

        if (progress < 1) {
            requestAnimationFrame(frame);
        }
    }

    requestAnimationFrame(frame);
}

function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
}
```

---

## Web Vitals

### Core Web Vitals

```
Core Web Vitals:

┌─────────────────────────────────────────────────────────────┐
│  LCP (Largest Contentful Paint)                             │
│  - Measures loading performance                             │
│  - Target: < 2.5 seconds                                    │
├─────────────────────────────────────────────────────────────┤
│  FID (First Input Delay) / INP (Interaction to Next Paint) │
│  - Measures interactivity                                   │
│  - Target: < 100ms (FID) / < 200ms (INP)                   │
├─────────────────────────────────────────────────────────────┤
│  CLS (Cumulative Layout Shift)                              │
│  - Measures visual stability                                │
│  - Target: < 0.1                                            │
└─────────────────────────────────────────────────────────────┘
```

### Measuring Web Vitals

```javascript
// Using web-vitals library
import { getLCP, getFID, getCLS, getTTFB, getINP } from 'web-vitals';

function sendToAnalytics(metric) {
    console.log(metric.name, metric.value);
    // Send to your analytics service
}

getLCP(sendToAnalytics);
getFID(sendToAnalytics);
getCLS(sendToAnalytics);
getTTFB(sendToAnalytics);
getINP(sendToAnalytics);

// Using Performance Observer
const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
        console.log(entry.name, entry.startTime, entry.duration);
    }
});

observer.observe({ entryTypes: ['largest-contentful-paint', 'layout-shift'] });
```

### Improving LCP

```javascript
// Preload critical resources
// <link rel="preload" href="hero-image.jpg" as="image">

// Lazy load non-critical images
const images = document.querySelectorAll('img[data-src]');
const imageObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            const img = entry.target;
            img.src = img.dataset.src;
            imageObserver.unobserve(img);
        }
    });
});

images.forEach(img => imageObserver.observe(img));

// Optimize critical rendering path
// - Inline critical CSS
// - Defer non-critical JS
// - Remove render-blocking resources
```

### Improving CLS

```javascript
// Reserve space for dynamic content
// CSS: .image-container { aspect-ratio: 16 / 9; }

// Don't insert content above existing content
// BAD
document.body.insertBefore(newElement, document.body.firstChild);

// GOOD: Add below fold or reserve space
const container = document.getElementById('banner-container');
container.appendChild(newElement);

// Use transform for animations (doesn't cause layout)
// BAD
element.style.top = newPosition + 'px';

// GOOD
element.style.transform = `translateY(${newPosition}px)`;
```

---

## Summary

Measuring performance:
- `performance.now()` for high-resolution timing
- Performance marks and measures for complex timing
- Console timing for quick measurements

JavaScript optimization:
- Cache repeated calculations
- Optimize hot loops
- Maintain consistent object shapes
- Pre-allocate arrays when size is known

Memory optimization:
- Avoid memory leaks (timers, closures, event listeners)
- Use object pooling for frequent allocations
- Use WeakMap/WeakSet for metadata

DOM optimization:
- Batch DOM operations
- Use document fragments
- Minimize reflows with batched reads/writes

Web Vitals:
- LCP: Optimize largest content load time
- FID/INP: Keep main thread responsive
- CLS: Reserve space for dynamic content

---

## Questions to Think About

1. **When should you optimize?**

Measure first. Premature optimization wastes time on non-problems. Profile to find actual bottlenecks. The 80/20 rule applies - most time is spent in a small portion of code.

2. **How do you identify memory leaks?**

Use Chrome DevTools Memory panel. Take heap snapshots before and after operations. Look for growing memory over time. Check for detached DOM trees and objects that should have been collected.

3. **Why does DOM manipulation cause performance issues?**

DOM operations trigger style calculations, layout (reflow), and paint. These are expensive. Batch operations to minimize recalculations. Read properties, then write - don't interleave.

4. **When should you use Web Workers?**

For CPU-intensive tasks that would block the main thread (parsing large JSON, complex calculations, image processing). Not for I/O operations which are already async.

5. **How do Core Web Vitals affect users?**

LCP affects perceived load speed. FID/INP affects responsiveness to user input. CLS affects visual stability and user frustration. These correlate strongly with user satisfaction and SEO rankings.

---

*Next: Part 38 - Security Best Practices, where we explore XSS, CSRF, CSP, and secure coding.*
