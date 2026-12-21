/**
 * pwa/build-pwa.js — Builds the standalone iPhone/Web PWA bundle for GitHub Pages
 * Outputs everything into pwa-dist/ with manifest, Apple touch icon, service worker,
 * and injected GAS_WEB_APP_URL (from env GAS_URL).
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const idxPath = path.join(root, 'src', 'Index.html');
const cssPath = path.join(root, 'src', 'Styles.html');
const jsPath  = path.join(root, 'src', 'AppJs.html');
const outDir  = path.join(root, 'pwa-dist');

const idx = fs.readFileSync(idxPath, 'utf8');
const css = fs.readFileSync(cssPath, 'utf8');
const js  = fs.readFileSync(jsPath, 'utf8');

const reStyles = new RegExp("<\\?!=\\s*include\\(['\"]Styles['\"]\\);\\s*\\?>");
const reAppJs  = new RegExp("<\\?!=\\s*include\\(['\"]AppJs['\"]\\);\\s*\\?>");

if (!reStyles.test(idx)) throw new Error('Styles include tag not found in src/Index.html');
if (!reAppJs.test(idx))  throw new Error('AppJs include tag not found in src/Index.html');

const pwaHeadTags = [
  '  <link rel="manifest" href="./manifest.json">',
  '  <link rel="apple-touch-icon" sizes="180x180" href="./apple-touch-icon.png">',
  '  <link rel="icon" type="image/png" sizes="192x192" href="./icon-192.png">',
  '  <script>if("serviceWorker" in navigator){window.addEventListener("load",function(){navigator.serviceWorker.register("./sw.js").catch(function(){});});}</script>'
].join('\n');

let bundled = idx
  .replace('<!-- __BETE_PAWLOS_PWA_HEAD__ -->', () => pwaHeadTags)
  .replace(reStyles, () => css)
  .replace(reAppJs, () => js);

const gasUrl = (process.env.GAS_URL || '').trim();
if (gasUrl) {
  if (!bundled.includes('__BETE_PAWLOS_API_URL__')) {
    throw new Error('Could not find __BETE_PAWLOS_API_URL__ placeholder');
  }
  bundled = bundled.replace('__BETE_PAWLOS_API_URL__', () => gasUrl);
  console.log('Injected GAS_WEB_APP_URL into iPhone PWA successfully.');
} else {
  console.log('WARNING: GAS_URL env not set; users can configure via 5-tap admin shortcut.');
}

if (bundled.includes('<?!=')) throw new Error('Unresolved GAS include tag left in PWA HTML!');
if (!bundled.includes('<style>') || !bundled.includes('<script>')) throw new Error('CSS/JS missing in PWA HTML!');

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'index.html'), bundled, 'utf8');
fs.writeFileSync(path.join(outDir, '.nojekyll'), '', 'utf8');

const assets = ['manifest.json', 'sw.js', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'];
for (const fn of assets) {
  fs.copyFileSync(path.join(__dirname, fn), path.join(outDir, fn));
}

console.log('SUCCESS: Built iPhone PWA in pwa-dist/ (' + Buffer.byteLength(bundled, 'utf8') + ' bytes)');
