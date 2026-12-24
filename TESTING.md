# Testing

All bot logic lives in `js/logic.js` as pure functions (no DOM), so the exact
code the browser runs is unit-tested in Node with the built-in test runner —
no test dependencies to install.

## How to run

```bash
node --test tests/logic.test.js
```

Requires Node 18+ (developed and verified on Node v24.22.1).
Note: `node --test tests/` (directory form) does not work on this Node
version — pass the test file explicitly, as above.

## Actual results (2026-12-24)

```
✔ sanitizePhone normalises PK local and international formats
✔ buildWaLink encodes prefilled text
✔ renderTemplate fills known placeholders, leaves unknown ones visible
✔ detectLanguage spots Roman Urdu
✔ presets are valid configs; blank config reports errors
✔ validation catches bad hours and negative prices
✔ FAQ matching by keyword, in English and Roman Urdu
✔ intents: greeting (open vs closed), prices, hours, location, fallback
✔ isOpenAt respects closed days and boundaries
✔ date/time parsing
✔ full booking flow: BOOK → service → date → time → name → YES
✔ booking by service name, and Roman Urdu booking
✔ booking rejects past dates, closed days, outside-hours times; CANCEL works
✔ import/export round-trip and rejection of bad files
✔ template pack is generated with business name filled in
ℹ tests 15
ℹ pass 15
ℹ fail 0
```

**15 / 15 passing.** Booking tests run against a fixed injected clock
(Wednesday 2026-12-23, 12:00) so open/closed, past-date and closed-Sunday
cases are deterministic.

## Additional checks performed

- `node --check js/logic.js && node --check js/app.js` — syntax OK.
- Verified every element ID referenced in `js/app.js` exists in `index.html`
  (scripted cross-check: none missing).
- Grepped the app for external references: no CDNs, no API keys, no secrets.
  The only URL constructed is `https://wa.me/…` for the link generator
  (a user-facing feature, opened only when clicked).
- The UI layer (`js/app.js`) is not covered by automated tests — it is a thin
  DOM binding over the tested logic. Manual check: open `index.html`, load
  each preset, and walk `BOOK → 2 → tomorrow → 2pm → name → YES` in the
  phone preview.
