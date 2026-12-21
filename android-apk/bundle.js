/**
 * android-apk/bundle.js — Bulletproof bundler for Bete Pawlos Android APK (v7.6)
 * Combines src/Index.html + src/Styles.html + src/AppJs.html into android-apk/www/index.html
 * and injects GAS_WEB_APP_URL if provided. Fails loudly if CSS or JS is missing.
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const idxPath = path.join(root, 'src', 'Index.html');
const cssPath = path.join(root, 'src', 'Styles.html');
const jsPath  = path.join(root, 'src', 'AppJs.html');
const outDir  = path.join(__dirname, 'www');
const outPath = path.join(outDir, 'index.html');

const idx = fs.readFileSync(idxPath, 'utf8');
const css = fs.readFileSync(cssPath, 'utf8');
const js  = fs.readFileSync(jsPath, 'utf8');

const reStyles = /<\?!=\s*include\(['"]Styles['"]\);\s*\?>/;
const reAppJs  = /<\?!=\s*include\(['"]AppJs['"]\);\s*\?>/;

if (!reStyles.test(idx)) {
  throw new Error('Could not find Styles include tag in src/Index.html');
}
if (!reAppJs.test(idx)) {
  throw new Error('Could not find AppJs include tag in src/Index.html');
}

let bundled = idx
  .replace(reStyles, () => css)
  .replace(reAppJs, () => js);

const gasUrl = (process.env.GAS_URL || '').trim();
if (gasUrl) {
  if (!bundled.includes('__BETE_PAWLOS_API_URL__')) {
    throw new Error('Could not find __BETE_PAWLOS_API_URL__ placeholder');
  }
  bundled = bundled.replace('__BETE_PAWLOS_API_URL__', () => gasUrl);
  console.log('Injected GAS_WEB_APP_URL into APK successfully.');
} else {
  console.log('No GAS_URL env set; users can enter URL in-app.');
}

// Hard verification checks so a broken/unstyled APK can NEVER be released
if (bundled.includes('<?!=')) {
  throw new Error('Unresolved GAS include tag left in bundled HTML!');
}
if (!bundled.includes('<style>') || !bundled.includes('</style>')) {
  throw new Error('Styles missing in bundled HTML!');
}
if (!bundled.includes('<script>') || !bundled.includes('</script>')) {
  throw new Error('AppJs script missing in bundled HTML!');
}
const byteLen = Buffer.byteLength(bundled, 'utf8');
if (byteLen < 200000) {
  throw new Error('Bundled HTML unexpectedly small: ' + byteLen + ' bytes');
}

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outPath, bundled, 'utf8');
console.log('SUCCESS: Bundled android-apk/www/index.html (' + byteLen + ' bytes)');
