// Conversion Rates relative to Meters (m)
const unitToMeters = {
    'km': 1000,
    'm': 1,
    'cm': 0.01,
    'mm': 0.001,
    'mi': 1609.344,
    'ft': 0.3048,
    'in': 0.0254,
    'yd': 0.9144,
    'nmi': 1852
};

const unitLabels = {
    'km': 'Kilometers (km)',
    'm': 'Meters (m)',
    'cm': 'Centimeters (cm)',
    'mm': 'Millimeters (mm)',
    'mi': 'Miles (mi)',
    'ft': 'Feet (ft)',
    'in': 'Inches (in)',
    'yd': 'Yards (yd)',
    'nmi': 'Nautical Miles (nmi)'
};

let historyLog = [];

// Dark mode state init
if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    document.documentElement.classList.add('dark');
    updateThemeIcon(true);
}

function toggleDarkMode() {
    const isDark = document.documentElement.classList.toggle('dark');
    updateThemeIcon(isDark);
}

function updateThemeIcon(isDark) {
    const icon = document.getElementById('themeIcon');
    if (isDark) {
        icon.className = 'fa-solid fa-sun text-amber-400';
    } else {
        icon.className = 'fa-solid fa-moon text-slate-600';
    }
}

function calculateConversion(direction = 'from') {
    const fromUnit = document.getElementById('fromUnit').value;
    const toUnit = document.getElementById('toUnit').value;
    const fromInput = document.getElementById('fromValue');
    const toInput = document.getElementById('toValue');

    let val;
    if (direction === 'from') {
        val = parseFloat(fromInput.value);
        if (isNaN(val)) {
            toInput.value = '';
            updateBreakdown(0, fromUnit, 0, toUnit);
            return;
        }
        const meters = val * unitToMeters[fromUnit];
        const converted = meters / unitToMeters[toUnit];
        toInput.value = formatNumber(converted);
        updateBreakdown(val, fromUnit, converted, toUnit);
    } else {
        val = parseFloat(toInput.value);
        if (isNaN(val)) {
            fromInput.value = '';
            updateBreakdown(0, fromUnit, 0, toUnit);
            return;
        }
        const meters = val * unitToMeters[toUnit];
        const converted = meters / unitToMeters[fromUnit];
        fromInput.value = formatNumber(converted);
        updateBreakdown(converted, fromUnit, val, toUnit);
    }

    updateEquivalentTable(parseFloat(fromInput.value) || 0, fromUnit);
}

function formatNumber(num) {
    if (num === 0) return '0';
    if (Math.abs(num) < 0.0001 || Math.abs(num) >= 1e7) {
        return num.toExponential(4);
    }
    return parseFloat(num.toFixed(6)).toString();
}

function updateBreakdown(v1, u1, v2, u2) {
    const ratio = unitToMeters[u1] / unitToMeters[u2];
    document.getElementById('formulaText').innerText = `Formula: 1 ${u1} = ${formatNumber(ratio)} ${u2}`;
    document.getElementById('breakdownEq').innerText = `${formatNumber(v1)} ${u1} × ${formatNumber(ratio)} = ${formatNumber(v2)} ${u2}`;
    
    const metersVal = v1 * unitToMeters[u1];
    document.getElementById('breakdownSci').innerText = `${metersVal.toExponential(4)} meters`;

    // Fun facts dynamically based on unit
    const facts = {
        'km': 'Kilometers are standard metric units for measuring geographical distances!',
        'm': '1 meter was originally defined in 1791 as one ten-millionth of the distance from the equator to the North Pole.',
        'mi': '1 statute mile is exactly 5,280 feet or 1.609344 kilometers.',
        'ft': 'A foot was historically based on the human foot, standardized to exactly 0.3048 meters in 1959.',
        'cm': 'There are 100 centimeters in 1 meter and 100,000 in a kilometer.'
    };
    document.getElementById('funFactText').innerText = facts[u1] || `Converting ${u1} to ${u2} using standard precision ratios.`;
}

function updateEquivalentTable(value, unit) {
    const meters = value * unitToMeters[unit];
    document.getElementById('eqKm').innerText = formatNumber(meters / unitToMeters['km']) + ' km';
    document.getElementById('eqM').innerText = formatNumber(meters) + ' m';
    document.getElementById('eqMi').innerText = formatNumber(meters / unitToMeters['mi']) + ' mi';
    document.getElementById('eqFt').innerText = formatNumber(meters / unitToMeters['ft']) + ' ft';
}

