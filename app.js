'use strict';

(() => {
  const {
    LAW_META,
    BREV_TIERS,
    TRACKED_LETTER_TIERS,
    PAKET_TIERS,
    LIMITS_MM,
    PRESETS,
    isRateReviewDue,
    formatSek,
    formatCmFromMm,
    evaluateShipment
  } = window.PostNordCalc;

  const el = id => document.getElementById(id);
  const STORAGE_KEY = 'se-postnord-size.state.v1';
  const LANG_KEY = 'se-postnord-size.language';

  const DEFAULT_STATE = () => ({
    presetId: 'book',
    weightGrams: 420,
    weightUnit: 'g',
    lengthCm: 24,
    widthCm: 17,
    heightCm: 3.5,
    shape: 'box',
    channel: 'online',
    includeBulkyFee: false
  });

  let state = loadState();
  let undoSnapshot = null;
  let activeMobileTab = 'calc';
  let activeDeskTab = 'compare';
  let toastTimer = 0;

  const language = el('language');
  const dialog = document.querySelector('dialog');
  const toast = el('toast');
  const toastText = el('toastText');
  const toastUndo = el('toastUndo');

  function loadState() {
    const base = DEFAULT_STATE();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;
      return {
        presetId: typeof parsed.presetId === 'string' ? parsed.presetId : null,
        weightGrams: Number.isFinite(Number(parsed.weightGrams)) ? Math.max(0, Math.round(Number(parsed.weightGrams))) : base.weightGrams,
        weightUnit: parsed.weightUnit === 'kg' ? 'kg' : 'g',
        lengthCm: Number.isFinite(Number(parsed.lengthCm)) ? Math.max(0, Number(parsed.lengthCm)) : base.lengthCm,
        widthCm: Number.isFinite(Number(parsed.widthCm)) ? Math.max(0, Number(parsed.widthCm)) : base.widthCm,
        heightCm: Number.isFinite(Number(parsed.heightCm)) ? Math.max(0, Number(parsed.heightCm)) : base.heightCm,
        shape: parsed.shape === 'tube' ? 'tube' : 'box',
        channel: parsed.channel === 'ombud' ? 'ombud' : 'online',
        includeBulkyFee: Boolean(parsed.includeBulkyFee)
      };
    } catch {
      return base;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }

  function currentLang() {
    return choice || detectLanguage(navigator.languages, navigator.language);
  }

  function showToast(message, undoState = null) {
    if (!toast || !toastText) return;
    clearTimeout(toastTimer);
    undoSnapshot = undoState;
    toastText.textContent = String(message || '');
    if (toastUndo) toastUndo.hidden = !undoSnapshot;
    if (typeof toast.showPopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      try { toast.showPopover(); } catch {}
    }
    toast.classList.add('show');
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
      if (typeof toast.hidePopover === 'function') {
        try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      }
      undoSnapshot = null;
    }, undoState ? 3600 : 1900);
  }

  if (toastUndo) {
    toastUndo.onclick = () => {
      if (!undoSnapshot) return;
      state = { ...undoSnapshot };
      undoSnapshot = null;
      syncInputsFromState();
      saveState();
      render();
      toast.classList.remove('show');
      if (typeof toast.hidePopover === 'function') {
        try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      }
    };
  }

  // Language initialization
  let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  try { choice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}
  el('version').textContent = RELEASE;
  language.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

  function translate() {
    const code = currentLang();
    const t = messages[code];
    document.documentElement.lang = code;
    document.documentElement.dir = 'ltr';
    language.options[0].textContent = t.auto;
    language.value = choice || 'auto';
    for (const id of ['language', 'help', 'close']) el(id).setAttribute('aria-label', t[id]);
    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (t[key] != null) node.textContent = t[key];
    }
    const moreApps = el('moreApps');
    if (moreApps) moreApps.setAttribute('aria-label', t.moreAppsAria);
    const fb = el('feedback');
    if (fb) {
      const ver = typeof RELEASE === 'string' ? RELEASE : '';
      const params = new URLSearchParams({ app: 'se-postnord-size', v: ver, lang: code });
      fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
    }
    renderTariffTables();
    render();
  }

  language.onchange = () => {
    choice = matchLanguage(language.value);
    try {
      if (choice) localStorage.setItem(LANG_KEY, choice);
      else localStorage.removeItem(LANG_KEY);
    } catch {}
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  };
  window.addEventListener('languagechange', () => { if (!choice) translate(); });

  el('help').onclick = () => dialog.showModal();

  const shareBtn = el('share');
  if (shareBtn) {
    shareBtn.onclick = async () => {
      const t = messages[currentLang()];
      const url = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : '';
      const title = document.title;
      const summary = url ? `${title} — ${url}` : title;
      if (typeof navigator.share === 'function') {
        try {
          await navigator.share(url ? { title, text: title, url } : { title, text: title });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        try {
          await navigator.clipboard.writeText(summary);
          showToast(t.shareCopied);
          return;
        } catch {}
      }
      try {
        const area = document.createElement('textarea');
        area.value = summary;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.append(area);
        area.select();
        const ok = document.execCommand('copy');
        area.remove();
        showToast(ok ? t.shareCopied : t.shareFailed);
      } catch {
        showToast(t.shareFailed);
      }
    };
  }

  function parseDecimal(raw) {
    const cleaned = String(raw ?? '').trim().replace(/\s+/g, '').replace(',', '.');
    if (!cleaned) return 0;
    const val = Number.parseFloat(cleaned);
    return Number.isFinite(val) && val >= 0 ? val : 0;
  }

  function formatWeightInput(grams, unit) {
    if (!grams) return '';
    if (unit === 'kg') {
      const kg = grams / 1000;
      return Number.isInteger(kg) ? String(kg) : String(Number(kg.toFixed(3)));
    }
    return String(grams);
  }

  function formatDimInput(cm) {
    if (!cm) return '';
    return Number.isInteger(cm) ? String(cm) : String(Number(cm.toFixed(1)));
  }

  function syncInputsFromState() {
    el('weightInput').value = formatWeightInput(state.weightGrams, state.weightUnit);
    el('weightUnitSuffix').textContent = state.weightUnit;
    el('dimLength').value = formatDimInput(state.lengthCm);
    el('dimWidth').value = formatDimInput(state.widthCm);
    el('dimHeight').value = formatDimInput(state.heightCm);
    el('bulkyFeeToggle').checked = state.includeBulkyFee;

    el('unitG').classList.toggle('is-selected', state.weightUnit === 'g');
    el('unitKg').classList.toggle('is-selected', state.weightUnit === 'kg');
    el('shapeBox').classList.toggle('is-selected', state.shape === 'box');
    el('shapeTube').classList.toggle('is-selected', state.shape === 'tube');
    el('chanOnline').classList.toggle('is-selected', state.channel === 'online');
    el('chanOmbud').classList.toggle('is-selected', state.channel === 'ombud');

    for (const btn of document.querySelectorAll('.preset-chip')) {
      btn.classList.toggle('is-selected', btn.dataset.preset === state.presetId);
    }
    for (const btn of document.querySelectorAll('.qw-btn')) {
      btn.classList.toggle('is-selected', Number(btn.dataset.grams) === state.weightGrams);
    }
  }

  function serviceTitle(id, t) {
    if (id === 'brev') return t.svcBrevName;
    if (id === 'tracked') return t.svcTrackedName;
    if (id === 'paketOnline') return t.svcPaketOnlineName;
    return t.svcPaketOmbudName;
  }

  function serviceMeta(id, t) {
    if (id === 'brev') return t.svcBrevMeta;
    if (id === 'tracked') return t.svcTrackedMeta;
    if (id === 'paketOnline') return t.svcPaketOnlineMeta;
    return t.svcPaketOmbudMeta;
  }

  function reasonLabel(reasons, t) {
    const map = {
      missing_input: t.reasonMissing,
      over_weight_2kg: t.reasonOver2kg,
      over_weight_1kg: t.reasonOver1kg,
      over_weight_20kg: t.reasonOver20kg,
      under_min_brev: t.reasonUnderMinBrev,
      over_dim_brev: t.reasonOverDimBrev,
      no_tube_tracked: t.reasonNoTubeTracked,
      under_min_paket: t.reasonUnderMinPaket,
      over_dim_paket: t.reasonOverDimPaket
    };
    return reasons.map(r => map[r] || t.noteIneligible).join(' · ');
  }

  function buildServiceNote(svc, res, t, lang) {
    if (!svc.eligible) return reasonLabel(svc.reasons, t);
    const parts = [];
    if (svc.id === 'brev') {
      parts.push(svc.stamps === 1 ? t.noteStampSingle : `${svc.stamps} ${t.noteStampsSuffix}`);
      if (svc.bulkyFlag) {
        parts.push(res.includeBulkyFee ? t.noteBulkyContract : t.noteBulkyRetail);
      }
    } else if (svc.id === 'tracked') {
      parts.push(res.isBulky ? t.noteTrackedBulky : t.noteStandard);
    } else if (svc.id === 'paketOnline') {
      parts.push(svc.specialHandling ? t.noteSpecialOnline : t.noteOnlineSave.replace('{save}', formatSek(res.onlineSavingsOre, lang)));
    } else if (svc.id === 'paketOmbud') {
      parts.push(svc.specialHandling ? t.noteSpecialOmbud : t.noteStandard);
    }
    return parts.join(' · ');
  }

  function renderTariffTables() {
    const lang = currentLang();
    const brevBody = el('tariffBrevBody');
    if (brevBody) {
      brevBody.textContent = '';
      const trackedMap = new Map(TRACKED_LETTER_TIERS.map(r => [r.maxGrams, r.priceOre]));
      for (const row of BREV_TIERS) {
        const tr = document.createElement('tr');
        const tdW = document.createElement('td');
        tdW.className = 'tabular';
        tdW.textContent = row.maxGrams >= 1000 ? `${row.maxGrams / 1000} kg` : `${row.maxGrams} g`;
        const tdB = document.createElement('td');
        tdB.className = 'num';
        tdB.textContent = `${formatSek(row.priceOre, lang)} (${row.stamps})`;
        const tdT = document.createElement('td');
        tdT.className = 'num';
        const trOre = trackedMap.get(row.maxGrams);
        tdT.textContent = trOre ? formatSek(trOre, lang) : '—';
        tr.append(tdW, tdB, tdT);
        brevBody.append(tr);
      }
    }
    const paketBody = el('tariffPaketBody');
    if (paketBody) {
      paketBody.textContent = '';
      for (const row of PAKET_TIERS) {
        const tr = document.createElement('tr');
        const tdW = document.createElement('td');
        tdW.className = 'tabular';
        tdW.textContent = `${row.maxGrams / 1000} kg`;
        const tdO = document.createElement('td');
        tdO.className = 'num';
        tdO.textContent = formatSek(row.onlineOre, lang);
        const tdA = document.createElement('td');
        tdA.className = 'num';
        tdA.textContent = formatSek(row.ombudOre, lang);
        tr.append(tdW, tdO, tdA);
        paketBody.append(tr);
      }
    }
  }

  function updateGauge(fillEl, valEl, currentMm, limitMm, warnMm = limitMm) {
    const pct = limitMm > 0 ? Math.min(100, Math.round((currentMm / limitMm) * 100)) : 0;
    fillEl.style.width = `${pct}%`;
    fillEl.classList.remove('is-warn', 'is-over');
    if (currentMm > limitMm) fillEl.classList.add('is-over');
    else if (currentMm > warnMm) fillEl.classList.add('is-warn');
    valEl.textContent = `${formatCmFromMm(currentMm)} cm / ${formatCmFromMm(limitMm)} cm`;
  }

  function render() {
    const lang = currentLang();
    const t = messages[lang];
    const res = evaluateShipment(state);

    el('rateReviewBanner').hidden = !isRateReviewDue();

    const { length, width, height } = res.dimensionsMm;
    el('sumValue').textContent = `${formatCmFromMm(res.sumMm)} cm`;
    el('girthValue').textContent = `${formatCmFromMm(res.girthMm)} cm`;
    el('sortedDimsLabel').textContent = `${formatCmFromMm(length)} × ${formatCmFromMm(width)} × ${formatCmFromMm(height)} cm`;

    const weightText = res.weightGrams >= 1000
      ? `${(res.weightGrams / 1000).toFixed(res.weightGrams % 1000 === 0 ? 0 : 2)} kg`
      : `${res.weightGrams} g`;
    el('printSpecsLine').textContent = `${weightText} · ${formatCmFromMm(length)} × ${formatCmFromMm(width)} × ${formatCmFromMm(height)} cm · ${state.shape === 'tube' ? t.shapeTube : t.shapeBox}`;

    // Hero + Mobile Summary
    const rec = res.recommended;
    const mailboxPill = el('mailboxPill');
    const msStatus = el('msStatus');
    const specialPill = el('specialPill');
    const heroHint = el('heroHint');

    if (rec) {
      const priceText = formatSek(rec.totalOre, lang);
      const nameText = serviceTitle(rec.id, t);
      el('heroService').textContent = nameText;
      el('heroPrice').textContent = priceText;
      el('heroSubNote').textContent = buildServiceNote(rec, res, t, lang);
      el('msService').textContent = nameText;
      el('msPrice').textContent = priceText;
      heroHint.hidden = true;
    } else {
      el('heroService').textContent = res.hasValidInput ? t.noMatchTitle : t.enterDimsHint;
      el('heroPrice').textContent = '—';
      el('heroSubNote').textContent = '';
      el('msService').textContent = res.hasValidInput ? t.noMatchTitle : t.enterDimsHint;
      el('msPrice').textContent = '—';
      heroHint.textContent = res.hasValidInput ? t.noMatchHint : t.enterDimsHint;
      heroHint.hidden = false;
    }

    mailboxPill.className = 'status-pill';
    msStatus.className = 'status-pill';
    if (!res.hasValidInput) {
      mailboxPill.textContent = t.reasonMissing;
      mailboxPill.classList.add('is-neutral');
      msStatus.textContent = t.reasonMissing;
      msStatus.classList.add('is-neutral');
    } else if (!rec) {
      mailboxPill.textContent = t.overLimitBadge;
      mailboxPill.classList.add('is-danger');
      msStatus.textContent = t.overLimitBadge;
      msStatus.classList.add('is-danger');
    } else if (res.fitsMailbox) {
      mailboxPill.textContent = t.mailboxFits;
      msStatus.textContent = t.mailboxFits;
    } else if (res.isBulky && res.services[0].eligible) {
      mailboxPill.textContent = t.mailboxBulky;
      mailboxPill.classList.add('is-warn');
      msStatus.textContent = t.mailboxBulky;
      msStatus.classList.add('is-warn');
    } else {
      mailboxPill.textContent = t.mailboxParcel;
      mailboxPill.classList.add('is-neutral');
      msStatus.textContent = t.mailboxParcel;
      msStatus.classList.add('is-neutral');
    }

    specialPill.hidden = !(res.hasValidInput && res.needsSpecialHandling && res.services[2].eligible);
    if (!specialPill.hidden) specialPill.textContent = t.specialHandlingBadge;

    // Boundary gauges
    updateGauge(el('gaugeTBar'), el('gaugeTVal'), height, LIMITS_MM.brevBulkyT, LIMITS_MM.brevBulkyT);
    const lenLimit = length <= LIMITS_MM.brevMaxL ? LIMITS_MM.brevMaxL
      : length <= LIMITS_MM.paketStdL ? LIMITS_MM.paketStdL
      : LIMITS_MM.paketMaxL;
    updateGauge(el('gaugeLBar'), el('gaugeLVal'), length, lenLimit, LIMITS_MM.paketStdL);
    const useBrevSum = res.sumMm <= LIMITS_MM.brevMaxSum && length <= LIMITS_MM.brevMaxL && res.weightGrams <= 2000;
    updateGauge(
      el('gaugeGBar'),
      el('gaugeGVal'),
      useBrevSum ? res.sumMm : res.girthMm,
      useBrevSum ? LIMITS_MM.brevMaxSum : LIMITS_MM.paketMaxGirth,
      useBrevSum ? LIMITS_MM.brevMaxSum : LIMITS_MM.paketMaxGirth
    );

    // Comparison table
    const tbody = el('compareBody');
    tbody.textContent = '';
    for (const svc of res.services) {
      const tr = document.createElement('tr');
      if (rec && rec.id === svc.id) tr.classList.add('is-recommended');
      if (!svc.eligible) tr.classList.add('is-ineligible');

      const tdSvc = document.createElement('td');
      const nameSpan = document.createElement('span');
      nameSpan.className = 'svc-name';
      nameSpan.textContent = serviceTitle(svc.id, t);
      const metaSpan = document.createElement('span');
      metaSpan.className = 'svc-meta';
      metaSpan.textContent = serviceMeta(svc.id, t);
      tdSvc.append(nameSpan, metaSpan);

      const tdNote = document.createElement('td');
      tdNote.textContent = buildServiceNote(svc, res, t, lang);

      const tdPrice = document.createElement('td');
      tdPrice.className = 'num svc-price' + (svc.eligible ? '' : ' is-na');
      tdPrice.dir = 'ltr';
      tdPrice.textContent = svc.eligible ? formatSek(svc.totalOre, lang) : '—';

      tr.append(tdSvc, tdNote, tdPrice);
      tbody.append(tr);
    }
  }

  function applyMobileTab(tab) {
    activeMobileTab = tab;
    const map = {
      calc: ['tabCalc', 'panelCalc'],
      compare: ['tabCompare', 'panelCompare'],
      tariffs: ['tabTariffs', 'panelTariffs']
    };
    const isDesktop = matchMedia('(min-width: 960px)').matches;
    if (isDesktop) return;
    for (const [key, [btnId, panelId]] of Object.entries(map)) {
      const active = key === tab;
      el(btnId).setAttribute('aria-selected', String(active));
      const panel = el(panelId);
      panel.classList.toggle('is-active', active);
      panel.hidden = !active;
    }
  }

  function applyDesktopTab(tab) {
    activeDeskTab = tab;
    const isDesktop = matchMedia('(min-width: 960px)').matches;
    if (!isDesktop) return;
    el('panelCalc').hidden = false;
    el('panelCalc').classList.add('is-active');
    const showCompare = tab === 'compare';
    el('deskTabCompare').setAttribute('aria-selected', String(showCompare));
    el('deskTabTariffs').setAttribute('aria-selected', String(!showCompare));
    el('panelCompare').hidden = !showCompare;
    el('panelTariffs').hidden = showCompare;
  }

  function syncResponsiveLayout() {
    if (matchMedia('(min-width: 960px)').matches) {
      applyDesktopTab(activeDeskTab);
    } else {
      applyMobileTab(activeMobileTab);
    }
  }

  window.addEventListener('resize', syncResponsiveLayout);

  el('tabCalc').onclick = () => applyMobileTab('calc');
  el('tabCompare').onclick = () => applyMobileTab('compare');
  el('tabTariffs').onclick = () => applyMobileTab('tariffs');
  el('jumpCompareBtn').onclick = () => applyMobileTab('compare');
  el('deskTabCompare').onclick = () => applyDesktopTab('compare');
  el('deskTabTariffs').onclick = () => applyDesktopTab('tariffs');

  for (const btn of document.querySelectorAll('.preset-chip')) {
    btn.onclick = () => {
      const preset = PRESETS.find(p => p.id === btn.dataset.preset);
      if (!preset) return;
      state.presetId = preset.id;
      state.weightGrams = preset.weightGrams;
      state.weightUnit = preset.weightGrams >= 1000 ? 'kg' : 'g';
      state.lengthCm = preset.lengthCm;
      state.widthCm = preset.widthCm;
      state.heightCm = preset.heightCm;
      state.shape = preset.shape;
      syncInputsFromState();
      saveState();
      render();
    };
  }

  el('unitG').onclick = () => {
    state.weightUnit = 'g';
    syncInputsFromState();
    saveState();
  };
  el('unitKg').onclick = () => {
    state.weightUnit = 'kg';
    syncInputsFromState();
    saveState();
  };

  for (const btn of document.querySelectorAll('.qw-btn')) {
    btn.onclick = () => {
      state.presetId = null;
      state.weightGrams = Number(btn.dataset.grams);
      state.weightUnit = state.weightGrams >= 1000 ? 'kg' : 'g';
      syncInputsFromState();
      saveState();
      render();
    };
  }

  el('weightInput').oninput = e => {
    const rawVal = parseDecimal(e.target.value);
    state.presetId = null;
    state.weightGrams = Math.min(100000, Math.round(state.weightUnit === 'kg' ? rawVal * 1000 : rawVal));
    for (const btn of document.querySelectorAll('.preset-chip')) btn.classList.remove('is-selected');
    for (const btn of document.querySelectorAll('.qw-btn')) {
      btn.classList.toggle('is-selected', Number(btn.dataset.grams) === state.weightGrams);
    }
    saveState();
    render();
  };

  for (const [id, key] of [['dimLength', 'lengthCm'], ['dimWidth', 'widthCm'], ['dimHeight', 'heightCm']]) {
    el(id).oninput = e => {
      state.presetId = null;
      state[key] = Math.min(500, parseDecimal(e.target.value));
      for (const btn of document.querySelectorAll('.preset-chip')) btn.classList.remove('is-selected');
      saveState();
      render();
    };
  }

  el('shapeBox').onclick = () => { state.presetId = null; state.shape = 'box'; syncInputsFromState(); saveState(); render(); };
  el('shapeTube').onclick = () => { state.presetId = null; state.shape = 'tube'; syncInputsFromState(); saveState(); render(); };
  el('chanOnline').onclick = () => { state.channel = 'online'; syncInputsFromState(); saveState(); render(); };
  el('chanOmbud').onclick = () => { state.channel = 'ombud'; syncInputsFromState(); saveState(); render(); };
  el('bulkyFeeToggle').onchange = e => { state.includeBulkyFee = Boolean(e.target.checked); saveState(); render(); };

  el('resetBtn').onclick = () => {
    const prev = { ...state };
    state = DEFAULT_STATE();
    syncInputsFromState();
    saveState();
    render();
    showToast(messages[currentLang()].resetToast, prev);
  };

  el('copyBtn').onclick = async () => {
    const lang = currentLang();
    const t = messages[lang];
    const res = evaluateShipment(state);
    const { length, width, height } = res.dimensionsMm;
    const lines = [
      `${t.appTitle} (${LAW_META.region} ${LAW_META.taxYear})`,
      `${t.weightLabel}: ${res.weightGrams} g | ${formatCmFromMm(length)}×${formatCmFromMm(width)}×${formatCmFromMm(height)} cm`,
      res.recommended
        ? `${t.recLabel}: ${serviceTitle(res.recommended.id, t)} — ${formatSek(res.recommended.totalOre, lang)} (${buildServiceNote(res.recommended, res, t, lang)})`
        : `${t.noMatchTitle}`,
      t.disclaimerShort
    ];
    const text = lines.join('\n');
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        showToast(t.copiedToast);
        return;
      }
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.append(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      showToast(ok ? t.copiedToast : t.copyFailedToast);
    } catch {
      showToast(t.copyFailedToast);
    }
  };

  el('printBtn').onclick = () => {
    if (typeof window.print === 'function') window.print();
  };

  syncInputsFromState();
  translate();
  syncResponsiveLayout();
})();
