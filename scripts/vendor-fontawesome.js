'use strict';

/*
 * Copies the parts of the Font Awesome Free npm package that the site uses into
 * assets/vendor/fontawesome/, so the page does not depend on a third-party CDN.
 *
 *   npm run vendor
 *
 * CI re-runs this and fails if the committed copy differs, so the vendored files
 * always match the version pinned in package-lock.json.
 */

const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const source = path.dirname(require.resolve('@fortawesome/fontawesome-free/package.json'));
const target = path.join(root, 'assets', 'vendor', 'fontawesome');

const files = [
    ['css/all.min.css', 'css/all.min.css'],
    ['webfonts/fa-solid-900.woff2', 'webfonts/fa-solid-900.woff2'],
    ['webfonts/fa-regular-400.woff2', 'webfonts/fa-regular-400.woff2'],
    ['webfonts/fa-brands-400.woff2', 'webfonts/fa-brands-400.woff2'],
    // CC BY 4.0 (icons) and SIL OFL 1.1 (fonts) require this notice to travel with the files.
    ['LICENSE.txt', 'LICENSE.txt']
];

fs.rmSync(target, { recursive: true, force: true });
for (const [from, to] of files) {
    const destination = path.join(target, to);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(path.join(source, from), destination);
}

const { version } = require('@fortawesome/fontawesome-free/package.json');
console.log(`Vendored Font Awesome Free ${version} into ${path.relative(root, target)}`);
