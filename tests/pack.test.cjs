const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { pack } = require('../tools/pack.cjs');

const source = (file) => readFileSync(resolve(__dirname, '..', file), 'utf8');
const withEdit = (path, change) => pack((file) => file === path ? change(source(file)) : source(file));
const html = 'dist/Umbra-Loom.html';
const checksum = 'dist/Umbra-Loom.sha256';

test('the published download is reproducible, even from CRLF source checkouts', () => {
  const files = pack();
  const windows = pack((file) => source(file).replace(/\r?\n/g, '\r\n'));
  assert.equal(windows[checksum], files[checksum]);
  assert.ok(windows[html] === files[html]);
  for (const file of [html, checksum]) assert.ok(source(file) === files[file], file + ' is stale');
});

test('the checksum covers the final HTML and the Help label identifies this build', () => {
  const bytes = readFileSync(resolve(__dirname, '..', html));
  const hash = createHash('sha256').update(bytes).digest('hex');
  assert.equal(source(checksum), hash + '  Umbra-Loom.html\n');
  const label = (files) => files[html].match(/id="portable-build">([^<]+)<\/p>/)[1];
  const files = pack();
  assert.ok(label(files).startsWith('Portable v' + require('../package.json').version + ' · build '));
  assert.match(label(files), /build [0-9a-f]{12}$/);
  const edited = withEdit('src/style.css', (style) => style + '\n/* another print */');
  assert.notEqual(label(edited), label(files));
  assert.notEqual(edited[checksum], files[checksum]);
});

test('the packer fails closed on unbundled assets or unsafe inline content', () => {
  assert.throws(() => withEdit('index.html', (s) => s + '<script src="other.js"></script>'), /asset list/);
  assert.throws(() => withEdit('index.html', (s) => s.replace('portable-build', 'oops')), /marker/);
  assert.throws(() => withEdit('src/app.js', (s) => s + '/* </sCrIpT> */'), /closing tag/);
  assert.throws(() => withEdit('src/style.css', (s) => s + '/* </style> */'), /closing tag/);
});
