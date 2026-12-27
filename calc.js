'use strict';

// PostNord Sweden domestic tariff constants (integer öre, mm, grams) — 2025–2026 tariffs.
const LAW_META = {
  region: 'SE',
  taxYear: '2025-2026',
  effectiveFrom: '2025-01-01',
  reviewDue: '2026-12-31',
  authority: 'PostNord Sverige AB',
  officialUrl: 'https://www.postnord.se/privat/skicka/priser-och-villkor/'
};

const BREV_TIERS = [
  { maxGrams: 50, priceOre: 2200, stamps: 1 },
  { maxGrams: 100, priceOre: 4400, stamps: 2 },
  { maxGrams: 250, priceOre: 6600, stamps: 3 },
  { maxGrams: 500, priceOre: 8800, stamps: 4 },
  { maxGrams: 1000, priceOre: 13200, stamps: 6 },
  { maxGrams: 2000, priceOre: 15400, stamps: 7 }
];

const TRACKED_LETTER_TIERS = [
  { maxGrams: 250, priceOre: 6100 },
  { maxGrams: 500, priceOre: 6900 },
  { maxGrams: 1000, priceOre: 8400 }
];

const PAKET_TIERS = [
  { maxGrams: 1000, onlineOre: 10500, ombudOre: 11500 },
  { maxGrams: 2000, onlineOre: 14500, ombudOre: 15400 },
  { maxGrams: 3000, onlineOre: 16000, ombudOre: 17000 },
  { maxGrams: 5000, onlineOre: 19000, ombudOre: 20100 },
  { maxGrams: 10000, onlineOre: 24500, ombudOre: 25700 },
  { maxGrams: 15000, onlineOre: 29500, ombudOre: 30400 },
  { maxGrams: 20000, onlineOre: 34500, ombudOre: 35500 }
];

const SURCHARGES_ORE = {
  contractBulky: 2200,
  specialOnline: 12500,
  specialOmbud: 21500
};

const LIMITS_MM = {
  brevMinL: 140,
  brevMinW: 90,
  brevMaxL: 600,
  brevMaxSum: 900,
  brevTubeMaxL: 900,
  brevTubeMaxLD2: 1040,
  brevBulkyT: 30,
  brevBulkyW: 250,
  paketMinL: 150,
  paketMinT: 15,
  paketStdL: 1200,
  paketStdW: 600,
  paketMaxL: 1500,
  paketMaxW: 700,
  paketMaxH: 1150,
  paketMaxGirth: 3000
};

const PRESETS = [
  { id: 'book', weightGrams: 420, lengthCm: 24, widthCm: 17, heightCm: 3.5, shape: 'box' },
  { id: 'envelope', weightGrams: 45, lengthCm: 22.9, widthCm: 16.2, heightCm: 0.8, shape: 'box' },
  { id: 'shoebox', weightGrams: 1400, lengthCm: 33, widthCm: 22, heightCm: 12, shape: 'box' },
  { id: 'poster', weightGrams: 850, lengthCm: 65, widthCm: 8, heightCm: 8, shape: 'tube' },
  { id: 'moving', weightGrams: 12000, lengthCm: 58, widthCm: 38, heightCm: 35, shape: 'box' }
];

function parseUtcDateMs(isoDate, endOfDay) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || '').trim());
  if (!m) return NaN;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  return endOfDay ? Date.UTC(y, mo, d, 23, 59, 59, 999) : Date.UTC(y, mo, d, 0, 0, 0, 0);
}

function isRateReviewDue(now = Date.now()) {
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const dueMs = parseUtcDateMs(LAW_META.reviewDue, true);
  if (!Number.isFinite(nowMs) || !Number.isFinite(dueMs)) return false;
  return nowMs > dueMs;
}

function clampNonNegInt(value, max) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(max, Math.round(num));
}

function cmToMm(cm) {
  const num = Number(cm);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(10000, Math.round(num * 10));
}

function formatSek(ore, lang = 'en') {
  const rounded = Math.round(ore);
  const hasOre = rounded % 100 !== 0;
  const sek = rounded / 100;
  try {
    return new Intl.NumberFormat(lang === 'sv' ? 'sv-SE' : 'en-SE', {
      minimumFractionDigits: hasOre ? 2 : 0,
      maximumFractionDigits: hasOre ? 2 : 0
    }).format(sek) + ' kr';
  } catch {
    return (hasOre ? sek.toFixed(2) : String(sek)) + ' kr';
  }
}

function formatCmFromMm(mm) {
  const val = Math.round(mm) / 10;
  return Number.isInteger(val) ? String(val) : val.toFixed(1);
}

