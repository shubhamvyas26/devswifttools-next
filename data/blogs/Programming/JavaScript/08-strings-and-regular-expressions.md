---
title: "Part 8: Strings and Regular Expressions"
description: "Mastering string manipulation, template literals, and regular expressions in JavaScript"
date: "2026-06-03"
author: "DevSwiftTools"
category: "Programming"
tags: ["javascript", "strings", "regex", "regular-expressions", "text-processing"]
difficulty: "Intermediate"
readtime: "28"
---

# Part 8: Strings and Regular Expressions

## Working with Text in JavaScript

---

## String Fundamentals

Strings are sequences of characters. They're immutable in JavaScript - operations return new strings rather than modifying the original.

```javascript
// String creation
const single = 'Hello';
const double = "World";
const backtick = `Hello, World!`;

// Strings are immutable
let str = 'Hello';
str[0] = 'J';      // Does nothing
console.log(str);  // 'Hello' (unchanged)
str = 'Jello';     // Reassignment works
console.log(str);  // 'Jello'

// String length
console.log('Hello'.length);  // 5

// Accessing characters
const word = 'JavaScript';
console.log(word[0]);        // 'J'
console.log(word.charAt(0)); // 'J'
console.log(word.at(-1));    // 't' (ES2022)
console.log(word[100]);      // undefined
console.log(word.charAt(100)); // '' (empty string)
```

---

## Template Literals

Template literals (backticks) provide powerful string features.

```javascript
// String interpolation
const name = 'Alice';
const age = 30;
console.log(`Hello, ${name}! You are ${age} years old.`);

// Expressions in templates
console.log(`2 + 2 = ${2 + 2}`);
console.log(`Is adult: ${age >= 18 ? 'Yes' : 'No'}`);

// Multi-line strings
const multiLine = `
    This is
    a multi-line
    string
`;

// Preserves whitespace
const html = `
<div>
    <h1>Title</h1>
    <p>Content</p>
</div>
`;

// Nested templates
const items = ['apple', 'banana', 'cherry'];
const list = `
<ul>
    ${items.map(item => `<li>${item}</li>`).join('\n    ')}
</ul>
`;
```

### Tagged Templates

```javascript
// Tag function receives parts and values separately
function highlight(strings, ...values) {
    return strings.reduce((acc, str, i) => {
        return acc + str + (values[i] ? `<mark>${values[i]}</mark>` : '');
    }, '');
}

const name = 'Alice';
const age = 30;
console.log(highlight`Name: ${name}, Age: ${age}`);
// "Name: <mark>Alice</mark>, Age: <mark>30</mark>"

// SQL escaping example
function sql(strings, ...values) {
    return {
        text: strings.join('?'),
        values: values
    };
}

const userId = 123;
const query = sql`SELECT * FROM users WHERE id = ${userId}`;
// { text: 'SELECT * FROM users WHERE id = ?', values: [123] }

// Raw strings
console.log(String.raw`Hello\nWorld`);  // 'Hello\nWorld' (literal)
console.log(`Hello\nWorld`);            // Hello
                                        // World
```

---

## String Methods

### Searching

```javascript
const str = 'Hello, World! Hello, JavaScript!';

// indexOf / lastIndexOf
console.log(str.indexOf('Hello'));      // 0
console.log(str.lastIndexOf('Hello'));  // 14
console.log(str.indexOf('hello'));      // -1 (case-sensitive)
console.log(str.indexOf('Hello', 1));   // 14 (start from index 1)

// includes, startsWith, endsWith
console.log(str.includes('World'));     // true
console.log(str.startsWith('Hello'));   // true
console.log(str.endsWith('!'));         // true
console.log(str.startsWith('World', 7)); // true (from position 7)

// search (with RegExp)
console.log(str.search(/World/));       // 7
console.log(str.search(/world/i));      // 7 (case-insensitive)
```

### Extracting

```javascript
const str = 'JavaScript';

// slice(start, end) - supports negative indices
console.log(str.slice(0, 4));   // 'Java'
console.log(str.slice(4));      // 'Script'
console.log(str.slice(-6));     // 'Script'
console.log(str.slice(-6, -1)); // 'Scrip'

// substring(start, end) - negative treated as 0
console.log(str.substring(0, 4));  // 'Java'
console.log(str.substring(4, 0));  // 'Java' (swaps if start > end)

// substr(start, length) - DEPRECATED
console.log(str.substr(4, 3));     // 'Scr'

// split
const csv = 'apple,banana,cherry';
console.log(csv.split(','));       // ['apple', 'banana', 'cherry']
console.log(csv.split(',', 2));    // ['apple', 'banana'] (limit)
console.log('hello'.split(''));    // ['h', 'e', 'l', 'l', 'o']
console.log('a1b2c3'.split(/\d/)); // ['a', 'b', 'c', '']
```

