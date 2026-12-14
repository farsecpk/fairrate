// FarSec FairRate: is the money changer's rate fair? Runs in the browser.
// Reference rates come from rates.php (mid-market, PKR per 1 unit). Nothing the visitor types is sent anywhere.
(function () {
  'use strict';

  const NAMES = {
    USD: 'US dollar', EUR: 'Euro', GBP: 'British pound', SAR: 'Saudi riyal', AED: 'UAE dirham',
    QAR: 'Qatari riyal', KWD: 'Kuwaiti dinar', OMR: 'Omani rial', BHD: 'Bahraini dinar', CAD: 'Canadian dollar',
    AUD: 'Australian dollar', CHF: 'Swiss franc', CNY: 'Chinese yuan', TRY: 'Turkish lira', MYR: 'Malaysian ringgit', JPY: 'Japanese yen'
  };
  // Fair margin bands for cash at a licensed exchange company: [fair up to, acceptable up to] in percent.
  // Main currencies trade with thin spreads; less traded notes cost more to hold, so dealers need a wider band.
  const BAND = { USD: [2, 4], EUR: [2, 4], GBP: [2, 4], SAR: [2, 4], AED: [2, 4],
    QAR: [2.5, 5], KWD: [2.5, 5], OMR: [2.5, 5], BHD: [2.5, 5], CAD: [2.5, 5], AUD: [2.5, 5], CHF: [2.5, 5],
    CNY: [3.5, 7], TRY: [3.5, 7], MYR: [3.5, 7], JPY: [3.5, 7] };
  const TOO_GOOD = 2; // a rate more than 2% better than the reference is a warning sign

  const $ = (id) => document.getElementById(id);
  const form = $('fr-form'), cur = $('fr-cur'), amt = $('fr-amount'), offer = $('fr-offer'), out = $('fr-result');
  const table = $('fr-table'), stamp = $('fr-updated');
  if (!form) return;

  let RATES = null;
  const pkr = (n) => 'Rs ' + Math.round(n).toLocaleString('en-PK');
  const r2 = (n, d) => Number(n).toLocaleString('en-PK', { minimumFractionDigits: d, maximumFractionDigits: d });
  const dp = (c) => (RATES && RATES[c] < 5 ? 4 : 2);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  function side() { return form.querySelector('input[name="fr-side"]:checked').value; } // 'sell' = I have foreign cash

  function fairLimits(c) {
    const mid = RATES[c], b = BAND[c] || [3.5, 7];
    return { mid, b, buyMin: mid * (1 - b[0] / 100), sellMax: mid * (1 + b[0] / 100) };
  }

  function renderTable() {
    table.textContent = '';
    for (const c of Object.keys(NAMES)) {
      if (!RATES[c]) continue;
      const f = fairLimits(c), d = dp(c), tr = el('tr');
      const th = el('th'); th.scope = 'row'; th.append(el('strong', null, c), el('span', 'fr-name', ' ' + NAMES[c]));
      tr.append(th, el('td', null, r2(f.mid, d)), el('td', null, r2(f.buyMin, d)), el('td', null, r2(f.sellMax, d)));
      table.append(tr);
    }
  }

  function fillCurrencies() {
    const keep = cur.value || 'SAR';
    cur.textContent = '';
    for (const c of Object.keys(NAMES)) if (RATES[c]) { const o = el('option', null, c + ' - ' + NAMES[c]); o.value = c; cur.append(o); }
    cur.value = RATES[keep] ? keep : 'USD';
    syncPlaceholder();
  }

  function syncPlaceholder() {
    if (!RATES) return;
    const c = cur.value, d = dp(c);
    offer.placeholder = 'e.g. ' + r2(side() === 'sell' ? fairLimits(c).buyMin : fairLimits(c).sellMax, d);
    $('fr-cur-label').textContent = c;
  }

  function check(e) {
    if (e) e.preventDefault();
    out.textContent = '';
    if (!RATES) { out.append(el('p', 'fr-warn', 'Reference rates have not loaded yet. Please wait a moment and try again.')); return; }
    const c = cur.value, amount = parseFloat(String(amt.value).replace(/,/g, '')), rate = parseFloat(String(offer.value).replace(/,/g, ''));
    if (!(amount > 0) || !(rate > 0)) { out.append(el('p', 'fr-warn', 'Enter the amount and the rate the money changer offered you.')); out.focus(); return; }
    const f = fairLimits(c), s = side(), d = dp(c);
    if (rate > f.mid * 3 || rate < f.mid / 3) { out.append(el('p', 'fr-warn', 'That rate is far from the ' + c + ' reference of ' + r2(f.mid, d) + '. Check that you picked the right currency and typed the rupees per 1 ' + c + '.')); out.focus(); return; }

    // loss > 0 means you get less than the reference value
    const lossPct = s === 'sell' ? (f.mid - rate) / f.mid * 100 : (rate - f.mid) / f.mid * 100;
    const refPkr = amount * f.mid, gotPkr = amount * rate, lossPkr = Math.abs(refPkr - gotPkr);
    const fairRate = s === 'sell' ? f.buyMin : f.sellMax;
    let level, title, text;
    if (lossPct < -TOO_GOOD) {
      level = 'warn'; title = 'Too good to be true?';
      text = 'This rate is ' + r2(-lossPct, 1) + '% better than the market reference. Licensed exchange companies rarely beat it. Street dealers sometimes use a great rate to pass fake or old notes, short-count, or take money "to bring the cash". Deal only at a licensed exchange company, count every note in front of them and take a printed receipt.';
    } else if (lossPct <= f.b[0]) {
      level = 'fair'; title = 'Fair rate';
      text = 'The margin is ' + r2(Math.max(lossPct, 0), 1) + '%, within the normal range for ' + c + ' cash. Go ahead, and take a printed receipt.';
    } else if (lossPct <= f.b[1]) {
      level = 'ask'; title = 'A bit high: ask for better';
      text = 'The margin is ' + r2(lossPct, 1) + '%. Ask for ' + r2(fairRate, d) + ' or check one more licensed exchange company nearby. Most will move when you show the reference rate.';
    } else {
      level = 'poor'; title = 'Poor rate';
      text = 'The margin is ' + r2(lossPct, 1) + '%, well above the normal ' + r2(f.b[0], 1) + '%. A licensed exchange company should offer about ' + r2(fairRate, d) + '. Walk away and compare.';
    }

    const box = el('div', 'fr-verdict fr-' + level);
    box.append(el('h3', null, title), el('p', null, text));
    const facts = el('ul', 'fr-facts');
    const li = (k, v) => { const i = el('li'); i.append(el('span', null, k), el('strong', null, v)); facts.append(i); };
    li(s === 'sell' ? 'You receive' : 'You pay', pkr(gotPkr));
    li('At the reference rate', pkr(refPkr));
    li(lossPct >= 0 ? 'Margin you pay' : 'Above reference', pkr(lossPkr) + ' (' + r2(Math.abs(lossPct), 1) + '%)');
    li(s === 'sell' ? 'Fair rate: at least' : 'Fair rate: at most', r2(fairRate, d) + ' per ' + c);
    box.append(facts);

    if (level === 'ask' || level === 'poor') {
      const say = 'Bhai, aaj ka ' + c + ' reference rate ' + r2(f.mid, d) + ' hai (FarSec FairRate). Aap ' + r2(rate, d) + ' de rahe ho, ye ' + r2(lossPct, 1) + '% ka farq hai. ' + r2(fairRate, d) + ' kar do to deal pakki, receipt ke saath.';
      const sayBox = el('div', 'fr-say');
      sayBox.append(el('p', 'fr-say-h', 'Say this at the counter (Roman Urdu)'), el('blockquote', null, say));
      const btn = el('button', 'btn-outline', 'Copy');
      btn.type = 'button';
      btn.addEventListener('click', () => { navigator.clipboard && navigator.clipboard.writeText(say).then(() => { btn.textContent = 'Copied'; }); });
      sayBox.append(btn);
      box.append(sayBox);
    }
    out.append(box);
    out.focus();
  }

  form.addEventListener('submit', check);
  cur.addEventListener('change', syncPlaceholder);
  form.querySelectorAll('input[name="fr-side"]').forEach((r) => r.addEventListener('change', syncPlaceholder));

  fetch('rates.php', { headers: { Accept: 'application/json' } })
    .then((r) => r.ok ? r.json() : Promise.reject(r.status))
    .then((d) => {
      if (!d || !d.rates || !d.rates.USD) throw new Error('bad data');
      RATES = d.rates;
      const t = new Date(d.updated);
      stamp.textContent = 'Reference updated ' + (isNaN(t) ? d.updated : t.toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' })) + (d.stale ? ' (latest available)' : '') + '.';
      fillCurrencies();
      renderTable();
    })
    .catch(() => { stamp.textContent = 'Reference rates could not load right now. Please refresh in a minute.'; });
})();
