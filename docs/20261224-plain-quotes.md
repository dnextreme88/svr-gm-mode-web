# Plain Quotes Instead of Curly Quotes

**Executed:** 2026-12-24 · Branch `chore/20261224-plain-quotes`

## Why

VS Code flags curly quotes as ambiguous characters, and they were in 125 files of game text, comments and tests.

## What changed

- Every curly quote (U+2018, U+2019, U+201C, U+201D) in `app/`, `database/seeders/`, `resources/js/` and `tests/` is now a plain `'` or `"`. No wording or game rule changed. Ellipses and dashes stay as they were.
- `StoryText::sentences` still recognises curly quotes after a full stop, written as `\x{201D}\x{2019}`.
- The rule is in `CLAUDE.md` under Rules. Nothing enforces it automatically.

## Existing databases

Promo requirements and effects are stored in the catalog. `php artisan db:seed --class=PromoTypeSeeder` refreshes them and keeps saves. News and emails already written in a save keep their old quotes.
