/*
 * UI logic for Justice's Distance Converter.
 * Requires converter.js (which defines the global `JDC`) to be loaded first.
 */
'use strict';

const STORAGE_KEYS = { theme: 'jdc.theme', history: 'jdc.history' };
const HISTORY_LIMIT = 100;
const TERMINAL_RESTART_DELAY_MS = 1500;

const TAB_ACTIVE_CLASS = 'px-3 sm:px-4 py-1.5 rounded-lg transition-all duration-150 flex items-center gap-2 bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm font-semibold';
const TAB_INACTIVE_CLASS = 'px-3 sm:px-4 py-1.5 rounded-lg transition-all duration-150 flex items-center gap-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white';

let historyLog = [];

const byId = (id) => document.getElementById(id);

// ---------------------------------------------------------------------------
// Storage (localStorage can throw in private mode or when blocked)
// ---------------------------------------------------------------------------

function storageGet(key) {
    try {
        return window.localStorage.getItem(key);
    } catch (e) {
        return null;
    }
}

function storageSet(key, value) {
    try {
        window.localStorage.setItem(key, value);
    } catch (e) {
        /* storage unavailable: the app keeps working without persistence */
    }
}

// ---------------------------------------------------------------------------
// Theme (the initial class is applied by a tiny inline script in <head>)
// ---------------------------------------------------------------------------

function toggleDarkMode() {
    const isDark = document.documentElement.classList.toggle('dark');
    storageSet(STORAGE_KEYS.theme, isDark ? 'dark' : 'light');
    updateThemeIcon(isDark);
}

function updateThemeIcon(isDark) {
    byId('themeIcon').className = isDark ? 'fa-solid fa-sun text-amber-400' : 'fa-solid fa-moon text-slate-600';
    byId('themeToggleBtn').setAttribute('aria-pressed', String(isDark));
}

// ---------------------------------------------------------------------------
// Converter dashboard
// ---------------------------------------------------------------------------

function calculateConversion(direction = 'from') {
    const fromUnit = byId('fromUnit').value;
    const toUnit = byId('toUnit').value;
    const fromInput = byId('fromValue');
    const toInput = byId('toValue');

    const editingFrom = direction === 'from';
    const source = editingFrom ? fromInput : toInput;
    const target = editingFrom ? toInput : fromInput;
    const sourceUnit = editingFrom ? fromUnit : toUnit;
    const targetUnit = editingFrom ? toUnit : fromUnit;

    const sourceValue = parseFloat(source.value);
    if (Number.isNaN(sourceValue)) {
        target.value = '';
        updateBreakdown(0, fromUnit, 0, toUnit);
        updateEquivalentTable(0, fromUnit);
        return;
    }

    const targetValue = JDC.convert(sourceValue, sourceUnit, targetUnit);
    target.value = JDC.formatNumber(targetValue);

    // Use the exact numbers (not the rounded text in the inputs) for the side panels.
    const fromValue = editingFrom ? sourceValue : targetValue;
    const toValue = editingFrom ? targetValue : sourceValue;
    updateBreakdown(fromValue, fromUnit, toValue, toUnit);
    updateEquivalentTable(fromValue, fromUnit);
}

function updateBreakdown(fromValue, fromUnit, toValue, toUnit) {
    const fmt = JDC.formatNumber;
    const factor = JDC.ratio(fromUnit, toUnit);
    byId('formulaText').textContent = `Formula: 1 ${fromUnit} = ${fmt(factor)} ${toUnit}`;
    byId('breakdownEq').textContent = `${fmt(fromValue)} ${fromUnit} × ${fmt(factor)} = ${fmt(toValue)} ${toUnit}`;
    byId('breakdownSci').textContent = `${(fromValue * JDC.UNIT_TO_METERS[fromUnit]).toExponential(4)} meters`;
    byId('funFactText').textContent = JDC.FUN_FACTS[fromUnit] || `Converting ${fromUnit} to ${toUnit} using standard precision ratios.`;
}

function updateEquivalentTable(value, unit) {
    const fmt = JDC.formatNumber;
    byId('eqKm').textContent = `${fmt(JDC.convert(value, unit, 'km'))} km`;
    byId('eqM').textContent = `${fmt(JDC.convert(value, unit, 'm'))} m`;
    byId('eqMi').textContent = `${fmt(JDC.convert(value, unit, 'mi'))} mi`;
    byId('eqFt').textContent = `${fmt(JDC.convert(value, unit, 'ft'))} ft`;
}

