# WhatsApp FAQ + Booking Bot Builder 💬

[![License: MIT](https://img.shields.io/github/license/itxfeem/whatsapp-booking-assistant)](LICENSE) [![Tests](https://img.shields.io/badge/tests-passing-brightgreen)](#) [![Release](https://img.shields.io/github/v/release/itxfeem/whatsapp-booking-assistant)](https://github.com/itxfeem/whatsapp-booking-assistant/releases)

An **offline, zero-dependency web app** for designing a WhatsApp FAQ + appointment-booking assistant for a clinic or small business — with a live phone-style chat preview, English + Roman Urdu replies, and one-click export of the bot config, copy-paste message templates, and `wa.me` click-to-chat links.

Built by **Faheem** ([@itxfeem](https://github.com/itxfeem)), a developer in Lahore, Pakistan, for the many local clinics, salons and small businesses that run their bookings through WhatsApp.

> **Honest scope:** this is a *builder + simulator*, not a live WhatsApp integration. It does not connect to the WhatsApp Business API and sends no messages. What it does is let a business owner (or a freelancer building for one) design the bot's answers, test the full booking conversation, and export everything needed to set it up — config JSON for a developer, quick-reply templates for WhatsApp Business, and prefilled `wa.me` links for bios/QR codes. No accounts, no API keys, no tracking; your data never leaves the browser.

## ✨ Features

- **Business profile** — name, type, WhatsApp number (Pakistani local `0300…` numbers auto-convert to international format), city, address, currency, default reply language.
- **FAQ editor** — unlimited FAQs with keyword matching (comma-separated phrases + question words), each with an **English** and a **Roman Urdu** answer.
- **Services & prices** — name, price, duration, description; auto-generated price list the bot sends on request.
- **Opening hours** — per-day open/close (including Friday-afternoon and Sunday-closed patterns common in Pakistan). Drives the away message, the "hours" answer, and booking validation.
- **Message templates** — greeting, away/closed, appointment reminder and booking confirmation, in English and Roman Urdu, with `{business}` `{name}` `{service}` `{date}` `{time}` placeholders.
- **Live phone preview** — chat with your bot as a customer. It answers FAQs, prices, hours and location, auto-detects Roman Urdu (*"kitna charge hai?"*), and walks the full booking flow: `BOOK → service → date → time → name → YES`, rejecting past dates, closed days and outside-hours times. Quick-reply chips included.
- **Export & links**
  - Download / copy the full **bot config JSON**, and **import** it back later (partial/older files are merged over defaults safely).
  - **Copy-paste template pack** for WhatsApp Business quick replies, greeting and away messages.
  - **`wa.me` link generator** with prefilled messages (booking / prices / hours / custom).
  - After a test booking, a ready-made reminder link is generated for that appointment.
- **Presets** — a dental clinic and a salon sample load in one click (the dental clinic loads on first visit so the preview works immediately), plus a blank starter.
- **Validation panel** — live errors (missing name/number, invalid hours, negative prices) and friendly warnings (no Roman Urdu answer, no address…).
- **Persistence** — everything auto-saves to `localStorage` and is restored on reload.
- **Tested logic** — all bot logic is pure functions in `js/logic.js`, shared between browser and Node, with a 15-test suite (see [TESTING.md](TESTING.md)).

## 🚀 Run it

No build step, no server required:

```bash
git clone https://github.com/itxfeem/whatsapp-booking-assistant.git
cd whatsapp-booking-assistant
# then simply open index.html in your browser
```

Or serve it (nicer for clipboard APIs on some browsers):

```bash
python3 -m http.server 8000
# visit http://localhost:8000
```

Run the tests (Node 18+):

```bash
node --test tests/logic.test.js
```

## 🗂 Project structure

```
whatsapp-booking-assistant/
├── index.html          # App shell: editor tabs + phone preview
├── css/
│   └── styles.css      # All styling (WhatsApp-inspired palette, responsive)
├── js/
│   ├── logic.js        # Pure bot logic: FAQ matching, intents, booking
│   │                   # state machine, validation, wa.me links, presets.
│   │                   # No DOM — runs in browser AND Node.
│   └── app.js          # UI layer: forms, chat preview, localStorage, export
├── tests/
│   └── logic.test.js   # node:test suite for logic.js
├── README.md
├── TESTING.md          # Actual test run results
├── LICENSE             # MIT
└── .gitignore
```

## 📸 What it looks like

*(Screenshots to be added — description for now.)*

- **Header:** green gradient bar with the app title, a preset picker (Dental clinic / Salon / Blank) and a "Saved locally ✓" indicator.
- **Left — editor:** five tabs (Business, FAQs, Services & Hours, Templates, Export & Links) above a live validation banner. FAQ and service cards are add/remove-able; hours are a Monday–Sunday grid with Closed toggles.
- **Right — live preview:** a phone frame with a WhatsApp-style header (business initial avatar, "online · open now" / "away · closed now" status based on your real opening hours), chat bubbles with timestamps and ✓✓ ticks, quick-reply chips (Salam, Prices, Hours, Location, Book), and a message box. Completing a booking shows a green "Booking captured" card with a reminder `wa.me` link.
- **Export tab:** dark JSON preview, copy-paste template cards, and the `wa.me` link generator.
- On narrow screens the phone preview stacks below the editor.

## 🧪 Try this in the preview

1. `Assalam-o-Alaikum` → greeting (or the away message if you're outside the preset's hours).
2. `kitna charge hai?` → Roman Urdu price list.
3. `Do you accept JazzCash?` → FAQ answer.
4. `BOOK` → `2` → `tomorrow` → `2pm` → your name → `YES` → booking confirmation + reminder link.
5. `BOOK` → `1` → a Sunday date → the bot politely refuses (clinic closed) and asks for another day.

## 🛣 Roadmap

- [ ] Connect the exported config to a real WhatsApp Business Platform (Cloud API) webhook
- [ ] Urdu script (اردو) replies alongside Roman Urdu
- [ ] Slot availability / double-booking prevention with a simple calendar store
- [ ] QR code generation for the `wa.me` booking link (printable for clinic counters)
- [ ] More presets: tuition centre, barber, physiotherapy, restaurant table booking
- [ ] Screenshots + short demo GIF in this README

## 📄 License

[MIT](LICENSE) © Faheem
