/* Thea Capital – WhatsApp chat assistant. Guides the visitor, then opens WhatsApp with a ready message. */
(function () {
  var NUM = '919159889998';
  var lang = (document.documentElement.lang || 'en').slice(0, 2);
  var T = {
    en: {
      title: 'Thea Capital', sub: 'Chat with us on WhatsApp',
      hi: 'Hi! 👋 Welcome to Thea Capital.', ask: 'What would you like to build?',
      svc: [['📱', 'Mobile app'], ['🌐', 'Website'], ['🧾', 'Billing software'], ['🛠', 'Something else']],
      plan: 'Great choice! Which plan are you looking at?',
      plans: { 'Mobile app': ['Starter – ₹79,999', 'Business – ₹1,99,999', 'Large platform', 'Not sure yet'],
               'Website': ['Starter – ₹7,999', 'Business – ₹19,999', 'Online store – ₹44,999+', 'Not sure yet'],
               'Billing software': ['Basic – ₹9,999', 'Pro – ₹29,999', 'Multi-branch', 'Not sure yet'],
               'Something else': ['Play Store publishing', 'SEO & Google Business', 'Maintenance', 'Logo & branding', 'Other'] },
      done: 'Perfect. Tap below to send this to us on WhatsApp. We will reply with a plan and a fixed price.',
      go: 'Continue on WhatsApp', ph: 'Or type your question…', send: 'Send',
      msg: function (s, p) { return 'Hi Thea Capital! I am interested in: ' + s + (p ? ' (' + p + ')' : '') + '.'; },
      free: function (t) { return 'Hi Thea Capital! ' + t; },
      open: 'Chat on WhatsApp', restart: 'Start again'
    },
    ta: {
      title: 'Thea Capital', sub: 'WhatsApp-ல் பேசுங்கள்',
      hi: 'வணக்கம்! 👋 Thea Capital-க்கு வரவேற்கிறோம்.', ask: 'உங்களுக்கு என்ன உருவாக்க வேண்டும்?',
      svc: [['📱', 'மொபைல் ஆப்'], ['🌐', 'வெப்சைட்'], ['🧾', 'பில்லிங் சாஃப்ட்வேர்'], ['🛠', 'வேறு ஏதாவது']],
      plan: 'நல்லது! எந்தத் திட்டம் வேண்டும்?',
      plans: { 'மொபைல் ஆப்': ['ஸ்டார்டர் – ₹79,999', 'பிசினஸ் – ₹1,99,999', 'பெரிய தளம்', 'இன்னும் தெரியவில்லை'],
               'வெப்சைட்': ['ஸ்டார்டர் – ₹7,999', 'பிசினஸ் – ₹19,999', 'ஆன்லைன் ஸ்டோர் – ₹44,999+', 'இன்னும் தெரியவில்லை'],
               'பில்லிங் சாஃப்ட்வேர்': ['பேசிக் – ₹9,999', 'ப்ரோ – ₹29,999', 'பல கிளைகள்', 'இன்னும் தெரியவில்லை'],
               'வேறு ஏதாவது': ['Play Store வெளியீடு', 'SEO & Google Business', 'மெயின்டனன்ஸ்', 'லோகோ & பிராண்டிங்', 'மற்றவை'] },
      done: 'சரி! கீழே தட்டி WhatsApp-ல் அனுப்புங்கள். திட்டத்தையும் விலையையும் சொல்கிறோம்.',
      go: 'WhatsApp-ல் தொடருங்கள்', ph: 'அல்லது உங்கள் கேள்வியை எழுதுங்கள்…', send: 'அனுப்பு',
      msg: function (s, p) { return 'வணக்கம் Thea Capital! எனக்கு ' + s + (p ? ' (' + p + ')' : '') + ' வேண்டும்.'; },
      free: function (t) { return 'வணக்கம் Thea Capital! ' + t; },
      open: 'WhatsApp-ல் பேசுங்கள்', restart: 'மீண்டும் தொடங்கு'
    },
    hi: {
      title: 'Thea Capital', sub: 'WhatsApp पर बात करें',
      hi: 'नमस्ते! 👋 Thea Capital में आपका स्वागत है।', ask: 'आप क्या बनवाना चाहते हैं?',
      svc: [['📱', 'मोबाइल ऐप'], ['🌐', 'वेबसाइट'], ['🧾', 'बिलिंग सॉफ़्टवेयर'], ['🛠', 'कुछ और']],
      plan: 'बढ़िया! कौन-सा प्लान देख रहे हैं?',
      plans: { 'मोबाइल ऐप': ['स्टार्टर – ₹79,999', 'बिज़नेस – ₹1,99,999', 'बड़ा प्लेटफ़ॉर्म', 'अभी तय नहीं'],
               'वेबसाइट': ['स्टार्टर – ₹7,999', 'बिज़नेस – ₹19,999', 'ऑनलाइन स्टोर – ₹44,999+', 'अभी तय नहीं'],
               'बिलिंग सॉफ़्टवेयर': ['बेसिक – ₹9,999', 'प्रो – ₹29,999', 'कई ब्रांच', 'अभी तय नहीं'],
               'कुछ और': ['Play Store पब्लिशिंग', 'SEO और Google Business', 'मेंटेनेंस', 'लोगो और ब्रांडिंग', 'अन्य'] },
      done: 'ठीक है! नीचे टैप करके WhatsApp पर भेजें। हम प्लान और तय कीमत बताएँगे।',
      go: 'WhatsApp पर जारी रखें', ph: 'या अपना सवाल लिखें…', send: 'भेजें',
      msg: function (s, p) { return 'नमस्ते Thea Capital! मुझे ' + s + (p ? ' (' + p + ')' : '') + ' चाहिए।'; },
      free: function (t) { return 'नमस्ते Thea Capital! ' + t; },
      open: 'WhatsApp पर बात करें', restart: 'फिर से शुरू करें'
    }
  };
  var t = T[lang] || T.en;
  var usd = function () { return document.body.classList.contains('usd'); };

  var css = '\
.twa-btn{position:fixed;right:18px;bottom:18px;z-index:9999;width:60px;height:60px;border-radius:50%;border:0;background:#25D366;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.25);cursor:pointer;display:flex;align-items:center;justify-content:center}\
.twa-btn:hover{transform:scale(1.05)}.twa-btn svg{width:32px;height:32px}\
.twa-tip{position:fixed;right:88px;bottom:30px;z-index:9999;background:#fff;color:#0B1220;font:600 14px Inter,system-ui,sans-serif;padding:8px 12px;border-radius:10px;box-shadow:0 6px 18px rgba(0,0,0,.18);white-space:nowrap}\
.twa-panel{position:fixed;right:18px;bottom:90px;z-index:9999;width:min(370px,calc(100vw - 24px));max-height:min(560px,calc(100vh - 120px));display:none;flex-direction:column;background:#ECE5DD;border-radius:18px;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.3);font:15px/1.45 Inter,"Noto Sans Tamil","Noto Sans Devanagari",system-ui,sans-serif}\
.twa-panel.open{display:flex}\
.twa-head{background:#075E54;color:#fff;display:flex;align-items:center;gap:10px;padding:12px 14px}.twa-head b{display:block;font-size:16px}.twa-head small{opacity:.85;font-size:12.5px}\
.twa-av{width:40px;height:40px;border-radius:50%;background:#0B1220;display:flex;align-items:center;justify-content:center;flex:none}.twa-av svg{width:30px}\
.twa-x{margin-left:auto;background:none;border:0;color:#fff;font-size:24px;cursor:pointer;line-height:1}\
.twa-body{padding:14px;overflow-y:auto;flex:1;display:flex;flex-direction:column;gap:8px}\
.twa-m{max-width:85%;padding:8px 12px;border-radius:12px;background:#fff;color:#111;align-self:flex-start;box-shadow:0 1px 1px rgba(0,0,0,.08)}\
.twa-m.me{background:#DCF8C6;align-self:flex-end}\
.twa-opts{display:flex;flex-wrap:wrap;gap:6px;align-self:flex-start}\
.twa-opts button{border:1px solid #25D366;background:#fff;color:#075E54;border-radius:999px;padding:7px 12px;font:600 13.5px inherit;font-family:inherit;cursor:pointer}\
.twa-opts button:hover{background:#25D366;color:#fff}\
.twa-go{display:block;text-align:center;background:#25D366;color:#fff!important;text-decoration:none;font-weight:700;padding:11px;border-radius:12px;align-self:stretch}\
.twa-re{background:none;border:0;color:#075E54;font:600 13px inherit;font-family:inherit;cursor:pointer;align-self:center;text-decoration:underline}\
.twa-in{display:flex;gap:8px;padding:10px;background:#F0F0F0}.twa-in input{flex:1;border:0;border-radius:999px;padding:10px 14px;font:15px inherit;font-family:inherit;outline:none}\
.twa-in button{border:0;background:#075E54;color:#fff;border-radius:999px;padding:0 16px;font-weight:600;cursor:pointer;font-family:inherit}\
@media print{.twa-btn,.twa-tip,.twa-panel{display:none!important}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var ICON = '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#fff" d="M16 3C9 3 3.3 8.6 3.3 15.6c0 2.4.7 4.7 1.9 6.7L3 29l6.9-2.2c1.9 1 4 1.6 6.1 1.6 7 0 12.7-5.7 12.7-12.7S23 3 16 3zm0 23.2c-1.9 0-3.8-.5-5.4-1.5l-.4-.2-4.1 1.3 1.3-4-.3-.4c-1.1-1.7-1.7-3.6-1.7-5.7C5.4 9.8 10.2 5 16 5s10.6 4.8 10.6 10.6S21.8 26.2 16 26.2zm5.8-7.9c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-.3-.2-1.3-.5-2.5-1.6-.9-.8-1.6-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.5-.6c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8s1.2 3.2 1.4 3.5c.2.2 2.4 3.6 5.7 5 .8.3 1.4.5 1.9.7.8.3 1.5.2 2.1.1.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.4.2-1.5-.1-.2-.3-.3-.6-.4z"/></svg>';
  var MARK = '<svg viewBox="0 0 272 200" aria-hidden="true"><path d="M52 56 H70 L36 100 L70 144 H52 L18 100 Z" fill="#22D3EE"/><path d="M82 56 H167.7 L162.5 74 H82 Z" fill="#fff"/><path d="M114.5 73 H132.5 V144 H114.5 Z" fill="#fff"/><path d="M150 152 H167 L197 48 H180 Z" fill="#2F6BFF"/><path d="M202 56 H220 L254 100 L220 144 H202 L236 100 Z" fill="#22D3EE"/></svg>';

  var btn = document.createElement('button'); btn.className = 'twa-btn'; btn.type = 'button'; btn.setAttribute('aria-label', t.open); btn.innerHTML = ICON;
  var tip = document.createElement('div'); tip.className = 'twa-tip'; tip.textContent = t.open + ' 👋';
  var panel = document.createElement('div'); panel.className = 'twa-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', t.sub);
  panel.innerHTML = '<div class="twa-head"><div class="twa-av">' + MARK + '</div><div><b>' + t.title + '</b><small>' + t.sub + '</small></div><button class="twa-x" type="button" aria-label="Close">×</button></div><div class="twa-body"></div><form class="twa-in"><input type="text" placeholder="' + t.ph + '" aria-label="' + t.ph + '"><button type="submit">' + t.send + '</button></form>';
  document.body.appendChild(panel); document.body.appendChild(tip); document.body.appendChild(btn);
  var body = panel.querySelector('.twa-body');
  setTimeout(function () { tip.style.display = 'none'; }, 8000);

  function link(text) { return 'https://wa.me/' + NUM + '?text=' + encodeURIComponent(text + '\n(' + location.href.split('#')[0] + ')'); }
  function add(html, cls) { var d = document.createElement('div'); d.className = 'twa-m' + (cls ? ' ' + cls : ''); d.innerHTML = html; body.appendChild(d); body.scrollTop = body.scrollHeight; return d; }
  function opts(list, fn) {
    var w = document.createElement('div'); w.className = 'twa-opts';
    list.forEach(function (o) { var b = document.createElement('button'); b.type = 'button'; b.textContent = o; b.onclick = function () { w.remove(); add(o, 'me'); setTimeout(function () { fn(o); }, 350); }; w.appendChild(b); });
    body.appendChild(w); body.scrollTop = body.scrollHeight;
  }
  function fx(p) { // show USD equivalents on the English pricing page when USD is selected
    if (!usd()) return p;
    var m = { '₹79,999': '$1,999', '₹1,99,999': '$4,499', '₹7,999': '$199', '₹19,999': '$499', '₹44,999+': '$1,199+', '₹9,999': '$249', '₹29,999': '$749' };
    return p.replace(/₹[\d,]+\+?/, function (x) { return m[x] || x; });
  }
  function start() {
    body.innerHTML = '';
    add(t.hi); setTimeout(function () { add(t.ask); opts(t.svc.map(function (s) { return s[0] + ' ' + s[1]; }), function (choice) {
      var svc = choice.replace(/^\S+\s/, '');
      add(t.plan); opts(t.plans[svc].map(fx), function (plan) {
        add(t.done);
        var a = document.createElement('a'); a.className = 'twa-go'; a.target = '_blank'; a.rel = 'noopener'; a.href = link(t.msg(svc, plan)); a.textContent = '💬 ' + t.go; body.appendChild(a);
        var r = document.createElement('button'); r.className = 'twa-re'; r.type = 'button'; r.textContent = t.restart; r.onclick = start; body.appendChild(r);
        body.scrollTop = body.scrollHeight;
      });
    }); }, 300);
  }
  var started = false;
  function toggle(open) {
    var o = open === undefined ? !panel.classList.contains('open') : open;
    panel.classList.toggle('open', o); tip.style.display = 'none';
    if (o && !started) { started = true; start(); }
  }
  btn.onclick = function () { toggle(); };
  panel.querySelector('.twa-x').onclick = function () { toggle(false); };
  panel.querySelector('form').onsubmit = function (e) {
    e.preventDefault(); var i = this.querySelector('input'); var v = i.value.trim(); if (!v) return;
    window.open(link(t.free(v)), '_blank', 'noopener'); i.value = '';
  };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') toggle(false); });
  // Any link with data-wa opens the assistant instead of navigating
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('[data-wa]'); if (a) { e.preventDefault(); toggle(true); } });
  /* Contact chooser: every mailto link asks "WhatsApp or Email?" */
  var C = {
    en: { q: 'How would you like to contact us?', wa: 'WhatsApp', em: 'Email', waS: 'Chat now · +91 91598 89998', emS: 'admin@theacapital.in', pre: 'Hi Thea Capital! I would like a quote for: ', gen: 'Hi Thea Capital! I would like to know more about your services.' },
    ta: { q: 'எப்படித் தொடர்பு கொள்ள விரும்புகிறீர்கள்?', wa: 'WhatsApp', em: 'ஈமெயில்', waS: 'இப்போதே பேசுங்கள் · +91 91598 89998', emS: 'admin@theacapital.in', pre: 'வணக்கம் Thea Capital! இதற்கு விலை விவரம் வேண்டும்: ', gen: 'வணக்கம் Thea Capital! உங்கள் சேவைகள் பற்றி அறிய விரும்புகிறேன்.' },
    hi: { q: 'आप हमसे कैसे संपर्क करना चाहेंगे?', wa: 'WhatsApp', em: 'ईमेल', waS: 'अभी बात करें · +91 91598 89998', emS: 'admin@theacapital.in', pre: 'नमस्ते Thea Capital! मुझे इसका कोटेशन चाहिए: ', gen: 'नमस्ते Thea Capital! मैं आपकी सेवाओं के बारे में जानना चाहता/चाहती हूँ।' }
  };
  var c = C[lang] || C.en;
  var cs = document.createElement('style');
  cs.textContent = '.tch-o{position:fixed;inset:0;z-index:10000;background:rgba(11,18,32,.55);backdrop-filter:blur(3px);display:none;align-items:center;justify-content:center;padding:16px}.tch-o.open{display:flex}' +
    '.tch{background:#fff;border-radius:20px;width:min(400px,100%);padding:26px 22px 20px;position:relative;box-shadow:0 24px 60px rgba(0,0,0,.35);font-family:Inter,"Noto Sans Tamil","Noto Sans Devanagari",system-ui,sans-serif;background-image:linear-gradient(90deg,#22D3EE,#2F6BFF);background-repeat:no-repeat;background-size:100% 4px;background-color:#fff}' +
    '.tch h3{margin:0 30px 6px 0;font:700 20px Sora,"Noto Sans Tamil","Noto Sans Devanagari",sans-serif;color:#0B1220}.tch p{margin:0 0 16px;color:#5B6475;font-size:14.5px}' +
    '.tch a.o{display:flex;align-items:center;gap:14px;text-decoration:none;border-radius:14px;padding:14px 16px;margin-bottom:10px;color:#fff;font-weight:700;font-size:17px}.tch a.o small{display:block;font-weight:500;font-size:13px;opacity:.9}' +
    '.tch a.w{background:#25D366}.tch a.e{background:linear-gradient(90deg,#22D3EE,#2F6BFF)}.tch a.o:hover{filter:brightness(1.05)}.tch a.o svg{width:30px;height:30px;flex:none}' +
    '.tch .x{position:absolute;right:12px;top:10px;border:0;background:none;font-size:26px;color:#5B6475;cursor:pointer}';
  document.head.appendChild(cs);
  var MAIL = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>';
  var ov = document.createElement('div'); ov.className = 'tch-o';
  ov.innerHTML = '<div class="tch" role="dialog" aria-modal="true"><button class="x" type="button" aria-label="Close">×</button><h3>' + c.q + '</h3><p></p>' +
    '<a class="o w" target="_blank" rel="noopener">' + ICON + '<span>' + c.wa + '<small>' + c.waS + '</small></span></a>' +
    '<a class="o e">' + MAIL + '<span>' + c.em + '<small>' + c.emS + '</small></span></a></div>';
  document.body.appendChild(ov);
  var close = function () { ov.classList.remove('open'); };
  ov.onclick = function (e) { if (e.target === ov || e.target.className === 'x') close(); };
  ov.querySelector('a.w').addEventListener('click', function () { setTimeout(close, 300); });
  ov.querySelector('a.e').addEventListener('click', function () { setTimeout(close, 300); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="mailto:"]');
    if (!a || a.closest('.tch')) return;
    e.preventDefault();
    var href = a.getAttribute('href'), subj = '';
    var m = href.match(/[?&]subject=([^&]*)/); if (m) { try { subj = decodeURIComponent(m[1]); } catch (x) { subj = m[1]; } }
    subj = subj.replace(/^Quote:\s*/, '').replace(/^(Quote request|விலை விவரம்).*$/, '');
    var plan = a.closest('.plan'), price = '';
    if (plan) { var all = plan.querySelectorAll('.price ' + (usd() ? '.us' : '.in')); if (all.length) price = all[all.length - 1].textContent.trim(); }
    var text = subj ? c.pre + subj + (price ? ' (' + price + ')' : '') : c.gen;
    ov.querySelector('p').textContent = subj ? subj + (price ? ' · ' + price : '') : '';
    ov.querySelector('a.w').href = link(text);
    ov.querySelector('a.e').href = href;
    ov.classList.add('open');
  });
})();