function applyPreset(value, unit) {
    byId('fromValue').value = value;
    byId('fromUnit').value = unit;
    byId('toUnit').value = unit === 'km' ? 'm' : 'km';
    calculateConversion('from');
    showToast(`Loaded Preset: ${value} ${unit}`);
}

function triggerSwapAnimation() {
    const icon = byId('swapIcon');
    icon.classList.add('rotate-180');
    setTimeout(() => icon.classList.remove('rotate-180'), 300);

    const fromUnit = byId('fromUnit').value;
    byId('fromUnit').value = byId('toUnit').value;
    byId('toUnit').value = fromUnit;

    calculateConversion('from');
}

function resetValues() {
    byId('fromValue').value = '1';
    byId('fromUnit').value = 'km';
    byId('toUnit').value = 'm';
    calculateConversion('from');
    showToast('Reset to default values');
}

// ---------------------------------------------------------------------------
// "Justice CLI" terminal simulation
// ---------------------------------------------------------------------------

// 0 = not started, 1 = choose conversion, 2 = enter distance,
// 3 = finished (waiting to restart), -1 = restarting (input ignored)
let terminalStep = 0;
let terminalChoice = null;
let terminalRestartTimer = null;

function initTerminal() {
    clearTimeout(terminalRestartTimer);
    terminalRestartTimer = null;
    byId('terminalScreen').replaceChildren();
    terminalChoice = null;

    appendTerminalLine("Welcome! I'm Justice.", 'text-emerald-300 font-bold');
    appendTerminalLine('This Is A Simple Program Designed To Convert Distances.', 'text-slate-300');
    appendTerminalLine('These Are The Conversion Methods:', 'text-slate-300');
    appendTerminalLine('1. Kilometers To Meters.', 'text-amber-300');
    appendTerminalLine('2. Meters To Kilometers.', 'text-amber-300');
    appendTerminalLine('Enter Your preferred Conversion Type From The Above (1 or 2):', 'text-indigo-300 font-semibold mt-2');
    terminalStep = 1;
}

function scheduleTerminalRestart() {
    terminalStep = -1;
    terminalRestartTimer = setTimeout(initTerminal, TERMINAL_RESTART_DELAY_MS);
}

function appendTerminalLine(text, className = 'text-slate-300') {
    const screen = byId('terminalScreen');
    const line = document.createElement('div');
    line.className = className;
    line.textContent = text;
    screen.appendChild(line);
    screen.scrollTop = screen.scrollHeight;
}

function handleTerminalKey(event) {
    if (event.key === 'Enter') {
        submitTerminalInput();
    }
}

function submitTerminalInput() {
    const input = byId('terminalInput');
    if (terminalStep === -1) {
        input.value = '';
        return;
    }

    const value = input.value.trim();
    // An empty Enter is only meaningful on the final "press Enter to restart" prompt.
    if (!value && terminalStep !== 3) return;

    appendTerminalLine(`> ${value}`, 'text-slate-400 italic');
    input.value = '';
    processTerminalInput(value);
}

function processTerminalInput(value) {
    if (terminalStep === 1) {
        if (value === '1' || value === '2') {
            terminalChoice = Number(value);
            terminalStep = 2;
            appendTerminalLine(
                terminalChoice === 1 ? 'Enter Distance In Kilometers:' : 'Enter Distance In Meters:',
                'text-indigo-300 font-semibold'
            );
        } else {
            appendTerminalLine('You Have Made An Invalid Entry.', 'text-rose-400 font-bold');
            appendTerminalLine('Please Restart Your Calculation.', 'text-rose-400');
            appendTerminalLine('--- Restarting Terminal ---', 'text-slate-500 mt-2');
            scheduleTerminalRestart();
        }
    } else if (terminalStep === 2) {
        const distance = Number(value);
        if (!Number.isFinite(distance)) {
            appendTerminalLine('Invalid numeric value entered. Please restart.', 'text-rose-400');
            scheduleTerminalRestart();
            return;
        }

        const kmToMeters = terminalChoice === 1;
        const result = JDC.cleanFloat(kmToMeters ? distance * 1000 : distance / 1000);
        appendTerminalLine(
            kmToMeters ? `Distance In Meters is: ${result}` : `Distance In Kilometers = ${result}`,
            'text-emerald-400 font-bold text-lg my-1'
        );
        appendTerminalLine('Thank You!', 'text-emerald-300 font-bold');

        // Conversions made in the CLI also land in the history log.
        saveHistoryItem(
            kmToMeters ? `${distance} km` : `${distance} m`,
            kmToMeters ? `${result} m` : `${result} km`,
            kmToMeters ? 'km × 1000 = m' : 'm / 1000 = km'
        );

        appendTerminalLine('Press Enter or type anything to restart conversion...', 'text-slate-500 text-xs mt-3');
        terminalStep = 3;
    } else if (terminalStep === 3) {
        initTerminal();
    }
}