### Transforming

```javascript
const str = '  Hello, World!  ';

// Case conversion
console.log(str.toUpperCase());  // '  HELLO, WORLD!  '
console.log(str.toLowerCase());  // '  hello, world!  '

// Trimming whitespace
console.log(str.trim());         // 'Hello, World!'
console.log(str.trimStart());    // 'Hello, World!  '
console.log(str.trimEnd());      // '  Hello, World!'

// Padding
console.log('5'.padStart(3, '0'));   // '005'
console.log('5'.padEnd(3, '0'));     // '500'
console.log('hi'.padStart(10));      // '        hi'

// Repeat
console.log('abc'.repeat(3));        // 'abcabcabc'
console.log('=-'.repeat(10));        // '=-=-=-=-=-=-=-=-'

// Replace
console.log('hello'.replace('l', 'L'));    // 'heLlo' (first only)
console.log('hello'.replaceAll('l', 'L')); // 'heLLo' (all)
console.log('hello'.replace(/l/g, 'L'));   // 'heLLo' (regex)
```

### Concatenation

```javascript
// + operator
const str = 'Hello' + ' ' + 'World';

// concat method
const str2 = 'Hello'.concat(' ', 'World');

// Template literal (preferred)
const name = 'World';
const str3 = `Hello ${name}`;

// Join array
const parts = ['Hello', 'World'];
const str4 = parts.join(' ');
```

---

## Regular Expressions

Regular expressions (regex) are patterns for matching text.

### Creating RegExp

```javascript
// Literal notation
const regex1 = /hello/;
const regex2 = /hello/gi;  // With flags

// Constructor (for dynamic patterns)
const pattern = 'hello';
const regex3 = new RegExp(pattern);
const regex4 = new RegExp(pattern, 'gi');

// Flags
// g - global (find all matches)
// i - case-insensitive
// m - multiline (^ and $ match line boundaries)
// s - dotAll (. matches newlines)
// u - unicode
// y - sticky (match at exact position)
```

### Basic Patterns

```javascript
// Literal characters
/hello/.test('hello world');  // true

// Character classes
/[aeiou]/.test('hello');      // true (has vowel)
/[0-9]/.test('abc123');       // true (has digit)
/[a-zA-Z]/.test('Hello');     // true (has letter)
/[^0-9]/.test('123');         // false (no non-digits)

// Predefined classes
/\d/.test('abc123');          // true (digit)
/\D/.test('abc123');          // true (non-digit)
/\w/.test('hello_1');         // true (word char: a-zA-Z0-9_)
/\W/.test('hello!');          // true (non-word char)
/\s/.test('hello world');     // true (whitespace)
/\S/.test('   ');             // false (no non-whitespace)

// Dot (any character except newline)
/./.test('a');                // true
/.../.test('ab');             // false (needs 3 chars)
```

### Quantifiers

```javascript
// Specific counts
/a{3}/.test('aaa');           // true (exactly 3)
/a{2,4}/.test('aaa');         // true (2 to 4)
/a{2,}/.test('aaaaa');        // true (2 or more)

// Common quantifiers
/a*/.test('');                // true (0 or more)
/a+/.test('');                // false (1 or more)
/a?/.test('');                // true (0 or 1)

// Greedy vs lazy
'aaa'.match(/a+/);            // ['aaa'] (greedy - as many as possible)
'aaa'.match(/a+?/);           // ['a'] (lazy - as few as possible)
```

### Anchors and Boundaries

```javascript
// Start and end
/^hello/.test('hello world');  // true (starts with)
/world$/.test('hello world');  // true (ends with)
/^hello$/.test('hello');       // true (exact match)

// Word boundaries
/\bword\b/.test('a word here');  // true
/\bword\b/.test('swordfish');    // false

// Multiline mode
const text = 'line1\nline2\nline3';
text.match(/^line/gm);  // ['line', 'line', 'line']
```

### Groups and Alternation