function applyPreset(val, unit) {
    document.getElementById('fromValue').value = val;
    document.getElementById('fromUnit').value = unit;
    document.getElementById('toUnit').value = unit === 'km' ? 'm' : 'km';
    calculateConversion('from');
    showToast(`Loaded Preset: ${val} ${unit}`);
}

function triggerSwapAnimation() {
    const icon = document.getElementById('swapIcon');
    icon.classList.add('rotate-180');
    setTimeout(() => icon.classList.remove('rotate-180'), 300);

    const fromU = document.getElementById('fromUnit').value;
    const toU = document.getElementById('toUnit').value;

    document.getElementById('fromUnit').value = toU;
    document.getElementById('toUnit').value = fromU;

    calculateConversion('from');
}

function swapUnits() {
    document.getElementById('fromValue').value = '1';
    document.getElementById('fromUnit').value = 'km';
    document.getElementById('toUnit').value = 'm';
    calculateConversion('from');
    showToast('Reset to default values');
}

let terminalStep = 0;
let terminalChoice = null;

function initTerminal() {
    const screen = document.getElementById('terminalScreen');
    screen.innerHTML = '';
    terminalStep = 0;
    terminalChoice = null;

    appendTerminalLine("Welcome! I'm Justice.", "text-emerald-300 font-bold");
    appendTerminalLine("This Is A Simple Program Designed To Convert Distances.", "text-slate-300");
    appendTerminalLine("These Are The Conversion Methods:", "text-slate-300");
    appendTerminalLine("1. Kilometers To Meters.", "text-amber-300");
    appendTerminalLine("2. Meters To Kilometers.", "text-amber-300");
    appendTerminalLine("Enter Your prefered Conversion Type From The Above (1 or 2):", "text-indigo-300 font-semibold mt-2");
    terminalStep = 1;
}

function appendTerminalLine(text, className = "text-slate-300") {
    const screen = document.getElementById('terminalScreen');
    const div = document.createElement('div');
    div.className = className;
    div.innerText = text;
    screen.appendChild(div);
    screen.scrollTop = screen.scrollHeight;
}

function handleTerminalKey(e) {
    if (e.key === 'Enter') {
        submitTerminalInput();
    }
}

function submitTerminalInput() {
    const input = document.getElementById('terminalInput');
    const val = input.value.trim();
    if (!val) return;

    appendTerminalLine(`> ${val}`, "text-slate-400 italic");
    input.value = '';

    processTerminalInput(val);
}

