// Builds index.html (the homepage) for young-tak.github.io.
//
//   tools/template.html                  page structure and all research copy (edit this)
//   tools/source/profile-sections.html   Publications, Background, Service, Patents markup (edit this)
//   research/index.html                  click-through story; its SVG scenes are reused as homepage figures
//   index.html                           GENERATED. Do not edit by hand.
//
// Usage: node tools/build.js
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');

let html = read('tools/template.html');
const sections = read('tools/source/profile-sections.html');
const story = read('research/index.html');

// 1. Story figures, keyed by data-scene (<!--SVG:name--> in the template).
html = html.replace(/<!--SVG:([a-z]+)-->/g, (_, scene) => {
  const re = new RegExp('<svg class="story-scene" data-scene="' + scene + '"[\\s\\S]*?</svg>');
  const match = story.match(re);
  if (!match) throw new Error('Scene not found: ' + scene);
  // Lighter line and type weights than the click-through story: at this larger size the original
  // strokes read as heavy. Fine lines stay as they are, emphasis keeps its rank, and the wide strokes
  // used for masks and text halos (7 and up) are left alone.
  const thin = w => (w <= 1.2 || w >= 7 ? w : +(1.2 + (w - 1.2) * 0.42).toFixed(2));
  const light = w => (w >= 550 ? 500 : w >= 500 ? 460 : w);
  return match[0]
    .replace(/\.\.\/assets\//g, 'assets/')
    .replace(/stroke-width="([\d.]+)"/g, (_, w) => 'stroke-width="' + thin(Number(w)) + '"')
    .replace(/font-weight="(\d+)"/g, (_, w) => 'font-weight="' + light(Number(w)) + '"');
});

// 2. Publications → patents.
if (!html.includes('<!--SECTIONS-->')) throw new Error('<!--SECTIONS--> marker missing in template');
html = html.replace('<!--SECTIONS-->', () => sections);

// 3. Ruler ticks for the hero decision scale: every 0.02 (minor) and every 0.1 (major) on a 0–1000 scale.
let minor = '', major = '';
for (let i = 0; i <= 50; i++) {
  const x = i * 20;
  if (i % 5 === 0) major += `M${x} ${i % 25 === 0 ? 0 : 16}V40`;
  else minor += `M${x} 28V40`;
}
html = html.replace('<!--TICKS-MINOR-->', minor).replace('<!--TICKS-MAJOR-->', major);

if (!html.includes('analytics.js')) throw new Error('analytics.js tag missing: visit tracking would stop');
fs.writeFileSync(path.join(root, 'index.html'), html);
console.log('Wrote index.html', (html.length / 1024).toFixed(1) + ' KB');
