# Justice's Distance Converter

A small, dependency-free web app for converting distances and lengths, by
Justice R. Clarke, Jr.

- **Dashboard** – convert between kilometers, meters, centimeters, millimeters,
  miles, feet, inches, yards and nautical miles, with the formula, the working,
  scientific notation and a table of equivalents.
- **Justice CLI** – a terminal-style km ⇄ m converter (a browser port of the
  original Python program, whose source is shown in the app).
- **History** – save conversions, copy them, export to CSV. History and theme
  are stored in your browser only (`localStorage`); nothing is sent anywhere.

The site is static: the compiled stylesheet and all libraries are committed, so
it can be hosted anywhere (for example GitHub Pages) and needs no build on the server.

## Run it

```bash
npm install        # dev tools only (tests, HTML validator)
npm run serve      # http://localhost:8080
```

Or just open `index.html` in a browser.

## Develop

```bash
npm test           # unit tests + jsdom tests of the real page (node:test)
npm run lint:html  # html-validate
npm run check      # both; this is what CI runs
npm run build      # rebuild assets/css/styles.css and re-vendor Font Awesome
```

Run `npm run build` and commit the result whenever you add or change a Tailwind
class in `index.html` or `assets/js/`, or update the Font Awesome package. CI
fails if the committed files are out of date.

Requires Node 20 or newer.

### Layout

| Path | What it is |
| --- | --- |
| `index.html` | Page markup |
| `src/input.css`, `tailwind.config.js` | Tailwind source and config; compiled to `assets/css/styles.css` |
| `assets/vendor/fontawesome/` | Self-hosted Font Awesome Free (copied by `npm run vendor`, license included) |
| `assets/js/converter.js` | Pure conversion and formatting logic, no DOM; also loaded by Node tests |
| `assets/js/app.js` | UI behavior: tabs, history, terminal, theme |
| `test/` | `converter.test.js` (logic), `app.test.js` (the real page in jsdom) and `assets.test.js` (local files and icon names exist) |

All unit factors live in one table, `UNIT_TO_METERS` in `converter.js`. To add
a unit, add it there and to `UNIT_LABELS` and `FUN_FACTS` (a test enforces
this), then add an `<option>` to both selects in `index.html` (a test checks
the dropdowns match).

## Contributing

Issues and pull requests are welcome. Please run `npm run check` first; see
[CONTRIBUTING.md](CONTRIBUTING.md).

## Security

See [SECURITY.md](SECURITY.md).