function restartTerminal() {
    initTerminal();
    showToast('CLI Terminal Reset');
}

function toggleCodeView() {
    const hidden = byId('codeViewContainer').classList.toggle('hidden');
    byId('codeChevron').classList.toggle('rotate-180');
    byId('codeToggleBtn').setAttribute('aria-expanded', String(!hidden));
}

// ---------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------

function isValidHistoryItem(item) {
    return Boolean(item) && typeof item === 'object'
        && Number.isFinite(item.ts)
        && typeof item.original === 'string'
        && typeof item.converted === 'string'
        && typeof item.formula === 'string';
}

function loadHistory() {
    const raw = storageGet(STORAGE_KEYS.history);
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.filter(isValidHistoryItem).slice(0, HISTORY_LIMIT) : [];
    } catch (e) {
        return [];
    }
}

function persistHistory() {
    storageSet(STORAGE_KEYS.history, JSON.stringify(historyLog));
}

function saveCurrentToHistory() {
    const fromValue = byId('fromValue').value;
    const toValue = byId('toValue').value;
    if (fromValue === '' || toValue === '') {
        showToast('Enter a value before saving', 'error');
        return;
    }

    const fromUnit = byId('fromUnit').value;
    const toUnit = byId('toUnit').value;
    saveHistoryItem(
        `${fromValue} ${fromUnit}`,
        `${toValue} ${toUnit}`,
        `1 ${fromUnit} = ${JDC.formatNumber(JDC.ratio(fromUnit, toUnit))} ${toUnit}`
    );
    showToast('Saved conversion to history!');
}

function saveHistoryItem(original, converted, formula) {
    historyLog.unshift({ ts: Date.now(), original, converted, formula });
    historyLog = historyLog.slice(0, HISTORY_LIMIT);
    persistHistory();
    renderHistoryTable();
}

function formatTimestamp(ts) {
    return new Date(ts).toLocaleString([], { dateStyle: 'medium', timeStyle: 'medium' });
}

function makeCell(text, className) {
    const cell = document.createElement('td');
    cell.className = className;
    cell.textContent = text;
    return cell;
}

function renderHistoryTable() {
    const tbody = byId('historyTableBody');
    const emptyMessage = byId('emptyHistoryMsg');
    tbody.replaceChildren();

    if (historyLog.length === 0) {
        emptyMessage.classList.remove('hidden');
        return;
    }
    emptyMessage.classList.add('hidden');

    for (const item of historyLog) {
        const row = document.createElement('tr');
        row.className = 'hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors';
        row.append(
            makeCell(formatTimestamp(item.ts), 'px-4 py-3 text-slate-600 dark:text-slate-400 font-mono text-xs'),
            makeCell(item.original, 'px-4 py-3 font-medium text-slate-800 dark:text-slate-200'),
            makeCell(item.converted, 'px-4 py-3 font-semibold text-indigo-600 dark:text-indigo-400'),
            makeCell(item.formula, 'px-4 py-3 text-slate-500 dark:text-slate-400 font-mono text-xs')
        );

        const copyButton = document.createElement('button');
        copyButton.type = 'button';
        copyButton.className = 'text-slate-500 hover:text-indigo-500 p-1 transition-colors';
        copyButton.title = 'Copy Result';
        copyButton.setAttribute('aria-label', `Copy ${item.original} = ${item.converted}`);
        const icon = document.createElement('i');
        icon.className = 'fa-solid fa-copy';
        icon.setAttribute('aria-hidden', 'true');
        copyButton.appendChild(icon);
        copyButton.addEventListener('click', () => copyText(`${item.original} = ${item.converted}`));

        const actions = document.createElement('td');
        actions.className = 'px-4 py-3 text-right';
        actions.appendChild(copyButton);
        row.appendChild(actions);

        tbody.appendChild(row);
    }
}

