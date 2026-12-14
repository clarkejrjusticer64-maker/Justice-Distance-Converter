/*
 * Pure conversion logic for Justice's Distance Converter.
 *
 * No DOM access here on purpose: this file runs in the browser (loaded with a
 * plain <script> tag before app.js) and in Node (required by the unit tests).
 */
const JDC = (() => {
    'use strict';

    // Length of one unit, expressed in meters.
    const UNIT_TO_METERS = Object.freeze({
        km: 1000,
        m: 1,
        cm: 0.01,
        mm: 0.001,
        mi: 1609.344,
        ft: 0.3048,
        in: 0.0254,
        yd: 0.9144,
        nmi: 1852
    });

    const UNIT_LABELS = Object.freeze({
        km: 'Kilometers (km)',
        m: 'Meters (m)',
        cm: 'Centimeters (cm)',
        mm: 'Millimeters (mm)',
        mi: 'Miles (mi)',
        ft: 'Feet (ft)',
        in: 'Inches (in)',
        yd: 'Yards (yd)',
        nmi: 'Nautical Miles (nmi)'
    });

    // "Did you know?" text shown for the unit being converted from.
    const FUN_FACTS = Object.freeze({
        km: 'Kilometers are standard metric units for measuring geographical distances!',
        m: '1 meter was originally defined in 1791 as one ten-millionth of the distance from the equator to the North Pole.',
        cm: 'There are 100 centimeters in 1 meter and 100,000 in a kilometer.',
        mm: 'A millimeter is one-thousandth of a meter; a standard bank card is about 0.76 mm thick.',
        mi: '1 statute mile is exactly 5,280 feet or 1.609344 kilometers.',
        ft: 'A foot was historically based on the human foot, standardized to exactly 0.3048 meters in 1959.',
        in: 'An inch is exactly 2.54 centimeters (0.0254 m), fixed by the 1959 international yard and pound agreement.',
        yd: 'A yard is exactly 0.9144 meters, or 3 feet.',
        nmi: 'A nautical mile is exactly 1,852 meters, close to one minute of latitude.'
    });

    function assertUnit(unit) {
        if (!Object.prototype.hasOwnProperty.call(UNIT_TO_METERS, unit)) {
            throw new RangeError(`Unknown unit: ${unit}`);
        }
    }

    /** Multiplier that turns a value in `from` into a value in `to`. */
    function ratio(from, to) {
        assertUnit(from);
        assertUnit(to);
        return UNIT_TO_METERS[from] / UNIT_TO_METERS[to];
    }

    /** Convert `value` from one unit to another. */
    function convert(value, from, to) {
        assertUnit(from);
        assertUnit(to);
        // Same unit: return the value untouched instead of multiplying and
        // dividing by the same float, which can introduce rounding noise.
        if (from === to) return value;
        return (value * UNIT_TO_METERS[from]) / UNIT_TO_METERS[to];
    }

    /** Human-friendly number: up to 6 decimals, exponent form when very small/large. */
    function formatNumber(num) {
        if (!Number.isFinite(num)) return '—';
        if (num === 0) return '0';
        if (Math.abs(num) < 0.0001 || Math.abs(num) >= 1e7) {
            return num.toExponential(4);
        }
        return parseFloat(num.toFixed(6)).toString();
    }

    /** Strip binary floating-point noise (e.g. 0.00007000000000000001 -> 0.00007). */
    function cleanFloat(num) {
        return Number.isFinite(num) ? Number(num.toPrecision(12)) : num;
    }

    /** Quote one CSV field, doubling embedded quotes (RFC 4180). */
    function csvField(value) {
        return `"${String(value).replace(/"/g, '""')}"`;
    }

    /** Build CSV text from history rows ({ ts, original, converted, formula }). */
    function buildHistoryCsv(rows) {
        const lines = ['Timestamp,Original,Converted,Formula'];
        for (const row of rows) {
            lines.push([
                new Date(row.ts).toISOString(),
                row.original,
                row.converted,
                row.formula
            ].map(csvField).join(','));
        }
        return lines.join('\r\n') + '\r\n';
    }

    return Object.freeze({
        UNIT_TO_METERS,
        UNIT_LABELS,
        FUN_FACTS,
        ratio,
        convert,
        formatNumber,
        cleanFloat,
        csvField,
        buildHistoryCsv
    });
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = JDC;
}
