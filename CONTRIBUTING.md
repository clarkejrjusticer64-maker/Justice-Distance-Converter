# Contributing

Thanks for helping improve the converter.

1. Open an issue first for anything larger than a small fix.
2. Fork or branch from `main`, and keep each pull request to one change.
3. Run `npm install` once, then `npm run check` before pushing. It runs the HTML
   validator and all tests, and CI runs the same command.
4. Add or update a test for any behavior you change.
5. Use clear commit messages, for example `fix: ...`, `feat: ...`, `docs: ...`.

## Ground rules

- Keep the site static: no server and no build on the host. Compiled CSS is committed;
  run `npm run build` after changing classes and commit the result.
- Build DOM with `textContent` and `createElement`; never inject user-controlled
  text with `innerHTML`.
- Keep conversion logic in `assets/js/converter.js` (no DOM access) so it stays testable.
- Follow `.editorconfig`.