function clearHistory() {
    if (historyLog.length === 0) {
        showToast('History is already empty');
        return;
    }
    if (!window.confirm('Clear all saved conversions? This cannot be undone.')) return;

    historyLog = [];
    persistHistory();
    renderHistoryTable();
    showToast('History log cleared');
}

function exportHistoryCSV() {
    if (historyLog.length === 0) {
        showToast('History is empty!', 'error');
        return;
    }

    const blob = new Blob([JDC.buildHistoryCsv(historyLog)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `justice_distance_history_${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('CSV exported successfully!');
}

// ---------------------------------------------------------------------------
// Clipboard and toasts
// ---------------------------------------------------------------------------

function copyToClipboardResult() {
    const fromValue = byId('fromValue').value;
    const toValue = byId('toValue').value;
    if (fromValue === '' || toValue === '') {
        showToast('Nothing to copy yet', 'error');
        return;
    }
    copyText(`${fromValue} ${byId('fromUnit').value} = ${toValue} ${byId('toUnit').value}`);
}

function legacyCopy(text) {
    if (typeof document.execCommand !== 'function') return false;
    const scratch = document.createElement('textarea');
    scratch.value = text;
    scratch.setAttribute('readonly', '');
    scratch.style.position = 'fixed';
    scratch.style.opacity = '0';
    document.body.appendChild(scratch);
    scratch.select();
    let copied = false;
    try {
        copied = document.execCommand('copy');
    } catch (e) {
        copied = false;
    }
    scratch.remove();
    return copied;
}

async function copyText(text) {
    let copied = false;
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            copied = true;
        }
    } catch (e) {
        /* permission denied or unsupported: try the legacy path below */
    }
    if (!copied) copied = legacyCopy(text);

    if (copied) {
        showToast(`Copied: "${text}"`);
    } else {
        showToast('Could not copy automatically. Please copy it by hand.', 'error');
    }
}

function showToast(message, type = 'success') {
    const container = byId('toastContainer');
    const toast = document.createElement('div');
    toast.className = 'pointer-events-auto flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-xl text-xs font-semibold transition-all transform translate-y-2 opacity-0';

    const icon = document.createElement('i');
    icon.className = type === 'error'
        ? 'fa-solid fa-circle-exclamation text-amber-400 dark:text-amber-600'
        : 'fa-solid fa-circle-check text-indigo-400 dark:text-indigo-600';
    icon.setAttribute('aria-hidden', 'true');

    const text = document.createElement('span');
    text.textContent = message;

    toast.append(icon, text);
    container.appendChild(toast);

    setTimeout(() => toast.classList.remove('translate-y-2', 'opacity-0'), 10);
    setTimeout(() => {
        toast.classList.add('opacity-0', 'translate-y-2');
        setTimeout(() => toast.remove(), 300);
    }, 2500);
}

// ---------------------------------------------------------------------------
// Tabs and start-up
// ---------------------------------------------------------------------------

function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

function switchTab(tab) {
    for (const name of ['dashboard', 'terminal', 'history']) {
        const panel = byId(`tab${capitalize(name)}`);
        const button = byId(`tabBtn${capitalize(name)}`);
        const active = name === tab;

        panel.classList.toggle('hidden', !active);
        button.className = active ? TAB_ACTIVE_CLASS : TAB_INACTIVE_CLASS;
        if (active) {
            button.setAttribute('aria-current', 'page');
        } else {
            button.removeAttribute('aria-current');
        }
    }

    if (tab === 'terminal') {
        if (terminalStep === 0) initTerminal();
        byId('terminalInput').focus();
    }
}

function init() {
    historyLog = loadHistory();
    updateThemeIcon(document.documentElement.classList.contains('dark'));
    calculateConversion('from');
    renderHistoryTable();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
