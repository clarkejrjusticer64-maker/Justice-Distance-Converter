/** @type {import('tailwindcss').Config} */
module.exports = {
    // Every file that can contain class names, including the JS that builds DOM.
    content: ['./index.html', './assets/js/**/*.js'],
    darkMode: 'class',
    theme: {
        extend: {
            fontFamily: {
                sans: ['Inter', 'sans-serif'],
                mono: ['Fira Code', 'monospace']
            },
            colors: {
                brand: {
                    50: '#eef2ff',
                    100: '#e0e7ff',
                    500: '#6366f1',
                    600: '#4f46e5',
                    700: '#4338ca',
                    900: '#312e81'
                }
            }
        }
    }
};
