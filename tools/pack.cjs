// One inliner for the tracked download and local builds. No timestamps or Git dependency.
const { createHash } = require('node:crypto');
const { existsSync, readFileSync, mkdirSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const root = resolve(__dirname, '..');
const read = (file) => readFileSync(resolve(root, file), 'utf8');
const sha256 = (text) => createHash('sha256').update(text).digest('hex');

function pack(source = read) {
  const load = (file) => source(file).replace(/\r\n?/g, '\n');
  const { version } = JSON.parse(load('package.json'));
  if (!/^\d+\.\d+\.\d+(?:[-+][\w.+-]+)?$/.test(version)) throw new Error('Invalid package version');
  const marker = '<!-- portable-build -->';
  const page = load('index.html');
  if (page.split(marker).length !== 2) throw new Error('Expected one build marker in Help');

  function inline(tag, file) {
    const body = load(file);
    if (body.toLowerCase().includes('</' + tag)) throw new Error('Unsafe closing tag in ' + file);
    return '<' + tag + '>\n' + body + '</' + tag + '>';
  }
  const bundled = page
    .replace(/<link rel="stylesheet" href="(src\/[\w.-]+\.css)"\s*\/?>/g, (_, file) => inline('style', file))
    .replace(/<script src="(src\/[\w.-]+\.js)"><\/script>/g, (_, file) => inline('script', file));
  if (/<(?:script|img|iframe)\b[^>]*\bsrc\s*=|<link\b[^>]*\bstylesheet\b/i.test(bundled) ||
      !bundled.includes('<style>') || !bundled.includes('window.Theatre')) {
    throw new Error('Check the local asset list before packing.');
  }
  // This short label identifies the inlined sources, not the final file checksum.
  const label = 'Portable v' + version + ' · build ' + sha256(bundled).slice(0, 12);
  const html = bundled.replace(marker, '<p class="fine" id="portable-build">' + label + '</p>');
  return {
    'dist/Umbra-Loom.html': html,
    'dist/Umbra-Loom.sha256': sha256(html) + '  Umbra-Loom.html\n',
  };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 1 || args[0] !== '--check')) {
    throw new Error('Usage: node tools/pack.cjs [--check]');
  }
  const files = pack();
  if (!args.length) mkdirSync(resolve(root, 'dist'), { recursive: true });
  for (const [file, contents] of Object.entries(files)) {
    const path = resolve(root, file);
    if (!args.length) {
      writeFileSync(path, contents);
      console.log('Packed ' + file);
    } else if (!existsSync(path) || !readFileSync(path).equals(Buffer.from(contents))) {
      console.error(file + ' is missing or out of date. Run node tools/pack.cjs');
      process.exitCode = 1;
    } else {
      console.log('Verified ' + file);
    }
  }
}

module.exports = { pack };
