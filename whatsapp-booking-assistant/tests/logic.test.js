'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../js/logic.js');

const dental = () => W.getPreset('dental');
// Fixed "now": Wednesday 2026-12-23 12:00 local (clinic open 10:00–21:00).
const NOW = new Date(2026, 11, 23, 12, 0);

test('sanitizePhone normalises PK local and international formats', () => {
  assert.equal(W.sanitizePhone('+92 300 1234567'), '923001234567');
  assert.equal(W.sanitizePhone('0300-1234567'), '923001234567');
  assert.equal(W.sanitizePhone('0092 300 1234567'), '923001234567');
  assert.equal(W.sanitizePhone(''), '');
  assert.equal(W.isValidPhone('+92 300 1234567'), true);
  assert.equal(W.isValidPhone('123'), false);
});

test('buildWaLink encodes prefilled text', () => {
  assert.equal(
    W.buildWaLink('0300 1234567', 'I want to book & confirm?'),
    'https://wa.me/923001234567?text=I%20want%20to%20book%20%26%20confirm%3F'
  );
  assert.equal(W.buildWaLink('+92 300 1234567'), 'https://wa.me/923001234567');
  assert.equal(W.buildWaLink(''), '');
});

test('renderTemplate fills known placeholders, leaves unknown ones visible', () => {
  assert.equal(
    W.renderTemplate('Hi {name}, {service} at {business} {missing}', { name: 'Ali', service: 'Checkup', business: 'BrightSmile' }),
    'Hi Ali, Checkup at BrightSmile {missing}'
  );
});

test('detectLanguage spots Roman Urdu', () => {
  assert.equal(W.detectLanguage('kitna charge hai?'), 'ru');
  assert.equal(W.detectLanguage('Assalam-o-Alaikum, appointment chahiye'), 'ru');
  assert.equal(W.detectLanguage('What are your prices?'), 'en');
});

test('presets are valid configs; blank config reports errors', () => {
  assert.equal(W.validateConfig(dental()).valid, true);
  assert.equal(W.validateConfig(W.getPreset('salon')).valid, true);
  const v = W.validateConfig(W.getPreset('blank'));
  assert.equal(v.valid, false);
  assert.ok(v.errors.some(e => /Business name/.test(e)));
  assert.ok(v.errors.some(e => /WhatsApp number/.test(e)));
});

test('validation catches bad hours and negative prices', () => {
  const c = dental();
  c.hours.monday = { closed: false, open: '21:00', close: '09:00' };
  c.services[0].price = -5;
  const v = W.validateConfig(c);
  assert.equal(v.valid, false);
  assert.ok(v.errors.some(e => /Monday/.test(e)));
  assert.ok(v.errors.some(e => /invalid price/.test(e)));
});

test('FAQ matching by keyword, in English and Roman Urdu', () => {
  const c = dental();
  const hit = W.findBestFaq(c, 'Do you accept JazzCash payment?');
  assert.ok(hit && /JazzCash/.test(hit.faq.answerEn));
  assert.equal(W.findBestFaq(c, 'quantum physics homework'), null);

  const en = W.handleMessage(c, W.createBookingState(), 'Is the treatment painful?', { now: NOW });
  assert.match(en.reply, /anaesthesia/);
  const ru = W.handleMessage(c, W.createBookingState(), 'kya ilaj painful hai?', { now: NOW });
  assert.equal(ru.lang, 'ru');
  assert.match(ru.reply, /anaesthesia/); // RU answer also mentions it
  assert.match(ru.reply, /dard/);
});