function findTier(tiers, weightGrams) {
  for (const tier of tiers) {
    if (weightGrams <= tier.maxGrams) return tier;
  }
  return null;
}

function evaluateShipment(rawInput) {
  const weightGrams = clampNonNegInt(rawInput?.weightGrams, 100000);
  const rawMm = [
    cmToMm(rawInput?.lengthCm),
    cmToMm(rawInput?.widthCm),
    cmToMm(rawInput?.heightCm)
  ];
  const sortedMm = rawMm.slice().sort((a, b) => b - a);
  const [lengthMm, widthMm, heightMm] = sortedMm;
  const shape = rawInput?.shape === 'tube' ? 'tube' : 'box';
  const channel = rawInput?.channel === 'ombud' ? 'ombud' : 'online';
  const includeBulkyFee = Boolean(rawInput?.includeBulkyFee);

  const hasDims = lengthMm > 0 && widthMm > 0 && heightMm > 0;
  const hasValidInput = weightGrams > 0 && hasDims;

  const sumMm = lengthMm + widthMm + heightMm;
  const girthMm = lengthMm + 2 * (widthMm + heightMm);
  const isBulkyThickness = heightMm > LIMITS_MM.brevBulkyT;
  const isBulkyWidth = widthMm > LIMITS_MM.brevBulkyW;
  const isBulky = isBulkyThickness || isBulkyWidth || shape === 'tube';

  // Brev (domestic unstamped/stamped letter up to 2 kg)
  const brevReasons = [];
  if (!hasValidInput) brevReasons.push('missing_input');
  if (weightGrams > 2000) brevReasons.push('over_weight_2kg');
  if (hasDims) {
    if (shape === 'tube') {
      const ld2 = lengthMm + 2 * widthMm;
      if (lengthMm < 100 || ld2 < 170) brevReasons.push('under_min_brev');
      else if (lengthMm > LIMITS_MM.brevTubeMaxL || ld2 > LIMITS_MM.brevTubeMaxLD2) brevReasons.push('over_dim_brev');
    } else {
      if (lengthMm < LIMITS_MM.brevMinL || widthMm < LIMITS_MM.brevMinW) brevReasons.push('under_min_brev');
      if (lengthMm > LIMITS_MM.brevMaxL || sumMm > LIMITS_MM.brevMaxSum) brevReasons.push('over_dim_brev');
    }
  }
  const brevTier = weightGrams > 0 ? findTier(BREV_TIERS, weightGrams) : null;
  const brevEligible = hasValidInput && brevReasons.length === 0 && Boolean(brevTier);
  const brevBaseOre = brevEligible ? brevTier.priceOre : 0;
  const brevBulkyOre = brevEligible && isBulky && includeBulkyFee ? SURCHARGES_ORE.contractBulky : 0;
  const brevTotalOre = brevBaseOre + brevBulkyOre;
  const brevStamps = brevEligible ? brevTier.stamps + (brevBulkyOre > 0 ? 1 : 0) : 0;

  // Spårbart brev / Skicka hem (tracked up to 1 kg, box/envelope online)
  const trackedReasons = [];
  if (!hasValidInput) trackedReasons.push('missing_input');
  if (shape === 'tube') trackedReasons.push('no_tube_tracked');
  if (weightGrams > 1000) trackedReasons.push('over_weight_1kg');
  if (hasDims) {
    if (lengthMm < LIMITS_MM.brevMinL || widthMm < LIMITS_MM.brevMinW) trackedReasons.push('under_min_brev');
    if (lengthMm > LIMITS_MM.brevMaxL || sumMm > LIMITS_MM.brevMaxSum) trackedReasons.push('over_dim_brev');
  }
  const trackedTier = weightGrams > 0 ? findTier(TRACKED_LETTER_TIERS, weightGrams) : null;
  const trackedEligible = hasValidInput && trackedReasons.length === 0 && Boolean(trackedTier);
  const trackedTotalOre = trackedEligible ? trackedTier.priceOre : 0;

  // Service Point Paket (online Skicka Direkt & at Ombud, up to 20 kg)
  const paketReasons = [];
  if (!hasValidInput) paketReasons.push('missing_input');
  if (weightGrams > 20000) paketReasons.push('over_weight_20kg');
  if (hasDims) {
    if (lengthMm < LIMITS_MM.paketMinL || heightMm < LIMITS_MM.paketMinT) paketReasons.push('under_min_paket');
    if (
      lengthMm > LIMITS_MM.paketMaxL ||
      widthMm > LIMITS_MM.paketMaxW ||
      heightMm > LIMITS_MM.paketMaxH ||
      girthMm > LIMITS_MM.paketMaxGirth
    ) {
      paketReasons.push('over_dim_paket');
    }
  }
  const paketTier = weightGrams > 0 ? findTier(PAKET_TIERS, weightGrams) : null;
  const paketEligible = hasValidInput && paketReasons.length === 0 && Boolean(paketTier);
  const needsSpecialHandling = hasDims && (
    lengthMm > LIMITS_MM.paketStdL ||
    widthMm > LIMITS_MM.paketStdW ||
    shape === 'tube'
  );

  const paketOnlineBaseOre = paketEligible ? paketTier.onlineOre : 0;
  const paketOnlineSurchargeOre = paketEligible && needsSpecialHandling ? SURCHARGES_ORE.specialOnline : 0;
  const paketOnlineTotalOre = paketOnlineBaseOre + paketOnlineSurchargeOre;

  const paketOmbudBaseOre = paketEligible ? paketTier.ombudOre : 0;
  const paketOmbudSurchargeOre = paketEligible && needsSpecialHandling ? SURCHARGES_ORE.specialOmbud : 0;
  const paketOmbudTotalOre = paketOmbudBaseOre + paketOmbudSurchargeOre;

  const services = [
    {
      id: 'brev',
      eligible: brevEligible,
      tracked: false,
      channel: 'both',
      tierMaxGrams: brevTier ? brevTier.maxGrams : null,
      baseOre: brevBaseOre,
      surchargeOre: brevBulkyOre,
      totalOre: brevTotalOre,
      stamps: brevStamps,
      bulkyFlag: brevEligible && isBulky,
      reasons: brevReasons
    },
    {
      id: 'tracked',
      eligible: trackedEligible,
      tracked: true,
      channel: 'online',
      tierMaxGrams: trackedTier ? trackedTier.maxGrams : null,
      baseOre: trackedTotalOre,
      surchargeOre: 0,
      totalOre: trackedTotalOre,
      stamps: 0,
      bulkyFlag: trackedEligible && isBulky,
      reasons: trackedReasons
    },
    {
      id: 'paketOnline',
      eligible: paketEligible,
      tracked: true,
      channel: 'online',
      tierMaxGrams: paketTier ? paketTier.maxGrams : null,
      baseOre: paketOnlineBaseOre,
      surchargeOre: paketOnlineSurchargeOre,
      totalOre: paketOnlineTotalOre,
      stamps: 0,
      specialHandling: paketEligible && needsSpecialHandling,
      reasons: paketReasons
    },
    {
      id: 'paketOmbud',
      eligible: paketEligible,
      tracked: true,
      channel: 'ombud',
      tierMaxGrams: paketTier ? paketTier.maxGrams : null,
      baseOre: paketOmbudBaseOre,
      surchargeOre: paketOmbudSurchargeOre,
      totalOre: paketOmbudTotalOre,
      stamps: 0,
      specialHandling: paketEligible && needsSpecialHandling,
      reasons: paketReasons
    }
  ];

  const eligibleAll = services.filter(s => s.eligible);
  const preferredPool = eligibleAll.filter(s => s.channel === 'both' || s.channel === channel);
  const pickPool = preferredPool.length > 0 ? preferredPool : eligibleAll;
  const recommended = pickPool.slice().sort((a, b) => {
    if (a.totalOre !== b.totalOre) return a.totalOre - b.totalOre;
    return Number(b.tracked) - Number(a.tracked);
  })[0] || null;

  const cheapestTracked = eligibleAll
    .filter(s => s.tracked)
    .sort((a, b) => a.totalOre - b.totalOre)[0] || null;

  const fitsMailbox = hasValidInput && brevEligible && !isBulkyThickness && !isBulkyWidth && shape === 'box';

  return {
    hasValidInput,
    weightGrams,
    dimensionsMm: { length: lengthMm, width: widthMm, height: heightMm },
    sumMm,
    girthMm,
    shape,
    channel,
    includeBulkyFee,
    isBulky,
    isBulkyThickness,
    isBulkyWidth,
    fitsMailbox,
    needsSpecialHandling,
    services,
    recommended,
    cheapestTracked,
    onlineSavingsOre: paketEligible ? paketOmbudTotalOre - paketOnlineTotalOre : 0
  };
}

const PostNordCalc = {
  LAW_META,
  BREV_TIERS,
  TRACKED_LETTER_TIERS,
  PAKET_TIERS,
  SURCHARGES_ORE,
  LIMITS_MM,
  PRESETS,
  isRateReviewDue,
  cmToMm,
  formatSek,
  formatCmFromMm,
  evaluateShipment
};

if (typeof window !== 'undefined') window.PostNordCalc = PostNordCalc;
if (typeof module !== 'undefined' && module.exports) module.exports = PostNordCalc;