function processTerminalInput(val) {
    if (terminalStep === 1) {
        const choice = parseInt(val);
        if (choice === 1) {
            terminalChoice = 1;
            terminalStep = 2;
            appendTerminalLine("Enter Distance In Kilometers:", "text-indigo-300 font-semibold");
        } else if (choice === 2) {
            terminalChoice = 2;
            terminalStep = 2;
            appendTerminalLine("Enter Distance In Meters:", "text-indigo-300 font-semibold");
        } else {
            appendTerminalLine("You Have Made An Invalid Entry.", "text-rose-400 font-bold");
            appendTerminalLine("Please Restart Your Calculation.", "text-rose-400");
            appendTerminalLine("--- Restarting Terminal ---", "text-slate-500 mt-2");
            setTimeout(initTerminal, 1500);
        }
    } else if (terminalStep === 2) {
        const numVal = parseFloat(val);
        if (isNaN(numVal)) {
            appendTerminalLine("Invalid numeric value entered. Please restart.", "text-rose-400");
            setTimeout(initTerminal, 1500);
            return;
        }

        if (terminalChoice === 1) {
            const meters = numVal * 1000;
            appendTerminalLine(`Distance In Meters is: ${meters}`, "text-emerald-400 font-bold text-lg my-1");
            appendTerminalLine("Thank You!", "text-emerald-300 font-bold");
        } else if (terminalChoice === 2) {
            const km = numVal / 1000;
            appendTerminalLine(`Distance In Kilometers = ${km}`, "text-emerald-400 font-bold text-lg my-1");
            appendTerminalLine("Thank You!", "text-emerald-300 font-bold");
        }

        // Add to history automatically from CLI
        saveHistoryItem(
            terminalChoice === 1 ? `${numVal} km` : `${numVal} m`,
            terminalChoice === 1 ? `${numVal * 1000} m` : `${numVal / 1000} km`,
            terminalChoice === 1 ? 'km × 1000 = m' : 'm / 1000 = km'
        );

        appendTerminalLine("\nPress Enter or type anything to restart conversion...", "text-slate-500 text-xs mt-3");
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
    const container = document.getElementById('codeViewContainer');
    const chevron = document.getElementById('codeChevron');
    container.classList.toggle('hidden');
    chevron.classList.toggle('rotate-180');
}

function saveCurrentToHistory() {
    const fromVal = document.getElementById('fromValue').value;
    const fromUnit = document.getElementById('fromUnit').value;
    const toVal = document.getElementById('toValue').value;
    const toUnit = document.getElementById('toUnit').value;

    const originalStr = `${fromVal} ${fromUnit}`;
    const convertedStr = `${toVal} ${toUnit}`;
    const ratio = unitToMeters[fromUnit] / unitToMeters[toUnit];
    const formulaStr = `1 ${fromUnit} = ${formatNumber(ratio)} ${toUnit}`;

    saveHistoryItem(originalStr, convertedStr, formulaStr);
    showToast('Saved conversion to history!');
}

function saveHistoryItem(original, converted, formula) {
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    historyLog.unshift({ time, original, converted, formula });
    renderHistoryTable();
}

function renderHistoryTable() {
    const tbody = document.getElementById('historyTableBody');
    const emptyMsg = document.getElementById('emptyHistoryMsg');

    if (historyLog.length === 0) {
        tbody.innerHTML = '';
        emptyMsg.classList.remove('hidden');
        return;
    }

    emptyMsg.classList.add('hidden');
    tbody.innerHTML = historyLog.map((item, index) => `
        <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
            <td class="px-4 py-3 text-slate-400 font-mono text-xs">${item.time}</td>
            <td class="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">${item.original}</td>
            <td class="px-4 py-3 font-semibold text-indigo-600 dark:text-indigo-400">${item.converted}</td>
            <td class="px-4 py-3 text-slate-500 dark:text-slate-400 font-mono text-xs">${item.formula}</td>
            <td class="px-4 py-3 text-right">
                <button onclick="copyText('${item.original} = ${item.converted}')" class="text-slate-400 hover:text-indigo-500 p-1 transition-colors" title="Copy Result">
                    <i class="fa-solid fa-copy"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

function clearHistory() {
    historyLog = [];
    renderHistoryTable();
    showToast('History log cleared');
}

function exportHistoryCSV() {
    if (historyLog.length === 0) {
        showToast('History is empty!');
        return;
    }

    let csvContent = "data:text/csv;charset=utf-8,Timestamp,Original,Converted,Formula\n";
    historyLog.forEach(row => {
        csvContent += `"${row.time}","${row.original}","${row.converted}","${row.formula}"\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `justice_distance_history_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('CSV exported successfully!');
}

function copyToClipboardResult() {
    const fromVal = document.getElementById('fromValue').value;
    const fromUnit = document.getElementById('fromUnit').value;
    const toVal = document.getElementById('toValue').value;
    const toUnit = document.getElementById('toUnit').value;
    copyText(`${fromVal} ${fromUnit} = ${toVal} ${toUnit}`);
}

function copyText(text) {
    const tempInput = document.createElement('input');
    tempInput.value = text;
    document.body.appendChild(tempInput);
    tempInput.select();
    document.execCommand('copy');
    document.body.removeChild(tempInput);
    showToast(`Copied: "${text}"`);
}

function showToast(message) {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = 'pointer-events-auto flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-xl text-xs font-semibold transition-all transform translate-y-2 opacity-0';
    toast.innerHTML = `<i class="fa-solid fa-circle-check text-indigo-400 dark:text-indigo-600"></i> ${message}`;
    
    container.appendChild(toast);

    setTimeout(() => {
        toast.classList.remove('translate-y-2', 'opacity-0');
    }, 10);

    setTimeout(() => {
        toast.classList.add('opacity-0', 'translate-y-2');
        setTimeout(() => toast.remove(), 300);
    }, 2500);
}

// Tab Navigation Logic
function switchTab(tab) {
    const tabs = ['dashboard', 'terminal', 'history'];
    tabs.forEach(t => {
        const content = document.getElementById(`tab${capitalize(t)}`);
        const btn = document.getElementById(`tabBtn${capitalize(t)}`);

        if (t === tab) {
            content.classList.remove('hidden');
            btn.className = "px-3 sm:px-4 py-1.5 rounded-lg transition-all duration-150 flex items-center gap-2 bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm font-semibold";
        } else {
            content.classList.add('hidden');
            btn.className = "px-3 sm:px-4 py-1.5 rounded-lg transition-all duration-150 flex items-center gap-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white";
        }
    });

    if (tab === 'terminal' && terminalStep === 0) {
        initTerminal();
    }
}

function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

// Initialize on Load
window.onload = function() {
    calculateConversion('from');
    renderHistoryTable();
};
