/* أحمد علام — حاسبات ضريبية: منطق الحاسبات + تثبيت التطبيق */
(function () {
  'use strict';

  var fmt = function (n) {
    if (!isFinite(n)) return '—';
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(n);
  };
  var fmt2 = function (n) {
    if (!isFinite(n)) return '—';
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n);
  };
  var pct = function (n) {
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n) + '٪';
  };
  var el = function (id) { return document.getElementById(id); };

  /* ---------- الضريبة المبسطة: قانون ٦ لسنة ٢٠٢٥، مادة ١٠ ---------- */
  var BANDS = [
    { upTo: 500000, rate: 0.004, label: 'أقل من ٥٠٠ ألف جنيه' },
    { upTo: 2000000, rate: 0.005, label: 'من ٥٠٠ ألف إلى أقل من ٢ مليون جنيه' },
    { upTo: 3000000, rate: 0.0075, label: 'من ٢ إلى أقل من ٣ ملايين جنيه' },
    { upTo: 10000000, rate: 0.01, label: 'من ٣ إلى أقل من ١٠ ملايين جنيه' },
    { upTo: 20000000, rate: 0.015, label: 'من ١٠ إلى ٢٠ مليون جنيه' }
  ];
  var MAX_TURNOVER = 20000000;

  function bandFor(turnover) {
    for (var i = 0; i < BANDS.length; i++) {
      if (turnover < BANDS[i].upTo || (i === BANDS.length - 1 && turnover <= BANDS[i].upTo)) return BANDS[i];
    }
    return null;
  }

  function initSimplified() {
    var form = el('simplified-form');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = el('simplified-err');
      var raw = el('turnover').value;
      var turnover = Number(String(raw).replace(/[^0-9.]/g, ''));
      err.classList.remove('show');
      el('simplified-result').classList.remove('show');

      if (!raw || !isFinite(turnover) || turnover <= 0) {
        err.textContent = 'اكتب حجم الأعمال السنوي بالجنيه (رقم أكبر من صفر).';
        err.classList.add('show');
        return;
      }
      if (turnover > MAX_TURNOVER) {
        err.textContent = 'حجم الأعمال أكثر من ٢٠ مليون جنيه، فالنظام المبسط في قانون ٦ لسنة ٢٠٢٥ ما ينطبقش على المشروع في الحالة دي. راجع محاسبك عن النظام العادي.';
        err.classList.add('show');
        return;
      }
      var band = bandFor(turnover);
      var tax = turnover * band.rate;
      var eff = (tax / turnover) * 100;

      el('taxOut').textContent = fmt(Math.round(tax));
      el('bandOut').textContent = band.label;
      el('rateOut').textContent = pct(band.rate * 100);
      el('turnoverOut').textContent = fmt(turnover) + ' جنيه';
      el('effOut').textContent = pct(eff);
      el('simplified-note').innerHTML = '<strong>ملاحظة:</strong> الضريبة محسوبة على حجم الأعمال (مش على الأرباح) ومقرّبة لأقرب جنيه. ' +
        'الانضمام للنظام بيتم بطلب، والشريحة بتتحدد بحجم الأعمال السنوي المعتمد في إقرارك.';

      var rows = document.querySelectorAll('#bandsTable tbody tr');
      var idx = BANDS.indexOf(band);
      rows.forEach(function (tr, i) { tr.classList.toggle('hit', i === idx); });

      el('simplified-result').classList.add('show');
    });
  }

  /* ---------- مقابل التأخير: مادة ١١٠ + مادة ٤٥ مكررًا ---------- */
  var YEARLY_RATE = { 2021: 10.75, 2022: 10.75, 2023: 18.75, 2024: 21.75, 2025: 29.75, 2026: 22.5 };
  var FREE_LIMIT = 200;   /* أول ٢٠٠ جنيه لا يُحسب عليها مقابل تأخير */
  var CAP_RATIO = 1;      /* الحد الأقصى ١٠٠٪ من أصل الضريبة */
  var RELIEF = 0.30;      /* إعفاء ٣٠٪ عند الاتفاق قبل قرار لجنة الطعن */

  function parseDate(v) {
    if (!v) return null;
    var p = v.split('-');
    if (p.length !== 3) return null;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return isNaN(d.getTime()) ? null : d;
  }
  function addDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
  function addMonths(d, n) { var x = new Date(d.getTime()); x.setMonth(x.getMonth() + n); return x; }
  function fullMonths(from, to) {
    var m = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
    if (to.getDate() < from.getDate()) m -= 1;
    return Math.max(0, m);
  }

  function initPenalty() {
    var form = el('penalty-form');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = el('penalty-err');
      err.classList.remove('show');
      el('penalty-result').classList.remove('show');

      var tax = Number(String(el('taxAmount').value).replace(/[^0-9.]/g, ''));
      var due = parseDate(el('dueDate').value);
      var pay = parseDate(el('payDate').value);
      var agreement = el('agreement').checked;

      if (!isFinite(tax) || tax <= 0) { err.textContent = 'اكتب مبلغ الضريبة المستحقة بالجنيه.'; err.classList.add('show'); return; }
      if (!due || !pay) { err.textContent = 'اختار تاريخ آخر يوم للسداد وتاريخ السداد الفعلي.'; err.classList.add('show'); return; }
      if (pay.getTime() < due.getTime()) { err.textContent = 'تاريخ السداد قبل تاريخ الاستحقاق، فمفيش تأخير.'; err.classList.add('show'); return; }

      var start = addDays(due, 1);
      var months = fullMonths(start, pay);
      var base = Math.max(0, tax - FREE_LIMIT);

      if (months === 0 || base === 0) {
        el('penaltyOut').textContent = '0';
        el('monthsOut').textContent = '٠';
        el('baseOut').textContent = fmt(base) + ' جنيه';
        el('rateOut').textContent = '—';
        el('beforeCapOut').textContent = '—';
        el('reliefOut').textContent = '—';
        el('totalOut').textContent = fmt(Math.round(tax)) + ' جنيه';
        el('yearsWrap').hidden = true;
        el('penalty-note').innerHTML = '<strong>ملاحظة:</strong> ' +
          (base === 0 ? 'الضريبة المستحقة لا تزيد على ٢٠٠ جنيه، فلا يُستحق مقابل تأخير.' : 'التأخير أقل من شهر كامل، وكسور الشهر لا تُحسب، فلا يُستحق مقابل تأخير.');
        el('penalty-result').classList.add('show');
        return;
      }

      var byYear = {};
      var total = 0;
      var missing = null;
      for (var i = 0; i < months; i++) {
        var md = addMonths(start, i);
        var y = md.getFullYear();
        if (!YEARLY_RATE[y]) { missing = y; }
        var r = YEARLY_RATE[y] || YEARLY_RATE[2026];
        var part = base * (r / 1200);
        byYear[y] = byYear[y] || { months: 0, rate: r, amount: 0 };
        byYear[y].months += 1;
        byYear[y].amount += part;
        total += part;
      }
      if (missing) {
        err.textContent = 'السعر السنوي لمقابل التأخير مش متاح في الحاسبة للسنة ' + missing + '. راجع الكتاب الدوري للمصلحة عن السنة دي قبل الحساب.';
        err.classList.add('show');
        return;
      }

      var beforeCap = Math.floor(total);
      var capped = Math.min(beforeCap, Math.floor(tax * CAP_RATIO));
      var reliefAmount = agreement ? Math.floor(capped * RELIEF) : 0;
      var finalPenalty = capped - reliefAmount;

      var years = Object.keys(byYear).sort();
      var ratesText = years.map(function (y) { return pct(byYear[y].rate); }).join(' / ');
      var tbody = document.querySelector('#yearsTable tbody');
      tbody.innerHTML = '';
      years.forEach(function (y) {
        var row = byYear[y];
        var tr = document.createElement('tr');
        tr.innerHTML = '<td>' + y + '</td><td>' + row.months + '</td><td>' + pct(row.rate) + '</td><td>' + fmt(Math.floor(row.amount)) + ' جنيه</td>';
        tbody.appendChild(tr);
      });
      el('yearsWrap').hidden = false;

      el('penaltyOut').textContent = fmt(finalPenalty);
      el('monthsOut').textContent = String(months) + ' شهر';
      el('baseOut').textContent = fmt(base) + ' جنيه';
      el('rateOut').textContent = ratesText;
      el('beforeCapOut').textContent = fmt(beforeCap) + ' جنيه';
      el('reliefOut').textContent = agreement ? '−' + fmt(reliefAmount) + ' جنيه' : 'لا ينطبق';
      el('totalOut').textContent = fmt(Math.round(tax) + finalPenalty) + ' جنيه';

      var notes = [];
      if (beforeCap > capped) notes.push('تم تطبيق الحد الأقصى: مقابل التأخير ما يتعداش ١٠٠٪ من أصل الضريبة (المادة ٤٥ مكررًا).');
      if (agreement) notes.push('الإعفاء ٣٠٪ محسوب على المبلغ بعد تطبيق الحد الأقصى، ومشروطه سداد الضريبة والاتفاق قبل قرار لجنة الطعن.');
      notes.push('الشهور الناقصة والكسور في الجنيه مستبعدة من الحساب.');
      el('penalty-note').innerHTML = '<strong>ملاحظات:</strong> ' + notes.join(' ');

      el('penalty-result').classList.add('show');
    });
  }

  /* ---------- المرتب: قانون ٧ لسنة ٢٠٢٤ للضريبة + قانون ١٤٨ لسنة ٢٠١٩ للتأمينات ----------
     كل الأرقام القانونية في assets/payroll-rules.js — لو القانون اتغير بيتعدل هناك وبس. */
  var RULES = window.PAYROLL_RULES || {
    defaultYear: 'auto',
    tax: {
      personalExemption: 20000,
      personalExemptionDisabled: 30000,
      privatePremiums: { capRatio: 0.15, cap: 10000 },
      bands: null
    },
    years: {
      2026: {
        effective: 'سارية من ١ يناير ٢٠٢٦',
        ins: { min: 2700, max: 16700, employee: 0.11, employer: 0.1875 },
        health: { employee: 0.01, employer: 0.04, min: 50 },
        martyrsFund: 0.0005,
        minWage: 7000
      }
    },
    growth: { insLimitPerYear: 0.15 },
    reviewed: ''
  };
  var TAX = RULES.tax || {};
  var payState = null;
  var payRecalc = null;

  function payYearKeys() {
    var ys = [];
    for (var k in (RULES.years || {})) {
      if (Object.prototype.hasOwnProperty.call(RULES.years, k)) ys.push(Number(k));
    }
    return ys.sort(function (a, b) { return a - b; });
  }

  function payDefaultYear() {
    var ys = payYearKeys();
    if (!ys.length) return RULES.year || new Date().getFullYear();
    if (RULES.defaultYear && RULES.defaultYear !== 'auto') return Number(RULES.defaultYear);
    var now = new Date().getFullYear(), pick = ys[0];
    for (var i = 0; i < ys.length; i++) { if (ys[i] <= now) pick = ys[i]; }
    return pick;
  }

  function payYearCfg(y) {
    var ys = payYearKeys(), pick = ys[0], i;
    for (i = 0; i < ys.length; i++) { if (ys[i] <= y) pick = ys[i]; }
    return RULES.years[pick];
  }

  function payFlat(y) {
    var c = payYearCfg(y) || RULES.years[payYearKeys()[0]];
    return {
      year: y,
      insMin: c.ins.min, insMax: c.ins.max,
      eeRate: c.ins.employee, erRate: c.ins.employer,
      martyrsRate: c.martyrsFund,
      healthEe: c.health.employee, healthEr: c.health.employer, healthMin: c.health.min,
      minWage: c.minWage || 0,
      effective: c.effective || '',
      exempt: TAX.personalExemption, exemptDisabled: TAX.personalExemptionDisabled,
      premCapRatio: TAX.privatePremiums.capRatio, premCap: TAX.privatePremiums.cap
    };
  }

  var PAY = payFlat(payDefaultYear());

  function payUseYear(y) {
    var f = payFlat(y);
    for (var k in f) { if (Object.prototype.hasOwnProperty.call(f, k)) PAY[k] = f[k]; }
    PAY.year = y;
    return PAY;
  }

  function payProjFlat(baseYear, i, prev) {
    var y = baseYear + i;
    if (RULES.years && RULES.years[y]) return payFlat(y);
    var g = (RULES.growth && RULES.growth.insLimitPerYear) || 0.15;
    var out = {};
    for (var k in prev) { if (Object.prototype.hasOwnProperty.call(prev, k)) out[k] = prev[k]; }
    out.year = y;
    out.insMin = Math.ceil(prev.insMin * (1 + g) / 100) * 100;
    out.insMax = Math.ceil(prev.insMax * (1 + g) / 100) * 100;
    out.effective = '';
    return out;
  }

  function payNum(id) {
    var n = el(id);
    if (!n) return 0;
    var v = parseFloat(String(n.value).replace(/[^0-9.]/g, ''));
    return isFinite(v) ? v : 0;
  }

  function payClone(o, gross) {
    var c = {}, k;
    for (k in o) { if (Object.prototype.hasOwnProperty.call(o, k)) c[k] = o[k]; }
    c.gross = gross;
    return c;
  }

  function payInsWage(gross, o, cfg) {
    if (!o.insured) return 0;
    var w = o.insSame ? gross : o.insWage;
    if (!isFinite(w) || w <= 0) w = gross;
    return Math.min(cfg.insMax, Math.max(cfg.insMin, w));
  }

  function payCompute(o, cfg) {
    cfg = cfg || PAY;
    var gross = o.gross;
    var wage = payInsWage(gross, o, cfg);
    var eeInsM = wage * cfg.eeRate;
    var martyrsM = o.martyrs ? gross * cfg.martyrsRate : 0;
    var healthEeM = o.health ? gross * cfg.healthEe : 0;
    var erInsM = wage * cfg.erRate;
    var healthErM = o.health ? Math.max((wage || gross) * cfg.healthEr, cfg.healthMin) : 0;

    var annualGross = gross * 12 + o.bonus;
    var eeInsY = eeInsM * 12;
    var healthY = healthEeM * 12;
    var beforePrem = annualGross - eeInsY - healthY;
    var premCap = Math.max(0, Math.min(cfg.premCap, beforePrem * cfg.premCapRatio));
    var prem = Math.min(Math.max(0, o.privateIns), premCap);
    var exempt = o.disabled ? cfg.exemptDisabled : cfg.exempt;
    var taxable = Math.max(0, Math.floor((beforePrem - prem - exempt) / 10) * 10);
    var calc = incomeTax(taxable);
    var annualTax = calc.total;
    var monthlyTax = annualTax / 12;
    var net = gross - eeInsM - martyrsM - healthEeM - monthlyTax;

    var taxableNoBonus = Math.max(0, Math.floor((beforePrem - o.bonus - prem - exempt) / 10) * 10);
    var taxNoBonus = incomeTax(taxableNoBonus).total;

    return {
      cfg: cfg, gross: gross, wage: wage, eeInsM: eeInsM, martyrsM: martyrsM, healthEeM: healthEeM,
      monthlyTax: monthlyTax, net: net, annualGross: annualGross, eeInsY: eeInsY, healthY: healthY,
      premCap: premCap, prem: prem, exempt: exempt, taxable: taxable, annualTax: annualTax,
      erInsM: erInsM, healthErM: healthErM, erTotal: gross + erInsM + healthErM,
      slices: calc.rows, bonusTax: annualTax - taxNoBonus
    };
  }

  function paySolveGross(target, o, cfg) {
    var lo = 0, hi = Math.max(2000, target * 3), mid, i, r;
    for (i = 0; i < 90; i++) {
      mid = (lo + hi) / 2;
      r = payCompute(payClone(o, mid), cfg).net;
      if (r < target) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function payFill(ul, rows) {
    ul.innerHTML = '';
    for (var i = 0; i < rows.length; i++) {
      var li = document.createElement('li');
      li.innerHTML = '<span>' + rows[i][0] + '</span><b>' + rows[i][1] + '</b>';
      ul.appendChild(li);
    }
  }

  /* ---------- عناوين القواعد وسنة القواعد ---------- */
  function payRefreshLabels() {
    var ys = payYearKeys();
    var sel = el('rulesYearSelect');
    if (sel && ys.length) {
      if (!sel.options.length) {
        for (var i = 0; i < ys.length; i++) {
          var opt = document.createElement('option');
          opt.value = String(ys[i]);
          opt.textContent = 'سنة ' + ys[i];
          sel.appendChild(opt);
        }
      }
      sel.value = String(PAY.year);
    }
    var y1 = el('rulesYear'); if (y1) y1.textContent = PAY.year;
    var y2 = el('eyebrowYear'); if (y2) y2.textContent = PAY.year;
    var y3 = el('psYear'); if (y3) y3.textContent = PAY.year;
    var line = el('rulesLine');
    if (line) {
      line.innerHTML = [
        '<span>أجر الاشتراك من <b>' + fmt(PAY.insMin) + '</b> إلى <b>' + fmt(PAY.insMax) + '</b> جنيه</span>',
        '<span>العامل <b>' + pct(PAY.eeRate * 100) + '</b></span>',
        '<span>صاحب العمل <b>' + pct(PAY.erRate * 100) + '</b></span>',
        '<span>صندوق الشهداء <b>' + pct(PAY.martyrsRate * 100) + '</b></span>',
        '<span>صحي شامل: العامل <b>' + pct(PAY.healthEe * 100) + '</b></span>',
        '<span>صحي شامل: صاحب العمل <b>' + pct(PAY.healthEr * 100) + '</b> (حد أدنى ' + fmt(PAY.healthMin) + ' جنيه)</span>'
      ].join('');
    }
    var eff = el('rulesEffective');
    if (eff) eff.textContent = PAY.effective || ('سارية من ١ يناير ' + PAY.year);
    var rv = el('rulesReviewed');
    if (rv) rv.textContent = RULES.reviewed || '';
    var mw = el('rulesMinWage');
    if (mw) {
      if (PAY.minWage) { mw.hidden = false; mw.textContent = 'الحد الأدنى لأجور القطاع الخاص ' + fmt(PAY.minWage) + ' جنيه'; }
      else mw.hidden = true;
    }
    var nextYear = el('rulesNextYear');
    if (nextYear) {
      var future = null;
      for (var j = 0; j < ys.length; j++) { if (ys[j] > PAY.year) { future = ys[j]; break; } }
      if (future) {
        var f = payFlat(future);
        nextYear.hidden = false;
        nextYear.innerHTML = 'قواعد ' + future + ' جاهزة في نفس الملف: أجر الاشتراك ' + fmt(f.insMin) + '–' + fmt(f.insMax) +
          ' جنيه، والعامل ' + pct(f.eeRate * 100) + ' وصاحب العمل ' + pct(f.erRate * 100) + '.';
      } else {
        nextYear.hidden = true;
      }
    }
  }

  function initRules() {
    payUseYear(payDefaultYear());
    var sel = el('rulesYearSelect');
    if (sel) {
      sel.addEventListener('change', function () {
        payUseYear(Number(sel.value));
        payRefreshLabels();
        el('projWrap').hidden = true;
        el('proj-note').hidden = true;
        el('eos-result').classList.remove('show');
        if (payRecalc) payRecalc();
      });
    }
    payRefreshLabels();
  }

  function initPayroll() {
    var form = el('payroll-form');
    if (!form) return;
    var mode = 'gross';
    var bG = el('modeGross'), bN = el('modeNet');

    function setMode(m) {
      mode = m;
      bG.classList.toggle('active', m === 'gross');
      bN.classList.toggle('active', m === 'net');
      bG.setAttribute('aria-selected', m === 'gross' ? 'true' : 'false');
      bN.setAttribute('aria-selected', m === 'net' ? 'true' : 'false');
      el('grossField').hidden = m !== 'gross';
      el('netField').hidden = m !== 'net';
      el('payroll-result').classList.remove('show');
      el('payroll-err').classList.remove('show');
    }
    bG.addEventListener('click', function () { setMode('gross'); });
    bN.addEventListener('click', function () { setMode('net'); });

    function syncIns() {
      var insured = el('insured').checked;
      el('insWageWrap').hidden = !insured;
      el('insWageField').hidden = !insured || el('insSame').checked;
      el('payroll-result').classList.remove('show');
    }
    el('insured').addEventListener('change', syncIns);
    el('insSame').addEventListener('change', syncIns);
    syncIns();

    function readOpts(gross) {
      return {
        gross: gross,
        insured: el('insured').checked,
        insSame: el('insSame').checked,
        insWage: payNum('insWage'),
        martyrs: el('martyrs').checked,
        health: el('health').checked,
        disabled: el('disabled').checked,
        privateIns: payNum('privateIns'),
        bonus: payNum('bonus')
      };
    }

    function render(r, target) {
      var o = r.opts, cfg = r.cfg;
      if (mode === 'net') {
        el('netOut').textContent = fmt2(Math.round(r.gross * 100) / 100);
        el('netLabel').textContent = 'جنيه إجمالي شهري مطلوب مقابل صافي ' + fmt2(target) + ' ج.م';
      } else {
        el('netOut').textContent = fmt2(Math.round(r.net * 100) / 100);
        el('netLabel').textContent = 'جنيه صافي شهري';
      }

      var rows = [];
      rows.push(['إجمالي المرتب الشهري', fmt2(r.gross) + ' جنيه']);
      if (o.insured) {
        rows.push(['أجر الاشتراك التأميني', fmt2(r.wage) + ' جنيه' + (r.wage >= cfg.insMax ? ' (الحد الأقصى)' : '')]);
        rows.push(['حصة العامل في التأمينات ' + pct(cfg.eeRate * 100), '− ' + fmt2(Math.round(r.eeInsM * 100) / 100) + ' جنيه']);
      } else {
        rows.push(['حصة العامل في التأمينات', 'لا ينطبق (غير مؤمّن عليه)']);
      }
      if (o.martyrs) rows.push(['صندوق الشهداء ' + pct(cfg.martyrsRate * 100), '− ' + fmt2(Math.round(r.martyrsM * 100) / 100) + ' جنيه']);
      if (o.health) rows.push(['التأمين الصحي الشامل ' + pct(cfg.healthEe * 100), '− ' + fmt2(Math.round(r.healthEeM * 100) / 100) + ' جنيه']);
      rows.push(['ضريبة كسب العمل الشهرية', '− ' + fmt2(Math.round(r.monthlyTax * 100) / 100) + ' جنيه']);
      rows.push(['إجمالي الخصومات', '− ' + fmt2(Math.round((r.gross - r.net) * 100) / 100) + ' جنيه']);
      rows.push(['<b>صافي المرتب الشهري</b>', '<b>' + fmt2(Math.round(r.net * 100) / 100) + ' جنيه</b>']);
      payFill(el('payRows'), rows);

      var erShare = r.erInsM + r.healthErM;
      var stats = el('erStats');
      stats.innerHTML = '';
      var boxes = [
        ['إجمالي الأجر', fmt2(Math.round(r.gross * 100) / 100), 'ج.م'],
        ['حصة صاحب العمل', fmt2(Math.round(erShare * 100) / 100), 'ج.م'],
        ['إجمالي التكلفة', fmt2(Math.round(r.erTotal * 100) / 100), 'ج.م']
      ];
      for (var bi = 0; bi < boxes.length; bi++) {
        var box = document.createElement('div');
        box.className = 'stat' + (bi === boxes.length - 1 ? ' stat-strong' : '');
        box.innerHTML = '<span class="stat-label">' + boxes[bi][0] + '</span><b class="stat-val">' + boxes[bi][1] + ' <small>' + boxes[bi][2] + '</small></b>';
        stats.appendChild(box);
      }

      var yr = [];
      yr.push(['إجمالي الدخل السنوي' + (o.bonus > 0 ? ' (١٢ شهر + المكافأة)' : ''), fmt2(r.annualGross) + ' جنيه']);
      if (o.insured) yr.push(['حصة العامل في التأمينات سنويًا', '− ' + fmt2(Math.round(r.eeInsY * 100) / 100) + ' جنيه']);
      if (o.health) yr.push(['التأمين الصحي الشامل سنويًا', '− ' + fmt2(Math.round(r.healthY * 100) / 100) + ' جنيه']);
      if (o.privateIns > 0) yr.push(['أقساط التأمين الخاص المخصومة', '− ' + fmt2(Math.round(r.prem * 100) / 100) + ' جنيه' + (r.prem < o.privateIns ? ' (الحد الأقصى)' : '')]);
      yr.push(['الإعفاء الشخصي', '− ' + fmt2(r.exempt) + ' جنيه']);
      yr.push(['الوعاء الخاضع للضريبة (مقرّب لأقرب ١٠ جنيهات أقل)', fmt2(r.taxable) + ' جنيه']);
      yr.push(['الضريبة السنوية', fmt2(Math.round(r.annualTax * 100) / 100) + ' جنيه']);
      yr.push(['الضريبة الشهرية (السنوية ÷ ١٢)', fmt2(Math.round(r.monthlyTax * 100) / 100) + ' جنيه']);
      if (o.bonus > 0) yr.push(['منها ضريبة المكافأة', fmt2(Math.round(r.bonusTax * 100) / 100) + ' جنيه']);
      if (r.annualGross > 0) yr.push(['النسبة الفعلية للضريبة من الدخل', pct((r.annualTax / r.annualGross) * 100)]);
      payFill(el('yearRows'), yr);

      var wrap = el('paySlicesWrap'), tb = el('paySlicesTable').querySelector('tbody');
      tb.innerHTML = '';
      if (r.slices.length) {
        for (var i = 0; i < r.slices.length; i++) {
          var s = r.slices[i];
          var tr = document.createElement('tr');
          tr.innerHTML = '<td>' + fmt(s.from) + ' — ' + fmt(s.to) + '</td><td>' + pct(s.rate * 100) + '</td><td>' + fmt(s.amount) + '</td><td>' + fmt2(s.tax) + '</td>';
          tb.appendChild(tr);
        }
        wrap.hidden = false;
      } else {
        wrap.hidden = true;
      }

      var notes = [];
      notes.push('القواعد المطبقة: سنة ' + PAY.year + '.');
      if (!o.insured) notes.push('غير مؤمّن عليه: مفيش خصم تأمينات، والضريبة بتتحسب على الإجمالي بعد الإعفاء بس.');
      else if (r.wage >= cfg.insMax) notes.push('المرتب أعلى من الحد الأقصى لأجر الاشتراك (' + fmt(cfg.insMax) + ' جنيه)، فالتأمينات بتتحسب على الحد الأقصى بس والباقي ما عليهوش اشتراك إلزامي.');
      if (o.privateIns > r.prem) notes.push('أقساط التأمين الخاص اتقصّرت على ' + fmt2(r.prem) + ' جنيه، لأن الحد الأقصى ١٥٪ من صافي الدخل أو ١٠٬٠٠٠ جنيه أيهما أقل.');
      if (o.bonus > 0) notes.push('المكافأة اتضافت للدخل السنوي، وضريبتها محسوبة بشرائح المادة ٨ زي باقي الدخل.');
      if (o.health) notes.push('اشتراك التأمين الصحي الشامل بيتطبق في محافظات النظام بس (بورسعيد، الإسماعيلية، السويس، جنوب سيناء، الأقصر، أسوان، والمنيا من يونيو ٢٠٢٦)، وبيحل محل شقي العلاج في نسب المرض وإصابات العمل جوه نسبة صاحب العمل.');
      if (o.insured) {
        notes.push('تكلفة صاحب العمل = الأجر + ' + pct(cfg.erRate * 100) + ' تأمينات من أجر الاشتراك' + (o.health ? ' + ' + pct(cfg.healthEr * 100) + ' تأمين صحي شامل' : '') + '.');
      } else {
        notes.push('غير مؤمّن عليه: مفيش حصة تأمينات على صاحب العمل، والتكلفة = الأجر' + (o.health ? ' + التأمين الصحي الشامل' : '') + '.');
      }
      notes.push('الضريبة الشهرية = السنوية ÷ ١٢. التسوية النهائية بتتم في الإقرار السنوي لو الأجر اتغير وسط السنة.');
      el('payroll-note').innerHTML = '<strong>ملاحظات:</strong> ' + notes.join(' ');

      el('payroll-result').classList.add('show');
    }

    function run() {
      var err = el('payroll-err'), res = el('payroll-result');
      err.classList.remove('show');
      err.textContent = '';
      res.classList.remove('show');

      var target = 0, gross = 0, opts, r;
      if (mode === 'net') {
        target = payNum('netTarget');
        if (!target || target <= 0) { err.textContent = 'اكتب الصافي المطلوب شهريًا بالأرقام.'; err.classList.add('show'); return; }
        opts = readOpts(0);
        gross = paySolveGross(target, opts, PAY);
        if (!isFinite(gross) || gross <= 0) { err.textContent = 'مش قادر أحسب إجمالي مقابل الصافي ده. راجع الأرقام.'; err.classList.add('show'); return; }
        gross = Math.round(gross * 100) / 100;
      } else {
        gross = payNum('grossPay');
        if (!gross || gross <= 0) { err.textContent = 'اكتب إجمالي المرتب الشهري بالأرقام.'; err.classList.add('show'); return; }
      }

      opts = readOpts(gross);
      r = payCompute(opts, PAY);
      r.opts = opts;
      payState = { opts: opts, gross: gross, mode: mode, year: PAY.year };
      render(r, target);
      el('projWrap').hidden = true;
      el('proj-note').hidden = true;
      el('eos-result').classList.remove('show');
    }

    form.addEventListener('submit', function (e) { e.preventDefault(); run(); });
    payRecalc = run;
    setMode('gross');

    var printBtn = el('printBtn');
    if (printBtn) printBtn.addEventListener('click', function () { window.print(); });
  }

  /* ---------- توقع خمس سنوات ---------- */
  function initProj() {
    var form = el('proj-form');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = el('proj-err'), wrap = el('projWrap'), note = el('proj-note');
      err.classList.remove('show');
      err.textContent = '';
      wrap.hidden = true;
      note.hidden = true;

      var base = payState ? payState.gross : payNum('grossPay');
      if (!base || base <= 0) { err.textContent = 'احسب المرتب الأول فوق، وبعدها التوقع هيبني على الإجمالي.'; err.classList.add('show'); return; }
      var raise = payNum('raisePct');
      if (!isFinite(raise) || raise < 0) raise = 0;
      if (raise > 100) { err.textContent = 'نسبة العلاوة لازم تكون أقل من ١٠٠٪.'; err.classList.add('show'); return; }

      var tb = el('projTable').querySelector('tbody');
      tb.innerHTML = '';
      var o = payState.opts;
      var baseYear = payState.year || PAY.year;
      var gross = base, cfg = payFlat(baseYear);
      for (var i = 0; i < 5; i++) {
        cfg = payProjFlat(baseYear, i, cfg);
        var opt = payClone(o, gross);
        opt.insSame = true;
        opt.insWage = gross;
        var r = payCompute(opt, cfg);
        var tr = document.createElement('tr');
        tr.innerHTML = '<td>' + cfg.year + '</td><td>' + fmt(gross) + '</td><td>' + fmt(r.eeInsM) + '</td><td>' + fmt(r.monthlyTax) + '</td><td>' + fmt(r.net) + '</td><td>' + fmt(r.erTotal) + '</td>';
        tb.appendChild(tr);
        gross = gross * (1 + raise / 100);
      }
      wrap.hidden = false;
      note.hidden = false;
      note.innerHTML = '<strong>الأرقام شهريًا بالجنيه.</strong> السنوات اللي ليها قواعد محفوظة في الملف بتتاخد بأرقامها، والباقي بيكمل بزيادة ١٥٪ في حدود أجر الاشتراك (المادة ٥٣ من اللائحة). شرائح الضريبة ثابتة، وأي تعديل تشريعي جديد مش داخل في التوقع.';
    });
  }

  /* ---------- مكافأة نهاية الخدمة — قانون العمل ١٤ لسنة ٢٠٢٥ ---------- */
  function initEos() {
    var form = el('eos-form');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = el('eos-err'), res = el('eos-result');
      err.classList.remove('show');
      err.textContent = '';
      res.classList.remove('show');

      var years = payNum('eosYears');
      if (!years || years <= 0) { err.textContent = 'اكتب عدد سنوات الخدمة.'; err.classList.add('show'); return; }
      var wage = payNum('eosWage');
      if (!wage || wage <= 0) wage = payState ? payState.gross : payNum('grossPay');
      if (!wage || wage <= 0) { err.textContent = 'اكتب آخر أجر شامل، أو احسب المرتب فوق الأول.'; err.classList.add('show'); return; }
      var leave = payNum('eosLeave');
      var uninsured = payNum('eosUninsured');
      var reason = el('eosReason').value;

      var totalYears = years + uninsured;
      var firstFive = Math.min(totalYears, 5);
      var rest = Math.max(0, totalYears - 5);
      var baseGrat, formula;
      if (reason === 'fixedterm') {
        baseGrat = wage * totalYears;
        formula = ['شهر × ' + fmt2(totalYears) + ' سنة', fmt2(Math.round(wage * totalYears * 100) / 100) + ' جنيه'];
      } else if (reason === 'economic') {
        baseGrat = wage * (firstFive + 1.5 * rest);
        formula = null;
      } else {
        baseGrat = wage * (0.5 * firstFive + rest);
        formula = null;
      }
      var leavePay = wage / 30 * leave;
      var total = baseGrat + leavePay;

      el('eosOut').textContent = fmt2(Math.round(total * 100) / 100);
      var rows = [];
      rows.push(['آخر أجر شامل شهري', fmt2(wage) + ' جنيه']);
      rows.push(['سنوات الخدمة المحسوبة', fmt2(totalYears) + ' سنة' + (uninsured > 0 ? ' (منها ' + fmt2(uninsured) + ' غير مغطاة بالتأمين)' : '')]);
      if (reason === 'fixedterm') {
        rows.push(['شهر × ' + fmt2(totalYears) + ' سنة (م. ١٥٤)', fmt2(Math.round(wage * totalYears * 100) / 100) + ' جنيه']);
      } else if (reason === 'economic') {
        rows.push(['شهر × ' + fmt2(firstFive) + ' سنة (م. ٢٤١)', fmt2(Math.round(wage * firstFive * 100) / 100) + ' جنيه']);
        if (rest > 0) rows.push(['شهر ونصف × ' + fmt2(rest) + ' سنة', fmt2(Math.round(wage * 1.5 * rest * 100) / 100) + ' جنيه']);
      } else {
        rows.push(['نصف شهر × ' + fmt2(firstFive) + ' سنة', fmt2(Math.round(wage * 0.5 * firstFive * 100) / 100) + ' جنيه']);
        if (rest > 0) rows.push(['شهر × ' + fmt2(rest) + ' سنة', fmt2(Math.round(wage * rest * 100) / 100) + ' جنيه']);
      }
      if (leave > 0) rows.push(['رصيد الإجازات (' + fmt2(leave) + ' يوم)', fmt2(Math.round(leavePay * 100) / 100) + ' جنيه']);
      rows.push(['<b>إجمالي المكافأة التقديرية</b>', '<b>' + fmt2(Math.round(total * 100) / 100) + ' جنيه</b>']);
      payFill(el('eosRows'), rows);

      var notes = [];
      notes.push('الأساس: قانون العمل ١٤ لسنة ٢٠٢٥ (ساري من ١ سبتمبر ٢٠٢٥). المكافأة على آخر أجر بعنصريه الأساسي والمتغير، لا الأجر التأميني، وكسر السنة بيتحسب بنسبته.');
      if (reason === 'fixedterm') notes.push('المادة ١٥٤: لو صاحب العمل هو اللي أنهى العقد محدد المدة، المكافأة أجر شهر عن كل سنة خدمة.');
      if (reason === 'economic') notes.push('المادة ٢٤١: الإنهاء لأسباب اقتصادية — أجر شهر عن كل سنة من الخمس الأولى وشهر ونصف عن كل سنة بعدها. في قراءة تانية للعبارة إنها تعم كل إنهاء خدمة، فاحسبها احتياطيًا.');
      if (reason === 'standard') notes.push('المادة ١٧٢: نصف شهر عن كل سنة من الخمس الأولى وشهر عن كل سنة بعدها، وتخص العمل بعد الستين أو سنوات ما قبل ١٨ اللي ملهاش حقوق تأمينية.');
      if (reason === 'resign') notes.push('الاستقالة: قراءة المادة ٢٤١ إن المكافأة مش مستحقة بالاستقالة في العقد غير محدد المدة، إلا لو العقد أو اللائحة نصّت على أفضل من كده (المادة ٦). الرقم المعروض على أساس القاعدة العامة، راجعه على عقدك.');
      if (reason === 'retire') notes.push('الإحالة للمعاش: المعاش مستقل عن المكافأة، واشتراك نظام المكافأة (١٪ من العامل و١٪ من صاحب العمل) بيمول مستحقات إضافية عند الهيئة.');
      if (reason === 'dismiss') notes.push('الفصل: لو كان تعسفيًا، المحكمة بتحكم بتعويض إضافي فوق المكافأة. الرقم ده مش محسوب هنا.');
      notes.push('المكافأة معفاة من الضريبة، والتعويضات النهائية ومستحقات التأمينات بتحددها المحكمة والهيئة.');
      el('eos-note').innerHTML = '<strong>ملاحظات:</strong> ' + notes.join(' ');
      res.classList.add('show');
    });
  }

  /* ---------- تثبيت التطبيق (PWA) ---------- */
  function initPWA() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function () {});
      });
    }
    var btn = el('installBtn');
    var deferred = null;
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferred = e;
      if (btn) btn.hidden = false;
    });
    if (btn) {
      btn.addEventListener('click', function () {
        if (!deferred) return;
        deferred.prompt();
        deferred.userChoice.then(function () { deferred = null; btn.hidden = true; });
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  function boot() { initRules(); initSimplified(); initPenalty(); initIncome(); initProperty(); initStamp(); initPayroll(); initProj(); initEos(); initLookup(); initPWA(); }

  /* ---------- ضريبة الدخل: م.٨ و١٣ من قانون ٩١ لسنة ٢٠٠٥ (قانون ٧ لسنة ٢٠٢٤) ---------- */
  var INCOME_COLS = (window.PAYROLL_RULES && window.PAYROLL_RULES.tax && window.PAYROLL_RULES.tax.bands) || [
    { limit: 600000, bands: [[40000, 0], [15000, 0.10], [15000, 0.15], [130000, 0.20], [200000, 0.225], [Infinity, 0.25]] },
    { limit: 700000, bands: [[55000, 0.10], [15000, 0.15], [130000, 0.20], [200000, 0.225], [Infinity, 0.25]] },
    { limit: 800000, bands: [[70000, 0.15], [130000, 0.20], [200000, 0.225], [Infinity, 0.25]] },
    { limit: 900000, bands: [[200000, 0.20], [200000, 0.225], [Infinity, 0.25]] },
    { limit: 1200000, bands: [[400000, 0.225], [Infinity, 0.25]] },
    { limit: Infinity, bands: [[1200000, 0.25], [Infinity, 0.275]] }
  ];

  function incomeCol(taxable) {
    for (var i = 0; i < INCOME_COLS.length; i++) {
      if (taxable <= INCOME_COLS[i].limit) return INCOME_COLS[i];
    }
    return INCOME_COLS[INCOME_COLS.length - 1];
  }

  function incomeTax(taxable) {
    var col = incomeCol(taxable), rest = taxable, total = 0, rows = [], from = 0;
    for (var i = 0; i < col.bands.length && rest > 0; i++) {
      var amt = Math.min(rest, col.bands[i][0]);
      var t = amt * col.bands[i][1];
      total += t;
      rows.push({ from: from, to: from + amt, rate: col.bands[i][1], amount: amt, tax: t });
      rest -= amt;
      from += amt;
    }
    return { total: total, rows: rows };
  }

  function initIncome() {
    var form = el('income-form');
    if (!form) return;
    var mode = 'ind';
    var bInd = el('modeInd'), bCorp = el('modeCorp');

    function setMode(m) {
      mode = m;
      if (bInd) { bInd.setAttribute('aria-selected', m === 'ind' ? 'true' : 'false'); bInd.classList.toggle('active', m === 'ind'); }
      if (bCorp) { bCorp.setAttribute('aria-selected', m === 'corp' ? 'true' : 'false'); bCorp.classList.toggle('active', m === 'corp'); }
      el('indFields').hidden = m !== 'ind';
      el('corpFields').hidden = m !== 'corp';
      el('income-result').classList.remove('show');
      el('income-err').textContent = '';
    }
    if (bInd) bInd.addEventListener('click', function () { setMode('ind'); });
    if (bCorp) bCorp.addEventListener('click', function () { setMode('corp'); });
    setMode('ind');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = el('income-err');
      var res = el('income-result');
      err.classList.remove('show'); err.textContent = '';
      var rows = el('incomeRows');
      var slicesWrap = el('slicesWrap');
      var note = el('income-note');
      rows.innerHTML = '';
      slicesWrap.hidden = true;

      if (mode === 'ind') {
        var gross = parseFloat(el('grossIncome').value);
        var ins = parseFloat(el('insurance').value) || 0;
        if (!isFinite(gross) || gross < 0) { err.classList.add('show'); err.textContent = 'اكتب إجمالي الدخل السنوي بالأرقام.'; res.classList.remove('show'); return; }
        if (ins > gross) { err.classList.add('show'); err.textContent = 'حصة التأمينات أكبر من إجمالي الدخل — راجع الأرقام.'; res.classList.remove('show'); return; }
        var net = gross - ins;
        var exempt = 20000;
        var taxable = Math.max(0, net - exempt);
        taxable = Math.floor(taxable / 10) * 10;
        var calc = incomeTax(taxable);
        var total = calc.total;
        el('taxLabel').textContent = 'جنيه ضريبة سنوية تقديرية على كسب العمل';
        el('taxOut').textContent = fmt(Math.round(total));
        var list = [];
        list.push(['إجمالي الدخل السنوي', fmt(gross) + ' جنيه']);
        if (ins > 0) list.push(['حصة العامل في التأمينات', '− ' + fmt(ins) + ' جنيه']);
        list.push(['الإعفاء الشخصي', '− ' + fmt(exempt) + ' جنيه']);
        list.push(['الوعاء الخاضع للضريبة (مقرّب لأقرب ١٠ جنيهات أقل)', fmt(taxable) + ' جنيه']);
        list.push(['إجمالي الضريبة', fmt(Math.round(total)) + ' جنيه']);
        if (gross > 0) list.push(['النسبة الفعلية من إجمالي الدخل', pct((total / gross) * 100)]);
        for (var i = 0; i < list.length; i++) {
          var li = document.createElement('li');
          li.innerHTML = '<span>' + list[i][0] + '</span><b>' + list[i][1] + '</b>';
          rows.appendChild(li);
        }
        if (calc.rows.length) {
          var tb = el('slicesTable').querySelector('tbody');
          tb.innerHTML = '';
          for (var j = 0; j < calc.rows.length; j++) {
            var r = calc.rows[j];
            var tr = document.createElement('tr');
            tr.innerHTML = '<td>' + fmt(r.from) + ' — ' + fmt(r.to) + '</td><td>' + pct(r.rate * 100) + '</td><td>' + fmt(r.amount) + '</td><td>' + fmt2(r.tax) + '</td>';
            tb.appendChild(tr);
          }
          slicesWrap.hidden = false;
        }
        note.textContent = 'الجدول بيطبّق عمود الشرائح المختار بالكامل حسب إجمالي الوعاء. لو الوعاء قريب من ٦٠٠ ألف جنيه، القانون بيسقط شريحة الصفر بالكامل فوق الحد ده، فالضريبة بتقفز — ده نص المادة ٨ مش خطأ في الحساب.';
      } else {
        var profit = parseFloat(el('profit').value);
        if (!isFinite(profit) || profit < 0) { err.classList.add('show'); err.textContent = 'اكتب صافي الربح السنوي بالأرقام.'; res.classList.remove('show'); return; }
        var base = Math.floor(profit / 10) * 10;
        var tax = base * 0.225;
        el('taxLabel').textContent = 'جنيه ضريبة سنوية تقديرية على أرباح الشركة';
        el('taxOut').textContent = fmt(Math.round(tax));
        var l2 = [
          ['صافي الربح السنوي', fmt(profit) + ' جنيه'],
          ['الوعاء الخاضع (مقرّب لأقرب ١٠ جنيهات أقل)', fmt(base) + ' جنيه'],
          ['السعر المطبق', '٢٢٫٥٪'],
          ['إجمالي الضريبة', fmt(Math.round(tax)) + ' جنيه']
        ];
        for (var k = 0; k < l2.length; k++) {
          var li2 = document.createElement('li');
          li2.innerHTML = '<span>' + l2[k][0] + '</span><b>' + l2[k][1] + '</b>';
          rows.appendChild(li2);
        }
        note.textContent = 'ده السعر العام (م. ٤٩). هيئة قناة السويس والهيئة المصرية العامة للبترول والبنك المركزي ٤٠٪، وشركات البحث عن البترول والغاز وإنتاجها ٤٠٫٥٥٪، والمشروعات الصغيرة في النظام المبسط ليها حساب تاني.';
      }
      res.classList.add('show');
    });
  }

  /* ---------- الضريبة العقارية: قانون ١٩٦ لسنة ٢٠٠٨ بعد تعديل القانون ٣ لسنة ٢٠٢٦ ---------- */
  function initProperty() {
    var form = el('property-form');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = el('property-err'), res = el('property-result');
      err.classList.remove('show');
      err.textContent = '';
      var v = parseFloat(el('rental').value);
      if (!isFinite(v) || v <= 0) {
        err.classList.add('show');
        err.textContent = 'اكتب القيمة الإيجارية السنوية بالأرقام.';
        res.classList.remove('show');
        return;
      }
      var kind = el('kind').value, use = el('use').value;
      var dRate = kind === 'res' ? 0.30 : 0.32;
      var net = v * (1 - dRate);
      var limit = kind === 'res' ? 100000 : 1200;
      var applies = (kind === 'res') ? (use === 'own') : true;
      var exempt = applies ? limit : 0;
      var base = Math.max(0, net - exempt);
      var tax10 = base * 0.10;
      var inc = (el('incentive') && el('incentive').checked) ? (kind === 'res' ? 0.25 : 0.10) : 0;
      var pre = (inc > 0 && el('prepay') && el('prepay').checked) ? 0.05 : 0;
      var tax = tax10 * (1 - inc - pre);

      el('taxOut').textContent = fmt2(Math.round(tax * 100) / 100);

      var rows = [];
      rows.push(['القيمة الإيجارية السنوية', fmt(v) + ' جنيه']);
      rows.push(['استبعاد مصاريف الصيانة ' + (kind === 'res' ? '٣٠٪' : '٣٢٪'), '− ' + fmt2(v - net) + ' جنيه']);
      rows.push(['القيمة الإيجارية الصافية', fmt2(net) + ' جنيه']);
      rows.push(['حد الإعفاء المطبق', exempt ? fmt(exempt) + ' جنيه' : 'لا ينطبق']);
      rows.push(['الوعاء الخاضع للضريبة', fmt2(base) + ' جنيه']);
      rows.push(['الضريبة بسعر ١٠٪', fmt2(Math.round(tax10 * 100) / 100) + ' جنيه']);
      if (inc > 0) rows.push(['حافز الإقرار (' + pct(inc * 100) + ')', '− ' + fmt2(Math.round(tax10 * inc * 100) / 100) + ' جنيه']);
      if (pre > 0) rows.push(['خصم السداد تحت الحساب (٥٪)', '− ' + fmt2(Math.round(tax10 * pre * 100) / 100) + ' جنيه']);

      var ul = el('propRows');
      ul.innerHTML = '';
      for (var i = 0; i < rows.length; i++) {
        var li = document.createElement('li');
        li.innerHTML = '<span>' + rows[i][0] + '</span><b>' + rows[i][1] + '</b>';
        ul.appendChild(li);
      }

      var note;
      if (kind === 'res' && use === 'own') {
        note = net < limit
          ? 'سكن خاص رئيسي: بعد استبعاد ٣٠٪ مصاريف صيانة، الصافي ' + fmt2(net) + ' جنيه، وهو أقل من حد الإعفاء ١٠٠ ألف جنيه (يعادل وحدة قيمتها السوقية حتى ٨ ملايين تقريبًا)، فالوحدة معفاة بالكامل والضريبة صفر.'
          : 'سكن خاص رئيسي: بعد استبعاد ٣٠٪ مصاريف صيانة، الصافي ' + fmt2(net) + ' جنيه، وبنعفي أول ١٠٠ ألف جنيه منه، فالضريبة ١٠٪ على الباقي: ' + fmt2(net) + ' − ١٠٠٬٠٠٠ = ' + fmt2(net - limit) + ' جنيه × ١٠٪ = ' + fmt2(Math.round(net - limit) / 10) + ' جنيه قبل حوافز الإقرار.';
      } else if (kind === 'res') {
        note = 'الوحدة مؤجرة أو غير مخصصة كسكن رئيسي للمالك، فإعفاء ١٠٠ ألف جنيه لا يسري عليها (الإعفاء لوحدة واحدة يسكنها المالك وأسرته)، والضريبة ١٠٪ على الصافي كامل: ' + fmt2(net) + ' × ١٠٪ = ' + fmt2(Math.round(net) / 10) + ' جنيه.';
      } else {
        note = net < limit
          ? 'الوحدة غير السكنية: بعد استبعاد ٣٢٪ مصاريف صيانة، الصافي ' + fmt2(net) + ' جنيه، وهو أقل من ١٢٠٠ جنيه، فهي معفاة بالكامل.'
          : 'الوحدة غير السكنية: بعد استبعاد ٣٢٪ مصاريف صيانة، الصافي ' + fmt2(net) + ' جنيه، وبنعفي أول ١٢٠٠ جنيه، فالضريبة ١٠٪ على الباقي: ' + fmt2(net - limit) + ' × ١٠٪ = ' + fmt2(Math.round(net - limit) / 10) + ' جنيه قبل حوافز الإقرار.';
      }
      if (inc > 0) note += ' وبعد حافز الإقرار' + (pre > 0 ? ' وخصم السداد تحت الحساب' : '') + ' تبقى الضريبة ' + fmt2(Math.round(tax * 100) / 100) + ' جنيه.';
      el('property-note').textContent = note;
      res.classList.add('show');
    });
  }

  /* ---------- الدمغة: قانون ١١١ لسنة ١٩٨٠ ---------- */
  var SALARY_BANDS = [[50, 0], [200, 0.006], [250, 0.0065], [500, 0.007], [4000, 0.0075], [5000, 0.008], [Infinity, 0.003]];

  function salaryStamp(amount) {
    var rest = amount, total = 0, rows = [], from = 0;
    for (var i = 0; i < SALARY_BANDS.length && rest > 0; i++) {
      var amt = Math.min(rest, SALARY_BANDS[i][0]);
      var t = amt * SALARY_BANDS[i][1];
      total += t;
      rows.push({ from: from, to: from + amt, rate: SALARY_BANDS[i][1], tax: t });
      rest -= amt;
      from += amt;
    }
    return { total: total, rows: rows };
  }

  function initStamp() {
    var form = el('stamp-form');
    if (!form) return;
    var sel = el('stampType');

    function sync() {
      var t = sel.value;
      el('amountField').hidden = (t === 'contract');
      el('sheetsField').hidden = (t !== 'contract');
      el('sameDayField').hidden = (t !== 'egx');
      el('quarterField').hidden = (t !== 'credit');
      var label = el('amountLabel'), hint = el('amountHint');
      if (t === 'salary') { label.textContent = 'المبلغ المصروف (مرتبات أو أجور أو مكافآت) بالجنيه'; hint.textContent = 'لكل صرف: أول ٥٠ جنيهًا معفاة، والشرائح بتتصاعد بعد كده.'; }
      else if (t === 'egx') { label.textContent = 'قيمة عملية البيع أو الشراء (بالجنيه)'; hint.textContent = 'بدون خصم أي تكاليف، والضريبة على كل طرف.'; }
      else if (t === 'acquire') { label.textContent = 'قيمة صفقة الاستحواذ أو التخارج (بالجنيه)'; hint.textContent = '٣ في الألف على البائع و٣ في الألف على المشتري.'; }
      else if (t === 'credit') { label.textContent = 'المبلغ المستخدم من التسهيلات أو القرض (بالجنيه)'; hint.textContent = 'الضريبة ١ في الألف لكل ربع سنة، والبنك والعميل مناصفة.'; }
      el('stamp-result').classList.remove('show');
      el('stamp-err').textContent = '';
    }
    sel.addEventListener('change', sync);
    sync();

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = el('stamp-err'), res = el('stamp-result'), rows = el('stampRows'), note = el('stamp-note');
      err.classList.remove('show'); err.textContent = '';
      rows.innerHTML = '';
      var t = sel.value, list = [], tax = 0;

      function addRows(arr) {
        for (var i = 0; i < arr.length; i++) {
          var li = document.createElement('li');
          li.innerHTML = '<span>' + arr[i][0] + '</span><b>' + arr[i][1] + '</b>';
          rows.appendChild(li);
        }
      }

      if (t === 'contract') {
        var n = parseFloat(el('sheets').value);
        if (!isFinite(n) || n < 1) { err.classList.add('show'); err.textContent = 'اكتب عدد أوراق العقد أو الإشهاد.'; res.classList.remove('show'); return; }
        tax = n * 0.15;
        el('taxOut').textContent = fmt2(Math.round(tax * 100) / 100);
        list.push(['عدد الأوراق', fmt(n)]);
        list.push(['السعر لكل ورقة', '٠٫١٥ جنيه (١٥٠ مليمًا)']);
        list.push(['إجمالي الدمغة', fmt2(Math.round(tax * 100) / 100) + ' جنيه']);
        note.textContent = 'المادة ٤٤: ضريبة نوعية ١٥٠ مليمًا عن كل ورقة من أوراق العقد أو الإشهاد، بعوض أو بغير عوض، مدنية أو تجارية. ولو العقد خاضع لضريبة معينة في القانون ده، ما يُحصّلش عنه غيرها.';
        addRows(list); res.classList.add('show'); return;
      }

      var amt = parseFloat(el('stampAmount').value);
      if (!isFinite(amt) || amt <= 0) { err.classList.add('show'); err.textContent = 'اكتب المبلغ بالأرقام.'; res.classList.remove('show'); return; }

      if (t === 'salary') {
        var s = salaryStamp(amt);
        tax = s.total;
        el('taxOut').textContent = fmt2(Math.round(tax * 100) / 100);
        list.push(['المبلغ المصروف', fmt(amt) + ' جنيه']);
        var tb = '';
        for (var i = 0; i < s.rows.length; i++) {
          if (s.rows[i].tax > 0) tb += fmt(s.rows[i].from) + '—' + fmt(s.rows[i].to) + ' بواقع ' + fmt2(s.rows[i].rate * 1000) + ' في الألف = ' + fmt2(Math.round(s.rows[i].tax * 100) / 100) + ' جنيه؛ ';
        }
        list.push(['تفصيل الشرائح', tb || 'المبلغ في حدود الشريحة المعفاة']);
        list.push(['إجمالي الدمغة', fmt2(Math.round(tax * 100) / 100) + ' جنيه']);
        note.textContent = 'المادة ٧٩: الدمغة على ما تصرفه الجهات الحكومية وشركات القطاع العام من مرتبات وأجور ومكافآت وإعانات، وتُحسب لكل صرف، ويتحملها الشخص أو الجهة التي يتم الصرف لها (م. ٨١). الشرائح تصاعدية: ٥٠ جنيهًا معفاة، ٦ في الألف حتى ٢٥٠، ٦٫٥ حتى ٥٠٠، ٧ حتى ١٠٠٠، ٧٫٥ حتى ٥٠٠٠، ٨ حتى ١٠٠٠٠، ثم ٣ في الألف على الزيادة.';
        addRows(list); res.classList.add('show'); return;
      }

      if (t === 'egx') {
        var rate = el('sameDay').value === 'yes' ? 0.00025 : 0.0005;
        var side = amt * rate;
        tax = side * 2;
        el('taxOut').textContent = fmt2(Math.round(tax * 100) / 100);
        list.push(['قيمة العملية', fmt(amt) + ' جنيه']);
        list.push(['السعر لكل طرف', el('sameDay').value === 'yes' ? '٠٫٢٥ في الألف (نفس اليوم)' : '٠٫٥ في الألف']);
        list.push(['على المشتري', fmt2(Math.round(side * 100) / 100) + ' جنيه']);
        list.push(['على البائع', fmt2(Math.round(side * 100) / 100) + ' جنيه']);
        list.push(['إجمالي الدمغة على العملية', fmt2(Math.round(tax * 100) / 100) + ' جنيه']);
        note.textContent = 'المادة ٨٣ مكررًا كما عدّلتها قوانين لاحقة آخرها ١٥٣ لسنة ٢٠٢٦: ٠٫٥ في الألف على المشتري و٠٫٥ في الألف على البائع، أو ٠٫٢٥ + ٠٫٢٥ لعمليات الشراء والبيع اللي تتم في نفس اليوم، على إجمالي عمليات بيع الأوراق المالية المقيدة بالبورصة بدون خصم تكاليف. الشركات المرخص لها كصانع سوق معتمد مستثناة.';
        addRows(list); res.classList.add('show'); return;
      }

      if (t === 'acquire') {
        var side2 = amt * 0.003;
        tax = side2 * 2;
        el('taxOut').textContent = fmt2(Math.round(tax * 100) / 100);
        list.push(['قيمة الصفقة', fmt(amt) + ' جنيه']);
        list.push(['على المشتري', fmt2(Math.round(side2 * 100) / 100) + ' جنيه (٣ في الألف)']);
        list.push(['على البائع', fmt2(Math.round(side2 * 100) / 100) + ' جنيه (٣ في الألف)']);
        list.push(['إجمالي الدمغة', fmt2(Math.round(tax * 100) / 100) + ' جنيه']);
        note.textContent = 'المادة ٨٣ مكررًا أ: ٣ في الألف بدون خصم أي تكاليف على كل من عمليتي الاستحواذ أو التخارج اللي تتم في صفقة واحدة، ويتحمل البائع ٣ في الألف والمشتري ٣ في الألف. في حالات تجاوز حد الاستحواذ أو التخارج خلال سنتين، يُخصم ما سبق أن أداه كل منهما.';
        addRows(list); res.classList.add('show'); return;
      }

      if (t === 'credit') {
        var q = parseFloat(el('quarters').value) || 1;
        if (q < 1) q = 1;
        if (q > 4) q = 4;
        tax = amt * 0.001 * q;
        el('taxOut').textContent = fmt2(Math.round(tax * 100) / 100);
        list.push(['المبلغ المستخدم', fmt(amt) + ' جنيه']);
        list.push(['عدد الأرباع', fmt(q)]);
        list.push(['السعر', '١ في الألف لكل ربع سنة']);
        list.push(['إجمالي الدمغة', fmt2(Math.round(tax * 100) / 100) + ' جنيه']);
        list.push(['نصيب العميل (مناصفة)', fmt2(Math.round(tax * 50) / 100) + ' جنيه']);
        note.textContent = 'المادة ٥٧: ضريبة نسبية سنوية ١ في الألف كل ربع سنة على ما يتم استخدامه من تسهيلات ائتمانية وقروض وسلف ممنوحة من البنوك، بالإضافة لرصيد أول المدة لذات الربع. البنك ملزم بالتوريد خلال ٧ أيام من نهاية الربع، ويتحمل البنك والعميل الضريبة مناصفة.';
        addRows(list); res.classList.add('show'); return;
      }
    });
  }


  /* ---------- الاستعلام عن رقم التسجيل: بننسخ الرقم ونفتح صفحة المصلحة، مفيش أي إرسال أو تخزين ---------- */
  function initLookup() {
    var form = el('lookup-form');
    if (!form) return;
    var LOOKUP_URL = 'https://eta.gov.eg/ar/taxpayer-status';
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = el('lookup-err'), note = el('lookup-note');
      var input = el('trn');
      err.classList.remove('show');
      note.hidden = true;
      err.textContent = '';
      note.textContent = '';
      var trn = (input.value || '')
        .replace(/[\u0660-\u0669]/g, function (d) { return String.fromCharCode(d.charCodeAt(0) - 0x0660 + 48); })
        .replace(/[\u06F0-\u06F9]/g, function (d) { return String.fromCharCode(d.charCodeAt(0) - 0x06F0 + 48); })
        .replace(/\s|-/g, '');
      if (!/^[0-9]{9,20}$/.test(trn)) {
        err.classList.add('show');
        err.textContent = 'اكتب رقم تسجيل صحيح: أرقام فقط، من ٩ إلى ٢٠ رقمًا.';
        input.focus();
        return;
      }
      /* التاب الجديد بيتفتح هنا جوه ضغطة المستخدم نفسها، عشان المتصفح ميمنعوش */
      var win = window.open(LOOKUP_URL, '_blank', 'noopener');
      note.hidden = false;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(trn).then(function () {
          note.textContent = 'الرقم اتنسخ للحافظة، وصفحة المصلحة اتفتحت في تاب جديد — الصق الرقم في خانة TRN.';
        }).catch(function () {
          input.focus();
          input.select();
          note.textContent = 'الرقم محدد في الخانة — انسخه بزر النسخ أو Ctrl+C، والصقه في خانة TRN في صفحة المصلحة.';
        });
      } else {
        input.focus();
        input.select();
        note.textContent = 'الرقم محدد في الخانة — انسخه بزر النسخ أو Ctrl+C، والصقه في خانة TRN في صفحة المصلحة.';
      }
      if (!win) {
        note.innerHTML = 'المتصفح منع فتح التاب الجديد. الرقم محدد في الخانة، وده لينك الصفحة: <a href="' + LOOKUP_URL + '" target="_blank" rel="noopener">eta.gov.eg/ar/taxpayer-status</a>';
      }
    });
  }

})();
