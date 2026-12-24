/*
 * WhatsApp FAQ + Booking Bot Builder — pure logic
 * No DOM, no network, no dependencies. Works in the browser (window.WBA)
 * and in Node (module.exports) so the same code the UI runs is unit-tested.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.WBA = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  var DAY_LABELS = { sunday: 'Sunday', monday: 'Monday', tuesday: 'Tuesday', wednesday: 'Wednesday', thursday: 'Thursday', friday: 'Friday', saturday: 'Saturday' };

  /* ---------- text helpers ---------- */

  function normalizeText(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function tokenize(s) {
    var n = normalizeText(s);
    return n ? n.split(' ') : [];
  }
  var STOP = { the: 1, a: 1, an: 1, is: 1, are: 1, do: 1, you: 1, i: 1, me: 1, my: 1, to: 1, of: 1, for: 1, please: 1, kya: 1, hai: 1, hain: 1, ka: 1, ki: 1, ke: 1, mein: 1, aur: 1 };
  function contentTokens(s) { return tokenize(s).filter(function (t) { return !STOP[t]; }); }

  var RU_HINTS = ['kya', 'hai', 'hain', 'kitna', 'kitne', 'kab', 'chahiye', 'aoa', 'assalam', 'walaikum', 'bhai', 'janab', 'shukriya', 'meherbani', 'karna', 'karwana', 'milega', 'batao', 'bataein', 'waqt', 'khula', 'band', 'qeemat', 'daam'];
  function detectLanguage(message) {
    var toks = tokenize(message);
    var hits = toks.filter(function (t) { return RU_HINTS.indexOf(t) !== -1; }).length;
    return hits >= 1 ? 'ru' : 'en';
  }

  /* ---------- phone / links / templates ---------- */

  // Accept +92 300 1234567, 0300-1234567 (PK local -> 92...), 923001234567.
  function sanitizePhone(raw) {
    var digits = String(raw == null ? '' : raw).replace(/[^\d]/g, '');
    if (!digits) return '';
    if (digits.indexOf('00') === 0) digits = digits.slice(2);
    if (digits.charAt(0) === '0' && digits.length === 11) digits = '92' + digits.slice(1); // PK mobile local format
    return digits;
  }
  function isValidPhone(raw) {
    var d = sanitizePhone(raw);
    return d.length >= 10 && d.length <= 15;
  }
  function buildWaLink(phone, text) {
    var d = sanitizePhone(phone);
    if (!d) return '';
    var base = 'https://wa.me/' + d;
    return text ? base + '?text=' + encodeURIComponent(String(text)) : base;
  }
  function renderTemplate(template, vars) {
    vars = vars || {};
    return String(template == null ? '' : template).replace(/\{(\w+)\}/g, function (m, key) {
      return Object.prototype.hasOwnProperty.call(vars, key) && vars[key] !== '' && vars[key] != null ? String(vars[key]) : m;
    });
  }
  function formatPrice(price, currency) {
    var n = Number(price);
    if (!isFinite(n)) return '';
    var cur = currency || 'PKR';
    return cur + ' ' + n.toLocaleString('en-US');
  }

  /* ---------- hours ---------- */

  function toMinutes(hhmm) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
    if (!m) return null;
    var h = Number(m[1]), min = Number(m[2]);
    if (h > 23 || min > 59) return null;
    return h * 60 + min;
  }
  function formatTime12(hhmm) {
    var mins = toMinutes(hhmm);
    if (mins === null) return String(hhmm || '');
    var h = Math.floor(mins / 60), min = mins % 60;
    var suffix = h >= 12 ? 'PM' : 'AM';
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + ':' + (min < 10 ? '0' : '') + min + ' ' + suffix;
  }
  function hoursForDay(config, date) {
    var day = DAYS[date.getDay()];
    return (config.hours && config.hours[day]) || { closed: true };
  }
  function isOpenAt(config, date) {
    var h = hoursForDay(config, date);
    if (!h || h.closed) return false;
    var open = toMinutes(h.open), close = toMinutes(h.close);
    if (open === null || close === null) return false;
    var now = date.getHours() * 60 + date.getMinutes();
    return now >= open && now < close;
  }
  function formatHours(config, lang) {
    var order = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    return order.map(function (d) {
      var h = (config.hours && config.hours[d]) || { closed: true };
      var label = DAY_LABELS[d];
      if (h.closed) return label + ': ' + (lang === 'ru' ? 'Band' : 'Closed');
      return label + ': ' + formatTime12(h.open) + ' – ' + formatTime12(h.close);
    }).join('\n');
  }

  /* ---------- config: defaults, presets, validation, import/export ---------- */

  function defaultHours() {
    var h = {};
    DAYS.forEach(function (d) { h[d] = d === 'sunday' ? { closed: true, open: '09:00', close: '21:00' } : { closed: false, open: '09:00', close: '21:00' }; });
    return h;
  }
  function blankConfig() {
    return {
      version: 1,
      business: { name: '', type: '', phone: '', city: '', address: '', currency: 'PKR', defaultLang: 'en' },
      faqs: [{ id: 'faq-1', question: '', keywords: '', answerEn: '', answerRu: '' }],
      services: [{ id: 'svc-1', name: '', price: 0, durationMins: 30, description: '' }],
      hours: defaultHours(),
      templates: {
        greetingEn: 'Hello! Welcome to {business}. How can I help you today? Reply with a question, or type BOOK to make an appointment.',
        greetingRu: 'Assalam-o-Alaikum! {business} mein khush amdeed. Mein aap ki kya madad kar sakta hoon? Sawal likhein, ya appointment ke liye BOOK likhein.',
        awayEn: 'Thanks for messaging {business}. We are closed right now and will reply during opening hours. Type BOOK to request an appointment.',
        awayRu: '{business} ko message karne ka shukriya. Abhi hum band hain, opening hours mein jawab dein ge. Appointment ke liye BOOK likhein.',
        reminderEn: 'Hello {name}, this is a reminder from {business}: your {service} appointment is on {date} at {time}. Reply YES to confirm or call us to reschedule.',
        reminderRu: 'Assalam-o-Alaikum {name}, {business} ki taraf se reminder: aap ki {service} appointment {date} ko {time} par hai. Confirm karne ke liye YES likhein, ya reschedule ke liye call karein.',
        confirmationEn: 'Thank you {name}! Your {service} appointment at {business} is booked for {date} at {time}. We look forward to seeing you.',
        confirmationRu: 'Shukriya {name}! {business} mein aap ki {service} appointment {date} ko {time} par book ho gayi hai. Hum aap ka intezar karein ge.'
      }
    };
  }

  function getPreset(name) {
    if (name === 'salon') {
      var s = blankConfig();
      s.business = { name: 'Glow Studio Salon', type: 'Salon & Spa', phone: '+92 321 5550102', city: 'Lahore', address: 'Main Boulevard, Gulberg, Lahore', currency: 'PKR', defaultLang: 'en' };
      s.services = [
        { id: 'svc-1', name: 'Haircut & Styling', price: 1500, durationMins: 45, description: 'Wash, cut and blow-dry finish' },
        { id: 'svc-2', name: 'Hair Colour (Full)', price: 8000, durationMins: 120, description: 'Ammonia-free colour, toner included' },
        { id: 'svc-3', name: 'Facial — Signature Glow', price: 4500, durationMins: 60, description: 'Deep cleanse, massage and mask' },
        { id: 'svc-4', name: 'Manicure + Pedicure', price: 2500, durationMins: 60, description: 'Soak, scrub, shape and polish' }
      ];
      s.faqs = [
        { id: 'faq-1', question: 'Do you take walk-ins?', keywords: 'walk in walkin without appointment', answerEn: 'Yes, walk-ins are welcome, but booked clients are served first. Type BOOK to reserve your slot.', answerRu: 'Ji haan, walk-in aa sakte hain, lekin booked clients ko pehle serve kiya jata hai. Slot reserve karne ke liye BOOK likhein.' },
        { id: 'faq-2', question: 'Which products do you use?', keywords: 'products brand shampoo colour dye', answerEn: 'We use salon-grade, ammonia-free colour and sulphate-free shampoos. Tell us about allergies before your service.', answerRu: 'Hum salon-grade, ammonia-free colour aur sulphate-free shampoo istemal karte hain. Allergy ho to service se pehle bata dein.' },
        { id: 'faq-3', question: 'Is parking available?', keywords: 'parking car bike', answerEn: 'Free parking is available right outside the salon.', answerRu: 'Salon ke bilkul bahir free parking available hai.' }
      ];
      DAYS.forEach(function (d) { s.hours[d] = { closed: false, open: '11:00', close: '22:00' }; });
      s.hours.friday = { closed: false, open: '14:00', close: '22:00' };
      return s;
    }
    if (name === 'dental') {
      var c = blankConfig();
      c.business = { name: 'BrightSmile Dental Clinic', type: 'Dental Clinic', phone: '+92 300 5550147', city: 'Lahore', address: '12 Mall Road, Lahore', currency: 'PKR', defaultLang: 'en' };
      c.services = [
        { id: 'svc-1', name: 'Dental Checkup & Consultation', price: 1000, durationMins: 20, description: 'Full oral exam and treatment plan' },
        { id: 'svc-2', name: 'Scaling & Polishing', price: 3500, durationMins: 45, description: 'Ultrasonic cleaning and polish' },
        { id: 'svc-3', name: 'Tooth Filling (Composite)', price: 5000, durationMins: 40, description: 'Tooth-coloured filling, per tooth' },
        { id: 'svc-4', name: 'Root Canal Treatment', price: 15000, durationMins: 60, description: 'Single-visit where possible, X-ray included' },
        { id: 'svc-5', name: 'Teeth Whitening', price: 18000, durationMins: 60, description: 'In-clinic laser whitening session' }
      ];
      c.faqs = [
        { id: 'faq-1', question: 'Do you treat dental emergencies?', keywords: 'emergency pain urgent toothache swelling', answerEn: 'Yes. For severe pain or swelling, message us here or call the clinic and we will try to fit you in the same day.', answerRu: 'Ji haan. Shadeed dard ya soojan ho to yahan message karein ya clinic call karein, hum usi din time dene ki koshish karein ge.' },
        { id: 'faq-2', question: 'Do you accept card payments?', keywords: 'card payment cash jazzcash easypaisa pay', answerEn: 'We accept cash, debit/credit cards, JazzCash and Easypaisa.', answerRu: 'Hum cash, debit/credit card, JazzCash aur Easypaisa accept karte hain.' },
        { id: 'faq-3', question: 'Is treatment painful?', keywords: 'painful pain hurt injection anaesthesia numb', answerEn: 'We use local anaesthesia and gentle techniques, so most treatments are painless. Tell the dentist if you feel anything.', answerRu: 'Hum local anaesthesia aur naram technique istemal karte hain, is liye zyada tar ilaj baghair dard ke hota hai.' },
        { id: 'faq-4', question: 'Do you treat children?', keywords: 'children kids child bachay bacha', answerEn: 'Yes, we offer friendly paediatric checkups and fluoride treatment for children aged 4 and above.', answerRu: 'Ji haan, 4 saal se baray bachon ke liye checkup aur fluoride treatment available hai.' }
      ];
      DAYS.forEach(function (d) { c.hours[d] = d === 'sunday' ? { closed: true, open: '10:00', close: '21:00' } : { closed: false, open: '10:00', close: '21:00' }; });
      c.hours.friday = { closed: false, open: '15:00', close: '21:00' };
      return c;
    }
    return blankConfig();
  }

  function validateConfig(config) {
    var errors = [], warnings = [];
    if (!config || typeof config !== 'object') return { valid: false, errors: ['Config is missing.'], warnings: warnings };
    var b = config.business || {};
    if (!String(b.name || '').trim()) errors.push('Business name is required.');
    if (!String(b.phone || '').trim()) errors.push('WhatsApp number is required.');
    else if (!isValidPhone(b.phone)) errors.push('WhatsApp number looks invalid — use international format, e.g. +92 300 1234567.');
    if (!String(b.address || '').trim()) warnings.push('No address set — customers asking for location will get no answer.');

    var services = config.services || [];
    if (!services.length) errors.push('Add at least one service.');
    services.forEach(function (s, i) {
      if (!String(s.name || '').trim()) errors.push('Service #' + (i + 1) + ' needs a name.');
      if (!(Number(s.price) >= 0)) errors.push('Service "' + (s.name || i + 1) + '" has an invalid price.');
      if (!(Number(s.durationMins) > 0)) warnings.push('Service "' + (s.name || i + 1) + '" has no duration.');
    });

    (config.faqs || []).forEach(function (f, i) {
      var filled = String(f.question || '').trim() || String(f.answerEn || '').trim();
      if (!filled) return; // empty rows are ignored, not errors
      if (!String(f.answerEn || '').trim()) errors.push('FAQ #' + (i + 1) + ' needs an English answer.');
      if (!String(f.keywords || '').trim() && !String(f.question || '').trim()) warnings.push('FAQ #' + (i + 1) + ' has no keywords or question to match on.');
      if (!String(f.answerRu || '').trim()) warnings.push('FAQ #' + (i + 1) + ' has no Roman Urdu answer (English will be used).');
    });

    DAYS.forEach(function (d) {
      var h = config.hours && config.hours[d];
      if (!h || h.closed) return;
      var o = toMinutes(h.open), cl = toMinutes(h.close);
      if (o === null || cl === null) errors.push(DAY_LABELS[d] + ' hours are incomplete.');
      else if (cl <= o) errors.push(DAY_LABELS[d] + ' closing time must be after opening time.');
    });
    if (DAYS.every(function (d) { return !config.hours || !config.hours[d] || config.hours[d].closed; })) {
      warnings.push('Every day is marked closed — the bot will always send the away message.');
    }
    var t = config.templates || {};
    ['greetingEn', 'awayEn', 'reminderEn', 'confirmationEn'].forEach(function (k) {
      if (!String(t[k] || '').trim()) warnings.push('Template "' + k + '" is empty.');
    });
    return { valid: errors.length === 0, errors: errors, warnings: warnings };
  }

  // Merge imported JSON over defaults so older/partial files still load safely.
  function normalizeConfig(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Imported file is not a bot config object.');
    var base = blankConfig();
    var out = JSON.parse(JSON.stringify(base));
    if (input.business && typeof input.business === 'object') {
      Object.keys(base.business).forEach(function (k) { if (input.business[k] != null) out.business[k] = String(input.business[k]); });
    }
    if (Array.isArray(input.services)) {
      out.services = input.services.filter(function (s) { return s && typeof s === 'object'; }).map(function (s, i) {
        return { id: String(s.id || 'svc-' + (i + 1)), name: String(s.name || ''), price: Number(s.price) || 0, durationMins: Number(s.durationMins) || 30, description: String(s.description || '') };
      });
    }
    if (Array.isArray(input.faqs)) {
      out.faqs = input.faqs.filter(function (f) { return f && typeof f === 'object'; }).map(function (f, i) {
        return { id: String(f.id || 'faq-' + (i + 1)), question: String(f.question || ''), keywords: String(f.keywords || ''), answerEn: String(f.answerEn || ''), answerRu: String(f.answerRu || '') };
      });
    }
    if (input.hours && typeof input.hours === 'object') {
      DAYS.forEach(function (d) {
        var h = input.hours[d];
        if (h && typeof h === 'object') out.hours[d] = { closed: !!h.closed, open: String(h.open || '09:00'), close: String(h.close || '21:00') };
      });
    }
    if (input.templates && typeof input.templates === 'object') {
      Object.keys(base.templates).forEach(function (k) { if (input.templates[k] != null) out.templates[k] = String(input.templates[k]); });
    }
    out.version = 1;
    return out;
  }
  function serializeConfig(config) { return JSON.stringify(normalizeConfig(config), null, 2); }
  function parseImportedConfig(jsonText) {
    var parsed;
    try { parsed = JSON.parse(String(jsonText)); } catch (e) { throw new Error('That file is not valid JSON.'); }
    return normalizeConfig(parsed);
  }

  /* ---------- FAQ matching & intents ---------- */

  function scoreFaq(faq, message) {
    var msgTokens = contentTokens(message);
    if (!msgTokens.length) return 0;
    var keywordTokens = contentTokens(faq.keywords || '');
    var questionTokens = contentTokens(faq.question || '');
    var score = 0;
    msgTokens.forEach(function (t) {
      if (keywordTokens.indexOf(t) !== -1) score += 3;
      else if (questionTokens.indexOf(t) !== -1) score += 2;
    });
    // Whole-phrase keyword bonus, e.g. keyword "walk in".
    var normMsg = ' ' + normalizeText(message) + ' ';
    String(faq.keywords || '').split(',').forEach(function (phrase) {
      var p = normalizeText(phrase);
      if (p && p.indexOf(' ') !== -1 && normMsg.indexOf(' ' + p + ' ') !== -1) score += 4;
    });
    return score;
  }
  function findBestFaq(config, message) {
    var best = null, bestScore = 0;
    (config.faqs || []).forEach(function (f) {
      if (!String(f.answerEn || '').trim() && !String(f.answerRu || '').trim()) return;
      var s = scoreFaq(f, message);
      if (s > bestScore) { bestScore = s; best = f; }
    });
    return bestScore >= 2 ? { faq: best, score: bestScore } : null;
  }

  function detectIntent(message) {
    var n = normalizeText(message);
    if (!n) return 'empty';
    if (/^(hi|hello|hey|aoa|assalam|salam|assalam o alaikum|walaikum)/.test(n)) return 'greeting';
    if (/\b(book|booking|appointment|reserve|schedule|slot)\b/.test(n) || /\b(book kar|appointment chahiye|time chahiye)\b/.test(n)) return 'booking';
    if (/\b(price|prices|cost|charges|rate|rates|fee|qeemat|daam|kitna|kitne)\b/.test(n)) return 'prices';
    if (/\b(hours|timing|timings|open|close|closed|kab khula|waqt)\b/.test(n)) return 'hours';
    if (/\b(location|address|where|directions|kahan|pata)\b/.test(n)) return 'location';
    if (/\b(services|service|offer|menu|treatments|kya kya)\b/.test(n)) return 'services';
    if (/\b(cancel)\b/.test(n)) return 'cancel';
    if (/\b(thank|thanks|shukriya|jazakallah)\b/.test(n)) return 'thanks';
    return 'unknown';
  }

  function listServices(config, lang) {
    var cur = (config.business && config.business.currency) || 'PKR';
    var lines = (config.services || []).filter(function (s) { return String(s.name || '').trim(); }).map(function (s, i) {
      return (i + 1) + '. ' + s.name + ' — ' + formatPrice(s.price, cur) + ' (' + (Number(s.durationMins) || 30) + ' min)' + (s.description ? '\n   ' + s.description : '');
    });
    if (!lines.length) return lang === 'ru' ? 'Abhi koi service add nahi hui.' : 'No services have been added yet.';
    return (lang === 'ru' ? 'Hamari services:\n' : 'Our services:\n') + lines.join('\n');
  }

  /* ---------- date / time parsing for the booking flow ---------- */

  function startOfDay(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
  function parseDateInput(input, now) {
    now = now || new Date();
    var n = normalizeText(input);
    var base = startOfDay(now);
    if (n === 'today' || n === 'aaj') return base;
    if (n === 'tomorrow' || n === 'kal') { var t = new Date(base); t.setDate(t.getDate() + 1); return t; }
    var m = /^(\d{4}) (\d{1,2}) (\d{1,2})$/.exec(n) || /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(input).trim());
    if (m) { var d1 = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])); return isNaN(d1) ? null : d1; }
    m = /^(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?$/.exec(String(input).trim());
    if (m) {
      var year = m[3] ? Number(m[3]) : now.getFullYear();
      if (year < 100) year += 2000;
      var d2 = new Date(year, Number(m[2]) - 1, Number(m[1])); // DD/MM[/YYYY]
      return isNaN(d2) ? null : d2;
    }
    // Weekday names: next occurrence (today counts if named today).
    var idx = DAYS.indexOf(n);
    if (idx !== -1) {
      var d3 = new Date(base);
      var diff = (idx - d3.getDay() + 7) % 7;
      d3.setDate(d3.getDate() + diff);
      return d3;
    }
    return null;
  }
  function parseTimeInput(input) {
    var s = String(input || '').trim().toLowerCase().replace(/\./g, '');
    var m = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/.exec(s);
    if (!m) return null;
    var h = Number(m[1]), min = m[2] ? Number(m[2]) : 0;
    if (min > 59) return null;
    if (m[3] === 'pm' && h < 12) h += 12;
    if (m[3] === 'am' && h === 12) h = 0;
    if (h > 23) return null;
    return (h < 10 ? '0' : '') + h + ':' + (min < 10 ? '0' : '') + min;
  }
  function formatDateLabel(date) {
    return DAY_LABELS[DAYS[date.getDay()]] + ', ' + date.getDate() + ' ' +
      ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][date.getMonth()] + ' ' + date.getFullYear();
  }

  /* ---------- booking state machine + bot brain ---------- */

  function createBookingState() { return { step: 'idle', serviceId: null, dateISO: null, time: null, name: null }; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  var STR = {
    en: {
      chooseService: 'Great, let\'s book you in. Which service would you like? Reply with a number:',
      askDate: 'Which day suits you? Reply "today", "tomorrow", a weekday (e.g. Monday), or a date like 2027-01-15.',
      askTime: function (h) { return 'What time? We are open ' + formatTime12(h.open) + ' – ' + formatTime12(h.close) + ' that day. Reply like "2pm" or "14:30".'; },
      askName: 'Almost done — what name should we put on the booking?',
      confirm: function (b, s) { return 'Please confirm:\n• ' + s.name + ' (' + formatPrice(s.price, b.currency) + ')\n• ' + b.dateLabel + ' at ' + formatTime12(b.time) + '\n• Name: ' + b.name + '\nReply YES to confirm, or CANCEL to stop.'; },
      cancelled: 'No problem, booking cancelled. Type BOOK whenever you are ready.',
      badService: 'Sorry, I didn\'t catch that service. Reply with a number from the list:',
      badDate: 'I couldn\'t read that date. Try "tomorrow", "Monday", or 2027-01-15.',
      pastDate: 'That date is in the past. Please pick today or a future date.',
      closedDay: function (label) { return 'We are closed on ' + label + '. Please pick another day.'; },
      badTime: 'I couldn\'t read that time. Try "2pm" or "14:30".',
      outsideHours: function (h) { return 'That time is outside opening hours (' + formatTime12(h.open) + ' – ' + formatTime12(h.close) + '). Please pick another time.'; },
      badName: 'Please reply with your name (at least 2 characters).',
      yesNo: 'Please reply YES to confirm, or CANCEL to stop.',
      fallback: 'Sorry, I don\'t have an answer for that yet. You can ask about prices, opening hours or location — or type BOOK to make an appointment. A team member will also see your message.',
      thanks: 'You\'re welcome! Anything else I can help with?',
      locationNone: 'Our address is not set yet — please call us for directions.',
      noServices: 'Booking is not available yet because no services have been added.'
    },
    ru: {
      chooseService: 'Bohat khoob, booking karte hain. Konsi service chahiye? Number likh kar jawab dein:',
      askDate: 'Konsa din theek rahega? "aaj", "kal", hafta ka din (maslan Monday), ya date likhein jese 2027-01-15.',
      askTime: function (h) { return 'Kis waqt? Us din hum ' + formatTime12(h.open) + ' – ' + formatTime12(h.close) + ' khulay hain. "2pm" ya "14:30" likhein.'; },
      askName: 'Bas thora sa reh gaya — booking kis naam par karoon?',
      confirm: function (b, s) { return 'Barah-e-karam confirm karein:\n• ' + s.name + ' (' + formatPrice(s.price, b.currency) + ')\n• ' + b.dateLabel + ' ko ' + formatTime12(b.time) + '\n• Naam: ' + b.name + '\nConfirm karne ke liye YES, rokne ke liye CANCEL likhein.'; },
      cancelled: 'Koi baat nahi, booking cancel ho gayi. Jab ready hon BOOK likhein.',
      badService: 'Maazrat, service samajh nahi aayi. List se number likhein:',
      badDate: 'Date samajh nahi aayi. "kal", "Monday", ya 2027-01-15 likhein.',
      pastDate: 'Yeh date guzar chuki hai. Aaj ya aane wali date chunein.',
      closedDay: function (label) { return label + ' ko hum band hote hain. Koi aur din chunein.'; },
      badTime: 'Waqt samajh nahi aaya. "2pm" ya "14:30" likhein.',
      outsideHours: function (h) { return 'Yeh waqt opening hours (' + formatTime12(h.open) + ' – ' + formatTime12(h.close) + ') se bahir hai. Koi aur waqt chunein.'; },
      badName: 'Barah-e-karam apna naam likhein (kam az kam 2 haroof).',
      yesNo: 'Confirm karne ke liye YES, rokne ke liye CANCEL likhein.',
      fallback: 'Maazrat, is ka jawab abhi mere paas nahi. Aap qeemat, opening hours ya location pooch sakte hain — ya appointment ke liye BOOK likhein. Team member bhi aap ka message dekhe ga.',
      thanks: 'Khush amdeed! Aur koi madad chahiye?',
      locationNone: 'Hamara address abhi set nahi — directions ke liye call karein.',
      noServices: 'Booking abhi available nahi kyunke koi service add nahi hui.'
    }
  };

  function serviceListNumbered(config) {
    return (config.services || []).filter(function (s) { return String(s.name || '').trim(); })
      .map(function (s, i) { return (i + 1) + '. ' + s.name + ' — ' + formatPrice(s.price, config.business.currency); }).join('\n');
  }
  function pickService(config, input) {
    var services = (config.services || []).filter(function (s) { return String(s.name || '').trim(); });
    var n = normalizeText(input);
    if (/^\d+$/.test(n)) { var i = Number(n) - 1; return services[i] || null; }
    var best = null, bestScore = 0;
    services.forEach(function (s) {
      var score = contentTokens(s.name).filter(function (t) { return tokenize(n).indexOf(t) !== -1; }).length;
      if (score > bestScore) { bestScore = score; best = s; }
    });
    return bestScore > 0 ? best : null;
  }

  /**
   * One conversational turn. Pure: pass state in, get {reply, state, booking} out.
   * opts: { lang: 'en'|'ru'|'auto', now: Date }
   */
  function handleMessage(config, state, message, opts) {
    opts = opts || {};
    var now = opts.now || new Date();
    var lang = opts.lang && opts.lang !== 'auto' ? opts.lang : detectLanguage(message);
    var L = STR[lang] || STR.en;
    var st = clone(state || createBookingState());
    var biz = config.business || {};
    var vars = { business: biz.name || 'our business', name: st.name || '', city: biz.city || '' };

    if (st.step !== 'idle' && detectIntent(message) === 'cancel') {
      return { reply: L.cancelled, state: createBookingState(), booking: null, lang: lang };
    }

    if (st.step === 'awaiting_service') {
      var svc = pickService(config, message);
      if (!svc) return { reply: L.badService + '\n' + serviceListNumbered(config), state: st, booking: null, lang: lang };
      st.serviceId = svc.id; st.step = 'awaiting_date';
      return { reply: svc.name + ' ✓\n' + L.askDate, state: st, booking: null, lang: lang };
    }
    if (st.step === 'awaiting_date') {
      var date = parseDateInput(message, now);
      if (!date) return { reply: L.badDate, state: st, booking: null, lang: lang };
      if (startOfDay(date) < startOfDay(now)) return { reply: L.pastDate, state: st, booking: null, lang: lang };
      var dh = hoursForDay(config, date);
      if (!dh || dh.closed) return { reply: L.closedDay(formatDateLabel(date)), state: st, booking: null, lang: lang };
      st.dateISO = date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
      st.step = 'awaiting_time';
      return { reply: formatDateLabel(date) + ' ✓\n' + L.askTime(dh), state: st, booking: null, lang: lang };
    }
    if (st.step === 'awaiting_time') {
      var time = parseTimeInput(message);
      if (!time) return { reply: L.badTime, state: st, booking: null, lang: lang };
      var parts = st.dateISO.split('-').map(Number);
      var bdate = new Date(parts[0], parts[1] - 1, parts[2]);
      var th = hoursForDay(config, bdate);
      var mins = toMinutes(time);
      if (!th || th.closed || mins < toMinutes(th.open) || mins >= toMinutes(th.close)) {
        return { reply: L.outsideHours(th || { open: '09:00', close: '21:00' }), state: st, booking: null, lang: lang };
      }
      st.time = time; st.step = 'awaiting_name';
      return { reply: formatTime12(time) + ' ✓\n' + L.askName, state: st, booking: null, lang: lang };
    }
    if (st.step === 'awaiting_name') {
      var name = String(message || '').trim();
      if (name.length < 2) return { reply: L.badName, state: st, booking: null, lang: lang };
      st.name = name; st.step = 'awaiting_confirm';
      var svc2 = (config.services || []).find(function (s) { return s.id === st.serviceId; }) || {};
      var p = st.dateISO.split('-').map(Number);
      var summary = { currency: biz.currency || 'PKR', dateLabel: formatDateLabel(new Date(p[0], p[1] - 1, p[2])), time: st.time, name: st.name };
      return { reply: L.confirm(summary, svc2), state: st, booking: null, lang: lang };
    }
    if (st.step === 'awaiting_confirm') {
      var n = normalizeText(message);
      if (/^(yes|y|confirm|ok|theek|ji|haan)$/.test(n)) {
        var svc3 = (config.services || []).find(function (s) { return s.id === st.serviceId; }) || {};
        var p2 = st.dateISO.split('-').map(Number);
        var dateLabel = formatDateLabel(new Date(p2[0], p2[1] - 1, p2[2]));
        var tpl = lang === 'ru' ? config.templates.confirmationRu : config.templates.confirmationEn;
        var reply = renderTemplate(tpl, { business: vars.business, name: st.name, service: svc3.name || '', date: dateLabel, time: formatTime12(st.time) });
        var booking = { serviceId: st.serviceId, serviceName: svc3.name || '', price: Number(svc3.price) || 0, dateISO: st.dateISO, dateLabel: dateLabel, time: st.time, name: st.name };
        return { reply: reply, state: createBookingState(), booking: booking, lang: lang };
      }
      return { reply: L.yesNo, state: st, booking: null, lang: lang };
    }

    // Idle: intent routing, FAQ fallback.
    var intent = detectIntent(message);
    if (intent === 'booking') {
      if (!serviceListNumbered(config)) return { reply: L.noServices, state: st, booking: null, lang: lang };
      st.step = 'awaiting_service';
      return { reply: L.chooseService + '\n' + serviceListNumbered(config) + '\n(Type CANCEL anytime to stop.)', state: st, booking: null, lang: lang };
    }
    if (intent === 'greeting') {
      var open = isOpenAt(config, now);
      var g = open
        ? (lang === 'ru' ? config.templates.greetingRu : config.templates.greetingEn)
        : (lang === 'ru' ? config.templates.awayRu : config.templates.awayEn);
      return { reply: renderTemplate(g, vars), state: st, booking: null, lang: lang };
    }
    if (intent === 'prices' || intent === 'services') return { reply: listServices(config, lang), state: st, booking: null, lang: lang };
    if (intent === 'hours') return { reply: (lang === 'ru' ? 'Hamare opening hours:\n' : 'Our opening hours:\n') + formatHours(config, lang), state: st, booking: null, lang: lang };
    if (intent === 'location') {
      var loc = [biz.address, biz.city].filter(Boolean).join(', ');
      return { reply: loc ? (lang === 'ru' ? 'Hum yahan hain: ' : 'You can find us at: ') + loc : L.locationNone, state: st, booking: null, lang: lang };
    }
    if (intent === 'thanks') return { reply: L.thanks, state: st, booking: null, lang: lang };

    var hit = findBestFaq(config, message);
    if (hit) {
      var ans = lang === 'ru' && String(hit.faq.answerRu || '').trim() ? hit.faq.answerRu : hit.faq.answerEn;
      return { reply: renderTemplate(ans, vars), state: st, booking: null, lang: lang };
    }
    return { reply: L.fallback, state: st, booking: null, lang: lang };
  }

  /* ---------- copy-paste template pack ---------- */

  function generateMessageTemplates(config) {
    var b = config.business || {};
    var vars = { business: b.name || '{business}', name: '{name}', service: '{service}', date: '{date}', time: '{time}' };
    var t = config.templates || {};
    return [
      { id: 'greeting-en', title: 'Greeting (English)', body: renderTemplate(t.greetingEn, vars) },
      { id: 'greeting-ru', title: 'Greeting (Roman Urdu)', body: renderTemplate(t.greetingRu, vars) },
      { id: 'away-en', title: 'Away / closed (English)', body: renderTemplate(t.awayEn, vars) },
      { id: 'away-ru', title: 'Away / closed (Roman Urdu)', body: renderTemplate(t.awayRu, vars) },
      { id: 'reminder-en', title: 'Appointment reminder (English)', body: renderTemplate(t.reminderEn, vars) },
      { id: 'reminder-ru', title: 'Appointment reminder (Roman Urdu)', body: renderTemplate(t.reminderRu, vars) },
      { id: 'confirmation-en', title: 'Booking confirmation (English)', body: renderTemplate(t.confirmationEn, vars) },
      { id: 'confirmation-ru', title: 'Booking confirmation (Roman Urdu)', body: renderTemplate(t.confirmationRu, vars) },
      { id: 'prices', title: 'Price list (auto-generated)', body: listServices(config, 'en') },
      { id: 'hours', title: 'Opening hours (auto-generated)', body: 'Our opening hours:\n' + formatHours(config, 'en') }
    ].filter(function (x) { return String(x.body || '').trim(); });
  }

  return {
    DAYS: DAYS, DAY_LABELS: DAY_LABELS,
    normalizeText: normalizeText, tokenize: tokenize, detectLanguage: detectLanguage,
    sanitizePhone: sanitizePhone, isValidPhone: isValidPhone, buildWaLink: buildWaLink,
    renderTemplate: renderTemplate, formatPrice: formatPrice,
    toMinutes: toMinutes, formatTime12: formatTime12, hoursForDay: hoursForDay,
    isOpenAt: isOpenAt, formatHours: formatHours,
    blankConfig: blankConfig, getPreset: getPreset, validateConfig: validateConfig,
    normalizeConfig: normalizeConfig, serializeConfig: serializeConfig, parseImportedConfig: parseImportedConfig,
    scoreFaq: scoreFaq, findBestFaq: findBestFaq, detectIntent: detectIntent, listServices: listServices,
    parseDateInput: parseDateInput, parseTimeInput: parseTimeInput, formatDateLabel: formatDateLabel,
    createBookingState: createBookingState, handleMessage: handleMessage,
    generateMessageTemplates: generateMessageTemplates
  };
});
