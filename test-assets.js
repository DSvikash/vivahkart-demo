// Fails if any photo id or img/ path referenced by the app has no file in img/.
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = __dirname;
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const sources = ['js/data.js', 'js/app.js', 'css/styles.css', 'index.html'];

const missing = new Set();
let checked = 0;
for (const rel of sources) {
  // Drop end-of-line comments ("// ...") so documented examples don't count.
  const src = read(rel).split('\n').map(l => l.replace(/\s\/\/\s.*$/, '')).join('\n');
  for (const [id] of src.matchAll(/photo-\d{9,}-[0-9a-f]{6,}/g)) {
    checked++;
    if (!fs.existsSync(path.join(root, 'img', id + '.jpg'))) missing.add(`${rel}: img/${id}.jpg`);
  }
  for (const [, p] of src.matchAll(/(?:\.\.\/)?(img\/[\w./-]+\.(?:jpg|jpeg|png|svg|webp))/g)) {
    checked++;
    if (!fs.existsSync(path.join(root, p))) missing.add(`${rel}: ${p}`);
  }
}

console.log(`Checked ${checked} image references in ${sources.join(', ')}`);
assert.strictEqual(missing.size, 0, `Missing image files:\n  ${[...missing].join('\n  ')}`);
console.log('PASS every referenced image exists in img/');