```javascript
// Groups
const match = 'hello world'.match(/(hello) (world)/);
console.log(match[0]);  // 'hello world' (full match)
console.log(match[1]);  // 'hello' (group 1)
console.log(match[2]);  // 'world' (group 2)

// Non-capturing groups
const match2 = 'hello world'.match(/(?:hello) (world)/);
console.log(match2[1]);  // 'world' (only captured group)

// Named groups
const match3 = 'hello world'.match(/(?<greeting>hello) (?<subject>world)/);
console.log(match3.groups.greeting);  // 'hello'
console.log(match3.groups.subject);   // 'world'

// Alternation
/cat|dog/.test('I have a cat');  // true
/cat|dog/.test('I have a dog');  // true
/(cat|dog)s?/.test('cats');      // true
```

### Lookahead and Lookbehind

```javascript
// Positive lookahead (?=...)
/hello(?= world)/.test('hello world');  // true
/hello(?= world)/.test('hello there');  // false

// Negative lookahead (?!...)
/hello(?! world)/.test('hello there');  // true

// Positive lookbehind (?<=...)
/(?<=hello )world/.test('hello world');  // true

// Negative lookbehind (?<!...)
/(?<!hello )world/.test('goodbye world');  // true
```

---

## RegExp Methods

### test()

```javascript
// Returns boolean
const regex = /\d+/;
console.log(regex.test('abc123'));  // true
console.log(regex.test('abcdef'));  // false

// With global flag (stateful!)
const globalRegex = /a/g;
console.log(globalRegex.test('abab'));  // true
console.log(globalRegex.test('abab'));  // true
console.log(globalRegex.test('abab'));  // false (past end)
console.log(globalRegex.test('abab'));  // true (resets)
```

### exec()

```javascript
// Returns match array or null
const regex = /(\w+)@(\w+)\.(\w+)/;
const result = regex.exec('email@example.com');

console.log(result[0]);  // 'email@example.com'
console.log(result[1]);  // 'email'
console.log(result[2]);  // 'example'
console.log(result[3]);  // 'com'
console.log(result.index);   // 0
console.log(result.input);   // 'email@example.com'

// Iterating with global flag
const globalRegex = /\d+/g;
const str = 'a1b2c3';
let match;
while ((match = globalRegex.exec(str)) !== null) {
    console.log(`Found ${match[0]} at ${match.index}`);
}
// Found 1 at 1
// Found 2 at 3
// Found 3 at 5
```

---

## String Methods with RegExp

### match()

```javascript
const str = 'The year 2024 and 2025';

// Without global flag - returns first match with groups
const match1 = str.match(/\d+/);
console.log(match1);  // ['2024', index: 9, input: '...']

// With global flag - returns all matches (no groups)
const match2 = str.match(/\d+/g);
console.log(match2);  // ['2024', '2025']

// No match
const match3 = str.match(/xyz/);
console.log(match3);  // null
```

### matchAll()

```javascript
// Returns iterator with full match info
const str = 'test1 test2 test3';
const matches = str.matchAll(/test(\d)/g);

for (const match of matches) {
    console.log(match[0], match[1], match.index);
}
// test1 1 0
// test2 2 6
// test3 3 12

// Convert to array
const allMatches = [...str.matchAll(/test(\d)/g)];
```

### replace() and replaceAll()

```javascript
const str = 'Hello, World!';

// Simple replacement
console.log(str.replace('World', 'JavaScript'));
// 'Hello, JavaScript!'

// With regex
console.log(str.replace(/world/i, 'JavaScript'));
// 'Hello, JavaScript!'

// Global replacement
const str2 = 'one two one two';
console.log(str2.replace(/one/g, '1'));  // '1 two 1 two'
console.log(str2.replaceAll('one', '1')); // '1 two 1 two'

// Using captured groups
const name = 'John Smith';
console.log(name.replace(/(\w+) (\w+)/, '$2, $1'));
// 'Smith, John'

// Named groups
console.log(name.replace(/(?<first>\w+) (?<last>\w+)/, '$<last>, $<first>'));
// 'Smith, John'

// Replacement function
const prices = 'Item1: $10, Item2: $25';
const result = prices.replace(/\$(\d+)/g, (match, amount) => {
    return '$' + (parseInt(amount) * 1.1).toFixed(2);
});
console.log(result);  // 'Item1: $11.00, Item2: $27.50'
```

