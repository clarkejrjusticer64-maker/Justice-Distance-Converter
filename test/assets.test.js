'use strict';

/*
 * Guards for the self-hosted assets: a missing file or a misspelled / Pro-only
 * Font Awesome icon fails silently in a browser (blank square), so check here.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const html = read('index.html');
const appJs = read('assets/js/app.js');

test('every local stylesheet and script referenced by index.html exists', () => {
    const refs = [...html.matchAll(/<(?:link|script)\b[^>]*?(?:href|src)="([^"]+)"/g)]
        .map((match) => match[1])
        .filter((url) => !/^(?:[a-z]+:|\/\/|data:)/i.test(url));
    assert.ok(refs.length >= 4, `expected local references, found ${refs.length}`);
    for (const ref of refs) {
        assert.ok(fs.existsSync(path.join(ROOT, ref)), `index.html references missing file: ${ref}`);
    }
});

test('index.html no longer loads Tailwind or Font Awesome from a CDN', () => {
    assert.doesNotMatch(html, /cdn\.tailwindcss\.com/);
    assert.doesNotMatch(html, /cdnjs\.cloudflare\.com/);
    assert.doesNotMatch(html, /tailwind\.config/);
});

test('every Font Awesome icon used by the page exists in the vendored free build', () => {
    const css = read('assets/vendor/fontawesome/css/all.min.css');
    const used = new Set(
        [...(html + appJs).matchAll(/\bfa-[a-z0-9]+(?:-[a-z0-9]+)*\b/g)].map((match) => match[0])
    );
    assert.ok(used.size > 10, 'expected the page to use icons');
    const missing = [...used].filter((cls) => !new RegExp(`\\.${cls}(?![\\w-])`).test(css));
    assert.deepEqual(missing, [], `icons missing from Font Awesome Free (Pro-only or misspelled): ${missing}`);
});

test('every webfont the vendored Font Awesome CSS loads exists on disk', () => {
    const dir = 'assets/vendor/fontawesome/css';
    const css = read(`${dir}/all.min.css`);
    // The .ttf entries are only fallbacks for browsers without woff2 and are intentionally not vendored.
    const fonts = [...css.matchAll(/url\(([^)]+\.woff2)\)/g)].map((match) => match[1].replace(/["']/g, ''));
    assert.ok(fonts.length >= 3);
    const used = new Set(['fa-solid-900.woff2', 'fa-regular-400.woff2', 'fa-brands-400.woff2']);
    for (const font of fonts.filter((url) => used.has(path.basename(url)))) {
        assert.ok(fs.existsSync(path.join(ROOT, dir, font)), `missing webfont: ${font}`);
    }
});

test('the Font Awesome license notice ships with the vendored files', () => {
    assert.match(read('assets/vendor/fontawesome/LICENSE.txt'), /Font Awesome Free License/);
});

test('compiled stylesheet contains the classes the page and the scripts use', () => {
    const css = read('assets/css/styles.css');
    const sample = [
        '.dark\\:bg-slate-950', '.sm\\:inline', '.hidden', '.rotate-180', '.translate-y-2',
        '.opacity-0', '.bg-emerald-600', '.glass-panel', '.custom-scrollbar::-webkit-scrollbar'
    ];
    for (const selector of sample) {
        assert.ok(css.includes(selector), `compiled CSS is missing ${selector}; run npm run build:css`);
    }
});
