'use strict';

/*
 * DOM-level tests: the real index.html and the real scripts run inside jsdom.
 * Network resources (Tailwind, Font Awesome, Google Fonts) are never fetched.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, ResourceLoader, VirtualConsole } = require('jsdom');
const JDC = require('../assets/js/converter.js');

const ROOT = path.join(__dirname, '..');
const ORIGIN = 'http://localhost/';

// Serve local files for http://localhost/..., skip every other URL.
class LocalOnlyLoader extends ResourceLoader {
    fetch(url) {
        if (!url.startsWith(ORIGIN)) return null;
        const file = path.join(ROOT, decodeURIComponent(url.slice(ORIGIN.length).split(/[?#]/)[0]));
        return Promise.resolve(fs.readFileSync(file));
    }
}

async function loadApp({ storage = {}, confirmResult = true } = {}) {
    const errors = [];
    const virtualConsole = new VirtualConsole();
    virtualConsole.on('jsdomError', (error) => errors.push(error));

    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const dom = new JSDOM(html, {
        url: ORIGIN,
        runScripts: 'dangerously',
        resources: new LocalOnlyLoader(),
        pretendToBeVisual: true,
        virtualConsole,
        beforeParse(window) {
            for (const [key, value] of Object.entries(storage)) window.localStorage.setItem(key, value);
            window.confirm = () => confirmResult;
            window.matchMedia = window.matchMedia || (() => ({ matches: false }));
        }
    });

    if (dom.window.document.readyState !== 'complete') {
        await new Promise((resolve) => dom.window.addEventListener('load', resolve));
    }
    const { window } = dom;
    const $ = (id) => window.document.getElementById(id);
    const type = (id, value) => {
        $(id).value = value;
        $(id).dispatchEvent(new window.Event('input', { bubbles: true }));
    };
    const choose = (id, value) => {
        $(id).value = value;
        $(id).dispatchEvent(new window.Event('change', { bubbles: true }));
    };
    const terminalText = () => $('terminalScreen').textContent;
    const terminalSend = (value) => {
        $('terminalInput').value = value;
        window.submitTerminalInput();
    };
    return { dom, window, errors, $, type, choose, terminalText, terminalSend };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('page loads without script errors and renders the default conversion', async () => {
    const app = await loadApp();
    assert.deepEqual(app.errors.map(String), []);
    assert.equal(app.$('fromValue').value, '1');
    assert.equal(app.$('toValue').value, '1000');
    assert.equal(app.$('formulaText').textContent, 'Formula: 1 km = 1000 m');
    assert.equal(app.$('eqMi').textContent, '0.621371 mi');
    assert.equal(app.$('eqFt').textContent, '3280.839895 ft');
    app.window.close();
});

test('unit dropdowns match the converter module exactly', async () => {
    const app = await loadApp();
    for (const id of ['fromUnit', 'toUnit']) {
        const options = [...app.$(id).options].map((o) => [o.value, o.textContent.trim()]);
        assert.deepEqual(options, Object.entries(JDC.UNIT_LABELS), `${id} options differ`);
    }
    app.window.close();
});

test('typing in either field converts to the other', async () => {
    const app = await loadApp();
    app.choose('fromUnit', 'mi');
    app.choose('toUnit', 'km');
    app.type('fromValue', '5');
    assert.equal(app.$('toValue').value, '8.04672');
    assert.equal(app.$('breakdownEq').textContent, '5 mi × 1.609344 = 8.04672 km');

    app.type('toValue', '1.609344');
    assert.equal(app.$('fromValue').value, '1');
    app.window.close();
});

test('clearing the input clears the result and the equivalents', async () => {
    const app = await loadApp();
    app.type('fromValue', '');
    assert.equal(app.$('toValue').value, '');
    assert.equal(app.$('eqKm').textContent, '0 km');
    app.window.close();
});

test('swap exchanges units; presets and reset work', async () => {
    const app = await loadApp();
    app.window.triggerSwapAnimation();
    assert.equal(app.$('fromUnit').value, 'm');
    assert.equal(app.$('toUnit').value, 'km');
    assert.equal(app.$('toValue').value, '0.001');

    app.window.applyPreset(42.195, 'km');
    assert.equal(app.$('toValue').value, '42195');

    app.window.resetValues();
    assert.equal(app.$('fromValue').value, '1');
    assert.equal(app.$('toValue').value, '1000');
    app.window.close();
});

test('tab switching shows one panel and marks the active button', async () => {
    const app = await loadApp();
    app.window.switchTab('history');
    assert.equal(app.$('tabHistory').classList.contains('hidden'), false);
    assert.equal(app.$('tabDashboard').classList.contains('hidden'), true);
    assert.equal(app.$('tabBtnHistory').getAttribute('aria-current'), 'page');
    assert.equal(app.$('tabBtnDashboard').hasAttribute('aria-current'), false);
    app.window.close();
});

test('history: save, persist, escape HTML, copy button label, clear', async () => {
    const app = await loadApp();
    app.window.saveCurrentToHistory();
    const rows = () => app.$('historyTableBody').querySelectorAll('tr');
    assert.equal(rows().length, 1);
    assert.equal(rows()[0].cells[1].textContent, '1 km');
    assert.equal(rows()[0].cells[2].textContent, '1000 m');
    assert.equal(app.$('emptyHistoryMsg').classList.contains('hidden'), true);

    const stored = JSON.parse(app.window.localStorage.getItem('jdc.history'));
    assert.equal(stored.length, 1);

    // Hostile text must be rendered as text, never as markup.
    app.window.saveHistoryItem('<img src=x onerror="window.pwned=1">', '"><script>1</script>', 'f');
    assert.equal(app.$('historyTableBody').querySelector('img'), null);
    assert.equal(app.$('historyTableBody').querySelector('script'), null);
    assert.equal(app.window.pwned, undefined);
    assert.match(rows()[0].cells[1].textContent, /<img src=x/);
    assert.match(rows()[0].querySelector('button').getAttribute('aria-label'), /^Copy /);

    app.window.clearHistory();
    assert.equal(rows().length, 0);
    assert.equal(app.window.localStorage.getItem('jdc.history'), '[]');
    assert.equal(app.$('emptyHistoryMsg').classList.contains('hidden'), false);
    app.window.close();
});

test('history is restored on reload and corrupt storage is ignored', async () => {
    const good = JSON.stringify([{ ts: 1, original: '1 km', converted: '1000 m', formula: 'f' }]);
    const restored = await loadApp({ storage: { 'jdc.history': good } });
    assert.equal(restored.$('historyTableBody').querySelectorAll('tr').length, 1);
    restored.window.close();

    for (const bad of ['not json', '{"a":1}', '[1,2,3]', '[{"ts":"x"}]']) {
        const app = await loadApp({ storage: { 'jdc.history': bad } });
        assert.deepEqual(app.errors.map(String), [], `errors for ${bad}`);
        assert.equal(app.$('historyTableBody').querySelectorAll('tr').length, 0, `rows for ${bad}`);
        app.window.close();
    }
});

test('empty values cannot be saved to history', async () => {
    const app = await loadApp();
    app.type('fromValue', '');
    app.window.saveCurrentToHistory();
    assert.equal(app.$('historyTableBody').querySelectorAll('tr').length, 0);
    app.window.close();
});

test('clear history is cancelled when the user declines the confirmation', async () => {
    const app = await loadApp({ confirmResult: false });
    app.window.saveCurrentToHistory();
    app.window.clearHistory();
    assert.equal(app.$('historyTableBody').querySelectorAll('tr').length, 1);
    app.window.close();
});

test('history is capped at 100 entries', async () => {
    const app = await loadApp();
    for (let i = 0; i < 105; i++) app.window.saveHistoryItem(`${i} m`, `${i} m`, 'f');
    assert.equal(app.$('historyTableBody').querySelectorAll('tr').length, 100);
    assert.equal(JSON.parse(app.window.localStorage.getItem('jdc.history')).length, 100);
    app.window.close();
});

test('CSV export builds a quoted file and revokes the object URL', async () => {
    const app = await loadApp();
    const { window } = app;
    let blob;
    let downloadName;
    window.URL.createObjectURL = (b) => { blob = b; return 'blob:test'; };
    window.URL.revokeObjectURL = () => {};
    window.HTMLAnchorElement.prototype.click = function click() { downloadName = this.download; };

    window.exportHistoryCSV();
    assert.equal(blob, undefined, 'empty history must not export');

    window.saveHistoryItem('1 km', '1000 m', '1 km = 1000 m');
    window.exportHistoryCSV();
    const text = await new Promise((resolve) => {
        const reader = new window.FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsText(blob);
    });
    assert.match(downloadName, /^justice_distance_history_\d+\.csv$/);
    assert.match(text, /^Timestamp,Original,Converted,Formula\r\n"\d{4}-\d\d-\d\dT/);
    assert.match(text, /,"1 km","1000 m","1 km = 1000 m"\r\n$/);
    window.close();
});

test('CLI: km to meters, then Enter on an empty line restarts', async () => {
    const app = await loadApp();
    app.window.switchTab('terminal');
    assert.match(app.terminalText(), /Welcome! I'm Justice\./);
    assert.match(app.terminalText(), /preferred Conversion Type/);

    app.terminalSend('1');
    assert.match(app.terminalText(), /Enter Distance In Kilometers:/);
    app.terminalSend('2.5');
    assert.match(app.terminalText(), /Distance In Meters is: 2500/);
    assert.equal(app.$('historyTableBody').rows[0].cells[2].textContent, '2500 m');

    // Pressing Enter on an empty line must restart (it was silently ignored before).
    app.terminalSend('');
    assert.doesNotMatch(app.terminalText(), /Distance In Meters is/);
    assert.match(app.terminalText(), /Enter Your preferred Conversion Type/);
    app.window.close();
});

test('CLI: meters to km has no floating-point noise', async () => {
    const app = await loadApp();
    app.window.switchTab('terminal');
    app.terminalSend('2');
    app.terminalSend('70');
    assert.match(app.terminalText(), /Distance In Kilometers = 0\.07\n?/);
    app.terminalSend('');
    app.terminalSend('2');
    app.terminalSend('0.07');
    assert.match(app.terminalText(), /Distance In Kilometers = 0\.00007(?!\d)/);
    app.window.close();
});

test('CLI: invalid input locks the prompt, then restarts once', async () => {
    const app = await loadApp();
    app.window.switchTab('terminal');
    app.terminalSend('9');
    assert.match(app.terminalText(), /Invalid Entry/);

    // Typing during the restart delay must be ignored, not processed as an answer.
    app.terminalSend('1');
    assert.doesNotMatch(app.terminalText(), /Enter Distance In Kilometers/);
    assert.doesNotMatch(app.terminalText(), /> 1/, 'input during restart must not even be echoed');
    assert.equal(app.$('terminalInput').value, '', 'input box is cleared while locked');

    await sleep(1700);
    assert.doesNotMatch(app.terminalText(), /Invalid Entry/);
    app.terminalSend('1');
    assert.match(app.terminalText(), /Enter Distance In Kilometers/);
    app.window.close();
});

test('CLI: strict numeric parsing rejects trailing garbage', async () => {
    const app = await loadApp();
    app.window.switchTab('terminal');
    app.terminalSend('1');
    app.terminalSend('12abc');
    assert.match(app.terminalText(), /Invalid numeric value/);
    assert.doesNotMatch(app.terminalText(), /Distance In Meters is/);
    app.window.close();
});

test('theme toggle flips the class, the icon state and persists the choice', async () => {
    const app = await loadApp();
    const root = app.window.document.documentElement;
    assert.equal(root.classList.contains('dark'), false);

    app.window.toggleDarkMode();
    assert.equal(root.classList.contains('dark'), true);
    assert.equal(app.$('themeToggleBtn').getAttribute('aria-pressed'), 'true');
    assert.equal(app.window.localStorage.getItem('jdc.theme'), 'dark');

    const reloaded = await loadApp({ storage: { 'jdc.theme': 'dark' } });
    assert.equal(reloaded.window.document.documentElement.classList.contains('dark'), true);
    assert.equal(reloaded.$('themeToggleBtn').getAttribute('aria-pressed'), 'true');
    app.window.close();
    reloaded.window.close();
});

test('python source accordion reports its expanded state', async () => {
    const app = await loadApp();
    assert.equal(app.$('codeToggleBtn').getAttribute('aria-expanded'), 'false');
    app.window.toggleCodeView();
    assert.equal(app.$('codeToggleBtn').getAttribute('aria-expanded'), 'true');
    assert.equal(app.$('codeViewContainer').classList.contains('hidden'), false);
    app.window.close();
});