test('intents: greeting (open vs closed), prices, hours, location, fallback', () => {
  const c = dental();
  const open = W.handleMessage(c, null, 'Hello', { now: NOW });
  assert.match(open.reply, /Welcome to BrightSmile/);
  const closed = W.handleMessage(c, null, 'Hello', { now: new Date(2026, 11, 23, 23, 30) });
  assert.match(closed.reply, /closed right now/);

  assert.match(W.handleMessage(c, null, 'price list please', { now: NOW }).reply, /Scaling & Polishing — PKR 3,500/);
  assert.match(W.handleMessage(c, null, 'kitna charge hai?', { now: NOW }).reply, /Hamari services/);
  assert.match(W.handleMessage(c, null, 'opening hours?', { now: NOW }).reply, /Monday: 10:00 AM – 9:00 PM/);
  assert.match(W.handleMessage(c, null, 'where are you located?', { now: NOW }).reply, /Mall Road/);
  assert.match(W.handleMessage(c, null, 'do you sell bicycles?', { now: NOW }).reply, /don't have an answer/);
});

test('isOpenAt respects closed days and boundaries', () => {
  const c = dental();
  assert.equal(W.isOpenAt(c, NOW), true);                       // Wed noon
  assert.equal(W.isOpenAt(c, new Date(2026, 11, 27, 12, 0)), false); // Sunday closed
  assert.equal(W.isOpenAt(c, new Date(2026, 11, 23, 21, 0)), false); // closing time = closed
  assert.equal(W.isOpenAt(c, new Date(2026, 11, 25, 12, 0)), false); // Friday opens 15:00
  assert.equal(W.isOpenAt(c, new Date(2026, 11, 25, 16, 0)), true);
});

test('date/time parsing', () => {
  assert.equal(W.parseDateInput('tomorrow', NOW).getDate(), 24);
  assert.equal(W.parseDateInput('kal', NOW).getDate(), 24);
  assert.equal(W.parseDateInput('2027-01-15', NOW).getFullYear(), 2027);
  assert.equal(W.parseDateInput('15/01/2027', NOW).getMonth(), 0);
  assert.equal(W.parseDateInput('monday', NOW).getDay(), 1);
  assert.equal(W.parseDateInput('whenever', NOW), null);
  assert.equal(W.parseTimeInput('2pm'), '14:00');
  assert.equal(W.parseTimeInput('2:30 pm'), '14:30');
  assert.equal(W.parseTimeInput('14:30'), '14:30');
  assert.equal(W.parseTimeInput('12am'), '00:00');
  assert.equal(W.parseTimeInput('25:00'), null);
  assert.equal(W.parseTimeInput('lunch'), null);
});

test('full booking flow: BOOK → service → date → time → name → YES', () => {
  const c = dental();
  let s = W.createBookingState();
  let r = W.handleMessage(c, s, 'BOOK', { now: NOW }); s = r.state;
  assert.match(r.reply, /Which service/);
  assert.equal(s.step, 'awaiting_service');

  r = W.handleMessage(c, s, '2', { now: NOW }); s = r.state;
  assert.match(r.reply, /Scaling & Polishing/);
  r = W.handleMessage(c, s, 'tomorrow', { now: NOW }); s = r.state;
  assert.match(r.reply, /What time/);
  r = W.handleMessage(c, s, '2pm', { now: NOW }); s = r.state;
  assert.match(r.reply, /what name/);
  r = W.handleMessage(c, s, 'Ali Raza', { now: NOW }); s = r.state;
  assert.match(r.reply, /Please confirm/);
  assert.match(r.reply, /Ali Raza/);
  r = W.handleMessage(c, s, 'YES', { now: NOW });
  assert.ok(r.booking);
  assert.equal(r.booking.serviceName, 'Scaling & Polishing');
  assert.equal(r.booking.price, 3500);
  assert.equal(r.booking.dateISO, '2026-12-24');
  assert.equal(r.booking.time, '14:00');
  assert.equal(r.state.step, 'idle');
  assert.match(r.reply, /is booked for/);
});

test('booking by service name, and Roman Urdu booking', () => {
  const c = dental();
  let r = W.handleMessage(c, null, 'appointment chahiye', { now: NOW });
  assert.equal(r.lang, 'ru');
  r = W.handleMessage(c, r.state, 'whitening', { now: NOW });
  assert.match(r.reply, /Teeth Whitening/);
});

test('booking rejects past dates, closed days, outside-hours times; CANCEL works', () => {
  const c = dental();
  let s = W.handleMessage(c, null, 'BOOK', { now: NOW }).state;
  s = W.handleMessage(c, s, '1', { now: NOW }).state;
  let r = W.handleMessage(c, s, '2026-12-01', { now: NOW });
  assert.match(r.reply, /in the past/);
  r = W.handleMessage(c, s, '2026-12-27', { now: NOW }); // Sunday
  assert.match(r.reply, /closed on/);
  r = W.handleMessage(c, s, 'tomorrow', { now: NOW }); s = r.state;
  r = W.handleMessage(c, s, '8am', { now: NOW }); // before 10:00 opening
  assert.match(r.reply, /outside opening hours/);
  r = W.handleMessage(c, s, 'nonsense', { now: NOW });
  assert.match(r.reply, /couldn't read that time/);
  r = W.handleMessage(c, s, 'CANCEL', { now: NOW });
  assert.match(r.reply, /cancelled/);
  assert.equal(r.state.step, 'idle');
});

test('import/export round-trip and rejection of bad files', () => {
  const c = dental();
  const json = W.serializeConfig(c);
  const back = W.parseImportedConfig(json);
  assert.equal(back.business.name, 'BrightSmile Dental Clinic');
  assert.equal(back.services.length, 5);
  assert.equal(W.validateConfig(back).valid, true);

  assert.throws(() => W.parseImportedConfig('not json'), /not valid JSON/);
  assert.throws(() => W.parseImportedConfig('[1,2]'), /not a bot config/);
  // Partial config is merged over defaults instead of crashing.
  const partial = W.parseImportedConfig('{"business":{"name":"Tiny Shop"}}');
  assert.equal(partial.business.name, 'Tiny Shop');
  assert.ok(partial.templates.greetingEn.length > 0);
});

test('template pack is generated with business name filled in', () => {
  const pack = W.generateMessageTemplates(dental());
  assert.ok(pack.length >= 8);
  assert.ok(pack.some(t => t.id === 'reminder-en' && /BrightSmile/.test(t.body) && /\{name\}/.test(t.body)));
  assert.ok(pack.some(t => t.id === 'prices' && /Root Canal/.test(t.body)));
});
