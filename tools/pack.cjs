/* Optional: combine the local styles and scripts into one portable HTML file. */
const { readFileSync, mkdirSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const root = resolve(__dirname, '..');
const read = (file) => readFileSync(resolve(root, file), 'utf8');
const page = read('index.html')
  .replace(
    /<link rel="stylesheet" href="(src\/[a-z]+\.css)"\s*\/?>/g,
    (_, file) => '<style>\n' + read(file) + '</style>'
  )
  .replace(
    /<script src="(src\/[a-z]+\.js)"><\/script>/g,
    (_, file) => '<script>\n' + read(file) + '</script>'
  );
if (page.includes('"src/') || !page.includes('window.Theatre')) {
  throw new Error('Check the local asset list before packing.');
}
mkdirSync(resolve(root, 'dist'), { recursive: true });
writeFileSync(resolve(root, 'dist/Umbra-Loom.html'), page);
console.log('Packed dist/Umbra-Loom.html');