### split()

```javascript
// Split with regex
const str = 'one1two2three3four';
console.log(str.split(/\d/));
// ['one', 'two', 'three', 'four']

// Keep the delimiter (capture group)
console.log(str.split(/(\d)/));
// ['one', '1', 'two', '2', 'three', '3', 'four']

// Multiple delimiters
const csv = 'a,b;c|d';
console.log(csv.split(/[,;|]/));
// ['a', 'b', 'c', 'd']
```

---

## Practical RegExp Examples

### Validation

```javascript
// Email (simplified)
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
console.log(emailRegex.test('user@example.com'));  // true

// Phone (US)
const phoneRegex = /^\(?(\d{3})\)?[-.\s]?(\d{3})[-.\s]?(\d{4})$/;
console.log(phoneRegex.test('(123) 456-7890'));  // true
console.log(phoneRegex.test('123-456-7890'));    // true

// URL
const urlRegex = /^https?:\/\/[\w.-]+\.[a-z]{2,}(\/\S*)?$/i;
console.log(urlRegex.test('https://example.com/path'));  // true

// Password strength
const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
// At least: 1 lowercase, 1 uppercase, 1 digit, 1 special, 8+ chars
```

### Parsing

```javascript
// Extract URLs from text
const text = 'Visit https://example.com and http://test.org';
const urls = text.match(/https?:\/\/[^\s]+/g);
console.log(urls);  // ['https://example.com', 'http://test.org']

// Parse query string
function parseQueryString(qs) {
    const params = {};
    const regex = /([^&=]+)=([^&]*)/g;
    let match;
    while ((match = regex.exec(qs)) !== null) {
        params[decodeURIComponent(match[1])] = decodeURIComponent(match[2]);
    }
    return params;
}
console.log(parseQueryString('name=John&age=30'));
// { name: 'John', age: '30' }

// Extract hashtags
const post = 'Learning #JavaScript and #RegEx today!';
const hashtags = post.match(/#\w+/g);
console.log(hashtags);  // ['#JavaScript', '#RegEx']
```

### Transformation

```javascript
// CamelCase to kebab-case
function toKebabCase(str) {
    return str.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
}
console.log(toKebabCase('camelCaseString'));  // 'camel-case-string'

// Escape HTML
function escapeHtml(str) {
    const escapes = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    };
    return str.replace(/[&<>"']/g, char => escapes[char]);
}

// Trim multiple spaces
const messy = 'too    many     spaces';
console.log(messy.replace(/\s+/g, ' '));  // 'too many spaces'

// Capitalize words
function titleCase(str) {
    return str.replace(/\b\w/g, char => char.toUpperCase());
}
console.log(titleCase('hello world'));  // 'Hello World'
```

---

## Summary

Strings:
- Immutable sequences of characters
- Template literals for interpolation and multi-line
- Rich set of methods for searching, extracting, transforming

Regular Expressions:
- Patterns for matching text
- Character classes, quantifiers, anchors
- Groups for capturing and backreferences
- Lookahead/lookbehind for complex matching

Key methods:
- `test()` - boolean match check
- `exec()`, `match()`, `matchAll()` - find matches
- `replace()`, `replaceAll()` - transform text
- `split()` - break into parts

---

## Questions to Think About

1. **When should you use template literals vs concatenation?**

Template literals are cleaner for interpolation and multi-line strings. Use concatenation only when building strings in loops or when you don't need interpolation. Tagged templates are powerful for DSLs and escaping.

2. **Why are regular expressions sometimes called "write-only"?**

Complex regex can be hard to read and maintain. Use comments (verbose mode), named groups, and break complex patterns into parts. Consider if a simpler string method would work.

3. **What's the difference between `match()` with and without the global flag?**

Without `g`, `match()` returns detailed info about the first match (groups, index). With `g`, it returns an array of all matches but loses group info. Use `matchAll()` for both.

4. **When would you use lookahead/lookbehind?**

When you need to match based on context without including that context in the match. Common for password validation, parsing balanced delimiters, or conditional replacements.

5. **How do you avoid catastrophic backtracking?**

Avoid nested quantifiers (`(a+)+`), use possessive quantifiers or atomic groups when available, and prefer more specific patterns over catch-all ones like `.*`.

---

*Next: Part 9 - Error Handling, where we explore try/catch, custom errors, and error handling patterns.*
