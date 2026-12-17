'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const JDC = require('../assets/js/converter.js');

test('every unit has a label and a fun fact', () => {
    for (const unit of Object.keys(JDC.UNIT_TO_METERS)) {
        assert.ok(JDC.UNIT_LABELS[unit], `missing label for ${unit}`);
        assert.ok(JDC.FUN_FACTS[unit], `missing fun fact for ${unit}`);
    }
});

// Binary floating point cannot represent most of these exactly
// (e.g. 1 ft -> in is 12.000000000000002), so compare with a tight tolerance.
function assertClose(actual, expected, message) {
    const tolerance = Math.abs(expected) * 1e-12;
    assert.ok(Math.abs(actual - expected) <= tolerance, message || `${actual} is not close to ${expected}`);
}

test('internationally defined conversion factors', () => {
    assert.equal(JDC.convert(1, 'km', 'm'), 1000);
    assert.equal(JDC.convert(1, 'mi', 'm'), 1609.344);
    assert.equal(JDC.convert(1, 'nmi', 'm'), 1852);
    assertClose(JDC.convert(1, 'ft', 'in'), 12);
    assertClose(JDC.convert(1, 'yd', 'ft'), 3);
    assertClose(JDC.convert(1, 'in', 'cm'), 2.54);
    assertClose(JDC.convert(5280, 'ft', 'mi'), 1);
});

test('displayed values are clean even when the raw float is not', () => {
    assert.equal(JDC.formatNumber(JDC.convert(1, 'ft', 'in')), '12');
    assert.equal(JDC.formatNumber(JDC.convert(1, 'in', 'cm')), '2.54');
});

test('marathon is about 26.2 miles', () => {
    assert.equal(JDC.formatNumber(JDC.convert(42.195, 'km', 'mi')), '26.218757');
});

test('converting to the same unit returns the value unchanged', () => {
    for (const unit of Object.keys(JDC.UNIT_TO_METERS)) {
        for (const v of [0, 1, 3, 0.1, 123456.789, -7.5]) {
            assert.equal(JDC.convert(v, unit, unit), v);
        }
    }
});

test('round trips stay within floating-point tolerance', () => {
    const units = Object.keys(JDC.UNIT_TO_METERS);
    for (const a of units) {
        for (const b of units) {
            const back = JDC.convert(JDC.convert(12.345, a, b), b, a);
            assert.ok(Math.abs(back - 12.345) < 1e-9, `${a} -> ${b} -> ${a} gave ${back}`);
        }
    }
});

test('ratio matches convert(1, ...)', () => {
    assert.equal(JDC.ratio('km', 'm'), 1000);
    assert.equal(JDC.ratio('m', 'km'), 0.001);
});

test('unknown units are rejected, including inherited object keys', () => {
    assert.throws(() => JDC.convert(1, 'parsec', 'm'), RangeError);
    assert.throws(() => JDC.convert(1, 'm', 'furlong'), RangeError);
    assert.throws(() => JDC.convert(1, 'constructor', 'm'), RangeError);
    assert.throws(() => JDC.ratio('toString', 'm'), RangeError);
});

test('formatNumber', () => {
    assert.equal(JDC.formatNumber(0), '0');
    assert.equal(JDC.formatNumber(-0), '0');
    assert.equal(JDC.formatNumber(1000), '1000');
    assert.equal(JDC.formatNumber(0.621371192), '0.621371');
    assert.equal(JDC.formatNumber(0.00001234), '1.2340e-5');
    assert.equal(JDC.formatNumber(12345678), '1.2346e+7');
    assert.equal(JDC.formatNumber(-2.5), '-2.5');
    assert.equal(JDC.formatNumber(NaN), '—');
    assert.equal(JDC.formatNumber(Infinity), '—');
});

test('cleanFloat removes binary floating-point noise', () => {
    assert.equal(0.07 / 1000, 0.00007000000000000001);
    assert.equal(JDC.cleanFloat(0.07 / 1000), 0.00007);
    assert.equal(JDC.cleanFloat(1100), 1100);
    assert.ok(Number.isNaN(JDC.cleanFloat(NaN)));
});

test('CSV output quotes and escapes fields', () => {
    assert.equal(JDC.csvField('a"b'), '"a""b"');
    const csv = JDC.buildHistoryCsv([
        { ts: Date.UTC(2026, 11, 14, 6, 28, 0), original: '1 km', converted: '1000 m', formula: '1 km = 1000 m' }
    ]);
    assert.equal(
        csv,
        'Timestamp,Original,Converted,Formula\r\n' +
        '"2026-12-14T06:28:00.000Z","1 km","1000 m","1 km = 1000 m"\r\n'
    );
});
