// Self-check: node --experimental-strip-types src/lib/diff/read.check.ts
import assert from 'node:assert';
import { docxParagraphs } from './read.ts';

assert.deepEqual(
  docxParagraphs('<w:body><w:p><w:r><w:t>Hello</w:t></w:r><w:r><w:t xml:space="preserve"> world</w:t></w:r></w:p><w:p><w:r><w:t>Two</w:t></w:r></w:p></w:body>'),
  ['Hello world', 'Two'],
);
assert.deepEqual(docxParagraphs('<w:p><w:r><w:t>a</w:t><w:tab/><w:t>b &amp; c</w:t></w:r></w:p><w:p/>'), ['a\tb & c']);
console.log('read ok');
