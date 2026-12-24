/* WhatsApp FAQ + Booking Bot Builder — UI layer. All bot logic lives in logic.js (window.WBA). */
(function () {
  'use strict';
  var W = window.WBA;
  var STORAGE_KEY = 'wba-config-v1';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var uid = function (p) { return p + '-' + Math.random().toString(36).slice(2, 8); };

  /* ---------- state ---------- */
  var config = load() || W.getPreset('dental'); // first visit: working sample, not an empty form
  var chatState = W.createBookingState();
  var lastBooking = null;

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? W.parseImportedConfig(raw) : null;
    } catch (e) { return null; }
  }
  var saveTimer = null;
  function save() {
    $('saveStatus').textContent = 'Saving…';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        localStorage.setItem(STORAGE_KEY, W.serializeConfig(config));
        $('saveStatus').textContent = 'Saved locally ✓';
      } catch (e) { $('saveStatus').textContent = 'Could not save (storage full?)'; }
    }, 250);
  }
  function changed() { save(); renderValidation(); renderPhoneHead(); renderExport(); }

  /* ---------- tabs ---------- */
  document.querySelectorAll('.tabs [data-tab]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.tabs [data-tab]').forEach(function (b) { b.setAttribute('aria-selected', b === btn ? 'true' : 'false'); });
      document.querySelectorAll('[data-panel]').forEach(function (p) { p.classList.toggle('hidden', p.dataset.panel !== btn.dataset.tab); });
      if (btn.dataset.tab === 'export') renderExport();
    });
  });

  /* ---------- business form ---------- */
  var bizFields = [
    ['bizName', 'name'], ['bizType', 'type'], ['bizPhone', 'phone'],
    ['bizCity', 'city'], ['bizAddress', 'address'], ['bizCurrency', 'currency'], ['bizLang', 'defaultLang']
  ];
  function renderBusiness() {
    bizFields.forEach(function (pair) { $(pair[0]).value = config.business[pair[1]] || ''; });
    if (!config.business.defaultLang) $('bizLang').value = 'en';
    $('waPhone').value = config.business.phone || '';
  }
  bizFields.forEach(function (pair) {
    $(pair[0]).addEventListener('input', function (e) {
      config.business[pair[1]] = e.target.value;
      if (pair[1] === 'phone') $('waPhone').value = e.target.value;
      changed();
    });
  });

  /* ---------- FAQs ---------- */
  function renderFaqs() {
    $('faqCount').textContent = config.faqs.filter(function (f) { return f.question || f.answerEn; }).length || '';
    $('faqList').innerHTML = config.faqs.map(function (f, i) {
      return '<div class="item" data-faq="' + esc(f.id) + '">' +
        '<div class="item-head"><strong>FAQ ' + (i + 1) + '</strong>' +
        '<button type="button" class="btn small danger" data-remove-faq="' + esc(f.id) + '">Remove</button></div>' +
        '<div class="grid2">' +
        '<label>Question<input type="text" data-f="question" value="' + esc(f.question) + '" placeholder="e.g. Do you accept card payments?"></label>' +
        '<label>Keywords (comma-separated)<input type="text" data-f="keywords" value="' + esc(f.keywords) + '" placeholder="card, cash, jazzcash, payment"></label>' +
        '<label>Answer — English<textarea rows="3" data-f="answerEn" placeholder="Bot reply in English">' + esc(f.answerEn) + '</textarea></label>' +
        '<label>Answer — Roman Urdu<textarea rows="3" data-f="answerRu" placeholder="Bot reply in Roman Urdu">' + esc(f.answerRu) + '</textarea></label>' +
        '</div></div>';
    }).join('') || '<p class="hint">No FAQs yet — add your first one.</p>';

    $('faqList').querySelectorAll('[data-faq]').forEach(function (el) {
      var faq = config.faqs.find(function (f) { return f.id === el.dataset.faq; });
      el.querySelectorAll('[data-f]').forEach(function (input) {
        input.addEventListener('input', function () { faq[input.dataset.f] = input.value; changed(); });
      });
    });
    $('faqList').querySelectorAll('[data-remove-faq]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        config.faqs = config.faqs.filter(function (f) { return f.id !== btn.dataset.removeFaq; });
        renderFaqs(); changed();
      });
    });
  }
  $('addFaq').addEventListener('click', function () {
    config.faqs.push({ id: uid('faq'), question: '', keywords: '', answerEn: '', answerRu: '' });
    renderFaqs(); changed();
    var last = $('faqList').querySelector('.item:last-child input');
    if (last) last.focus();
  });

  /* ---------- services & hours ---------- */
  function renderServices() {
    $('serviceList').innerHTML = config.services.map(function (s, i) {
      return '<div class="item" data-svc="' + esc(s.id) + '">' +
        '<div class="item-head"><strong>Service ' + (i + 1) + '</strong>' +
        '<button type="button" class="btn small danger" data-remove-svc="' + esc(s.id) + '">Remove</button></div>' +
        '<div class="svc-grid">' +
        '<label>Name<input type="text" data-f="name" value="' + esc(s.name) + '" placeholder="e.g. Scaling &amp; Polishing"></label>' +
        '<label>Price (' + esc(config.business.currency || 'PKR') + ')<input type="number" min="0" step="50" data-f="price" value="' + esc(s.price) + '"></label>' +
        '<label>Duration (min)<input type="number" min="5" step="5" data-f="durationMins" value="' + esc(s.durationMins) + '"></label>' +
        '</div>' +
        '<label style="margin-top:.6rem">Description<input type="text" data-f="description" value="' + esc(s.description) + '" placeholder="One short line shown in the price list"></label>' +
        '</div>';
    }).join('') || '<p class="hint">No services yet.</p>';

    $('serviceList').querySelectorAll('[data-svc]').forEach(function (el) {
      var svc = config.services.find(function (s) { return s.id === el.dataset.svc; });
      el.querySelectorAll('[data-f]').forEach(function (input) {
        input.addEventListener('input', function () {
          svc[input.dataset.f] = input.type === 'number' ? Number(input.value) : input.value;
          changed();
        });
      });
    });
    $('serviceList').querySelectorAll('[data-remove-svc]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        config.services = config.services.filter(function (s) { return s.id !== btn.dataset.removeSvc; });
        renderServices(); changed();
      });
    });
  }
  $('addService').addEventListener('click', function () {
    config.services.push({ id: uid('svc'), name: '', price: 0, durationMins: 30, description: '' });
    renderServices(); changed();
  });

  function renderHours() {
    var order = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    $('hoursList').innerHTML = order.map(function (d) {
      var h = config.hours[d];
      return '<div class="hours-row" data-day="' + d + '">' +
        '<span class="day">' + W.DAY_LABELS[d] + '</span>' +
        '<label><input type="checkbox" data-f="closed"' + (h.closed ? ' checked' : '') + '> Closed</label>' +
        '<input type="time" data-f="open" value="' + esc(h.open) + '"' + (h.closed ? ' disabled' : '') + ' aria-label="' + W.DAY_LABELS[d] + ' opening time">' +
        '<span>–</span>' +
        '<input type="time" data-f="close" value="' + esc(h.close) + '"' + (h.closed ? ' disabled' : '') + ' aria-label="' + W.DAY_LABELS[d] + ' closing time">' +
        '</div>';
    }).join('');
    $('hoursList').querySelectorAll('[data-day]').forEach(function (row) {
      var day = row.dataset.day;
      row.querySelectorAll('[data-f]').forEach(function (input) {
        input.addEventListener('change', function () {
          config.hours[day][input.dataset.f] = input.type === 'checkbox' ? input.checked : input.value;
          renderHours(); changed();
        });
      });
    });
  }

  /* ---------- templates ---------- */
  var TEMPLATE_FIELDS = [
    ['greetingEn', 'Greeting — English'], ['greetingRu', 'Greeting — Roman Urdu'],
    ['awayEn', 'Away / closed — English'], ['awayRu', 'Away / closed — Roman Urdu'],
    ['reminderEn', 'Appointment reminder — English'], ['reminderRu', 'Appointment reminder — Roman Urdu'],
    ['confirmationEn', 'Booking confirmation — English'], ['confirmationRu', 'Booking confirmation — Roman Urdu']
  ];
  function renderTemplates() {
    $('templateList').innerHTML = TEMPLATE_FIELDS.map(function (pair) {
      return '<div class="tpl"><label>' + pair[1] +
        '<textarea rows="3" data-tpl="' + pair[0] + '">' + esc(config.templates[pair[0]]) + '</textarea></label></div>';
    }).join('');
    $('templateList').querySelectorAll('[data-tpl]').forEach(function (ta) {
      ta.addEventListener('input', function () { config.templates[ta.dataset.tpl] = ta.value; changed(); });
    });
  }

  /* ---------- validation ---------- */
  function renderValidation() {
    var v = W.validateConfig(config);
    var box = $('validation');
    if (v.valid && !v.warnings.length) {
      box.className = 'validation show ok';
      box.innerHTML = '✅ Config is valid — ready to export.';
    } else if (v.valid) {
      box.className = 'validation show ok';
      box.innerHTML = '✅ Config is valid, with suggestions:<ul class="warns">' +
        v.warnings.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>';
    } else {
      box.className = 'validation show bad';
      box.innerHTML = '⚠️ Fix these before exporting:<ul>' +
        v.errors.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>' +
        (v.warnings.length ? '<ul class="warns">' + v.warnings.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>' : '');
    }
  }

  /* ---------- export & wa.me ---------- */
  function renderExport() {
    $('jsonPreview').value = W.serializeConfig(config);
    $('templatePack').innerHTML = W.generateMessageTemplates(config).map(function (t) {
      return '<div class="pack-item"><div class="tpl-head"><strong>' + esc(t.title) + '</strong>' +
        '<button type="button" class="btn small" data-copy="' + esc(t.id) + '">Copy</button></div>' +
        '<pre>' + esc(t.body) + '</pre></div>';
    }).join('');
    $('templatePack').querySelectorAll('[data-copy]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var t = W.generateMessageTemplates(config).find(function (x) { return x.id === btn.dataset.copy; });
        copyText(t ? t.body : '', btn);
      });
    });
    renderWaLink();
  }
  function waMessage() {
    var kind = $('waPreset').value;
    var name = config.business.name || 'there';
    if (kind === 'book') return 'Assalam-o-Alaikum ' + name + ', I want to book an appointment.';
    if (kind === 'prices') return 'Assalam-o-Alaikum ' + name + ', please share your price list.';
    if (kind === 'hours') return 'Assalam-o-Alaikum ' + name + ', what are your opening hours?';
    return $('waCustom').value.trim();
  }
  function renderWaLink() {
    $('waCustomWrap').classList.toggle('hidden', $('waPreset').value !== 'custom');
    var link = W.buildWaLink($('waPhone').value, waMessage());
    $('waLinkOut').value = link;
    $('openWa').href = link || '#';
  }
  ['waPhone', 'waPreset', 'waCustom'].forEach(function (id) {
    $(id).addEventListener('input', renderWaLink);
    $(id).addEventListener('change', renderWaLink);
  });
  $('copyWa').addEventListener('click', function () { copyText($('waLinkOut').value, $('copyWa')); });
  $('copyJson').addEventListener('click', function () { copyText(W.serializeConfig(config), $('copyJson')); });
  $('downloadJson').addEventListener('click', function () {
    var blob = new Blob([W.serializeConfig(config)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (W.normalizeText(config.business.name).replace(/\s+/g, '-') || 'whatsapp-bot') + '-config.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
  $('importFile').addEventListener('change', function (e) {
    var file = e.target.files[0];
    if (!file) return;
    file.text().then(function (text) {
      try {
        config = W.parseImportedConfig(text);
        renderAll(); changed(); resetChat('Config imported from ' + file.name + '. Say hello to your bot 👋');
      } catch (err) { alert('Import failed: ' + err.message); }
      e.target.value = '';
    });
  });

  function copyText(text, btn) {
    var done = function () {
      if (!btn) return;
      var old = btn.textContent; btn.textContent = 'Copied ✓';
      setTimeout(function () { btn.textContent = old; }, 1400);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) { /* clipboard unavailable */ }
    ta.remove();
  }

  /* ---------- presets ---------- */
  $('presetSelect').addEventListener('change', function (e) {
    if (!e.target.value) return;
    var label = e.target.options[e.target.selectedIndex].text;
    if (!confirm('Load "' + label + '"? This replaces your current setup (export first if you want a backup).')) {
      e.target.value = ''; return;
    }
    config = W.getPreset(e.target.value);
    renderAll(); changed();
    resetChat('Loaded preset: ' + label + '. Try the quick replies below 👇');
    e.target.value = '';
  });

  /* ---------- chat preview ---------- */
  function renderPhoneHead() {
    var name = config.business.name || 'Your Business';
    $('phoneName').textContent = name;
    $('phoneAvatar').textContent = name.trim().charAt(0).toUpperCase() || 'B';
    var open = W.isOpenAt(config, new Date());
    $('phoneStatus').textContent = open ? 'online · open now' : 'away · closed now';
  }
  function timeNow() {
    return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  function addMsg(text, who) {
    var div = document.createElement('div');
    div.className = 'msg ' + who;
    div.textContent = text;
    if (who !== 'system') {
      var t = document.createElement('span');
      t.className = 'time'; t.textContent = timeNow() + (who === 'user' ? ' ✓✓' : '');
      div.appendChild(t);
    }
    $('chatLog').appendChild(div);
    $('chatLog').scrollTop = $('chatLog').scrollHeight;
  }
  function sendAsCustomer(text) {
    text = String(text || '').trim();
    if (!text) return;
    addMsg(text, 'user');
    var langPref = $('chatLang').value;
    var result = W.handleMessage(config, chatState, text, {
      lang: langPref === 'auto' ? (config.business.defaultLang === 'auto' ? 'auto' : config.business.defaultLang) : langPref
    });
    chatState = result.state;
    setTimeout(function () {
      addMsg(result.reply, 'bot');
      if (result.booking) showBooking(result.booking);
    }, 350); // small delay so it feels like a real chat
  }
  function showBooking(b) {
    lastBooking = b;
    var reminder = W.renderTemplate(
      config.templates.reminderEn,
      { business: config.business.name, name: b.name, service: b.serviceName, date: b.dateLabel, time: W.formatTime12(b.time) }
    );
    var link = W.buildWaLink(config.business.phone, reminder);
    var card = $('bookingCard');
    card.classList.remove('hidden');
    card.innerHTML = '🎉 <strong>Booking captured:</strong> ' + esc(b.serviceName) + ' for ' + esc(b.name) +
      ' — ' + esc(b.dateLabel) + ' at ' + esc(W.formatTime12(b.time)) + ' (' + esc(W.formatPrice(b.price, config.business.currency)) + ').' +
      (link ? '<br>Send the reminder on WhatsApp: <a href="' + esc(link) + '" target="_blank" rel="noopener">' + esc(link) + '</a>' : '');
  }
  function resetChat(note) {
    chatState = W.createBookingState();
    lastBooking = null;
    $('chatLog').innerHTML = '';
    $('bookingCard').classList.add('hidden');
    addMsg(note || 'This is a live preview. You are the customer — the bot replies using your setup on the left.', 'system');
    renderPhoneHead();
  }
  $('chatForm').addEventListener('submit', function (e) {
    e.preventDefault();
    sendAsCustomer($('chatInput').value);
    $('chatInput').value = '';
    $('chatInput').focus();
  });
  $('chips').querySelectorAll('[data-chip]').forEach(function (chip) {
    chip.addEventListener('click', function () { sendAsCustomer(chip.dataset.chip); });
  });
  $('resetChat').addEventListener('click', function () { resetChat(); });

  /* ---------- boot ---------- */
  function renderAll() {
    renderBusiness(); renderFaqs(); renderServices(); renderHours(); renderTemplates();
    renderValidation(); renderPhoneHead(); renderExport();
  }
  renderAll();
  save();
  resetChat();
  setInterval(renderPhoneHead, 60000); // keep open/closed status honest
})();
