import { INDICATOR_METAS } from '../data/baselineData';
import {
  AppConfiguration,
  IndicatorMeta,
  SatkerCategory,
  SatkerData,
  SatkerMaster,
  SummaryThresholdResult,
  UserProfile,
} from '../types/mongrc';

export const NORMALIZED_INDICATOR_METAS: IndicatorMeta[] = INDICATOR_METAS.filter(
  (m) => m.pKey !== null
);

export const INDICATOR_META_BY_KEY: ReadonlyMap<string, IndicatorMeta> = new Map(
  INDICATOR_METAS.map((m) => [m.key, m])
);

const PERIOD_SORT_PRIORITY = new Map<string, number>([
  ['triwulan i', 1],
  ['triwulan 1', 1],
  ['q1', 1],
  ['triwulan ii', 2],
  ['triwulan 2', 2],
  ['q2', 2],
  ['triwulan iii', 3],
  ['triwulan 3', 3],
  ['q3', 3],
  ['triwulan iv', 4],
  ['triwulan 4', 4],
  ['q4', 4],
  ['semester i', 5],
  ['semester 1', 5],
  ['semester ii', 6],
  ['semester 2', 6],
  ['tahunan', 7],
]);

export const QUARTERLY_PERIODS = [
  'Triwulan I',
  'Triwulan II',
  'Triwulan III',
  'Triwulan IV',
] as const;

export type CanonicalQuarter = (typeof QUARTERLY_PERIODS)[number];

const QUARTER_ALIAS_MAP = new Map<string, CanonicalQuarter>([
  ['triwulan i', 'Triwulan I'],
  ['triwulan 1', 'Triwulan I'],
  ['tw i', 'Triwulan I'],
  ['tw 1', 'Triwulan I'],
  ['tw1', 'Triwulan I'],
  ['q1', 'Triwulan I'],
  ['triwulan ii', 'Triwulan II'],
  ['triwulan 2', 'Triwulan II'],
  ['tw ii', 'Triwulan II'],
  ['tw 2', 'Triwulan II'],
  ['tw2', 'Triwulan II'],
  ['q2', 'Triwulan II'],
  ['triwulan iii', 'Triwulan III'],
  ['triwulan 3', 'Triwulan III'],
  ['tw iii', 'Triwulan III'],
  ['tw 3', 'Triwulan III'],
  ['tw3', 'Triwulan III'],
  ['q3', 'Triwulan III'],
  ['triwulan iv', 'Triwulan IV'],
  ['triwulan 4', 'Triwulan IV'],
  ['tw iv', 'Triwulan IV'],
  ['tw 4', 'Triwulan IV'],
  ['tw4', 'Triwulan IV'],
  ['q4', 'Triwulan IV'],
]);

export function normalizeQuarterLabel(raw: unknown): CanonicalQuarter | null {
  const token = normalizeTextToken(raw);
  if (!token) return null;
  return QUARTER_ALIAS_MAP.get(token) ?? null;
}

export function isValidNumericScore(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val);
}

/**
 * Parse raw indicator input: blank, null, undefined, '-', 'NULL', or 'N/A' -> null; numeric 0 stays 0.
 */
export function parseOptionalScoreValue(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const cleaned = String(val).replace(',', '.').trim();
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();
  if (lower === 'null' || lower === '-' || lower === 'n/a' || lower === 'na') {
    return null;
  }
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

export function round2(num: number): number {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

export function getDimensionMaxScore(meta: Pick<IndicatorMeta, 'scale'>): number {
  return meta.scale === '5-scale' ? 5 : 100;
}

export function calculateNormalizedPercentage(
  meta: Pick<IndicatorMeta, 'scale'>,
  rawValue: number | null | undefined
): number | null {
  if (!isValidNumericScore(rawValue)) return null;
  const maxScore = getDimensionMaxScore(meta);
  return round2((rawValue / maxScore) * 100);
}

/**
 * Return only indicators that have at least one non-NULL numeric value in the period dataset.
 */
export function getActivePeriodIndicatorMetas(satkers: SatkerData[]): IndicatorMeta[] {
  if (satkers.length === 0) return [];
  return INDICATOR_METAS.filter((meta) =>
    satkers.some((s) => isValidNumericScore(s[meta.key]))
  );
}

export function getActivePeriodNormalizedIndicatorMetas(satkers: SatkerData[]): IndicatorMeta[] {
  return getActivePeriodIndicatorMetas(satkers).filter((m) => m.pKey !== null);
}

/**
 * Recalculate normalized P-scores and composite AVERAGE dynamically from non-NULL indicators.
 */
export function recalculateSatkerScores(satker: Partial<SatkerData>): SatkerData {
  const normalizedScores: Partial<Record<NonNullable<IndicatorMeta['pKey']>, number | null>> = {};
  let pSum = 0;
  let validPCount = 0;

  for (let i = 0; i < NORMALIZED_INDICATOR_METAS.length; i++) {
    const meta = NORMALIZED_INDICATOR_METAS[i];
    const rawVal = parseOptionalScoreValue(satker[meta.key]);
    const pScore = calculateNormalizedPercentage(meta, rawVal);
    if (meta.pKey) {
      normalizedScores[meta.pKey] = pScore;
      if (pScore !== null) {
        pSum += pScore;
        validPCount += 1;
      }
    }
  }

  const average = validPCount > 0 ? round2(pSum / validPCount) : null;

  return {
    no: satker.no ?? 1,
    unitKerja: satker.unitKerja ?? 'Satker Baru',
    satker: satker.satker ?? 'Satker',
    category: satker.category ?? 'Balai Kelas I',
    year: satker.year,
    evaluationPeriod: satker.evaluationPeriod,
    sheetRowNumber: satker.sheetRowNumber,
    ski: parseOptionalScoreValue(satker.ski),
    spip: parseOptionalScoreValue(satker.spip),
    mri: parseOptionalScoreValue(satker.mri),
    iepk: parseOptionalScoreValue(satker.iepk),
    spipt: parseOptionalScoreValue(satker.spipt),
    wbkRb: parseOptionalScoreValue(satker.wbkRb),
    sakip: parseOptionalScoreValue(satker.sakip),
    nka: parseOptionalScoreValue(satker.nka),
    ikpa: parseOptionalScoreValue(satker.ikpa),
    ipAsn: parseOptionalScoreValue(satker.ipAsn),
    arsip: parseOptionalScoreValue(satker.arsip),
    pekppp: parseOptionalScoreValue(satker.pekppp),
    pSki: normalizedScores.pSki ?? null,
    pSpip: normalizedScores.pSpip ?? null,
    pMri: normalizedScores.pMri ?? null,
    pIepk: normalizedScores.pIepk ?? null,
    pWbkRb: normalizedScores.pWbkRb ?? null,
    pSakip: normalizedScores.pSakip ?? null,
    pNka: normalizedScores.pNka ?? null,
    pIkpa: normalizedScores.pIkpa ?? null,
    pIpAsn: normalizedScores.pIpAsn ?? null,
    pArsip: normalizedScores.pArsip ?? null,
    pPekppp: normalizedScores.pPekppp ?? null,
    average,
    notes: satker.notes,
    lastUpdatedBy: satker.lastUpdatedBy,
    lastUpdatedAt: satker.lastUpdatedAt,
  };
}

export function buildSatkerMasterMap(
  items: ReadonlyArray<SatkerMaster | SatkerData>
): Map<number, SatkerMaster> {
  const map = new Map<number, SatkerMaster>();
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const kodeSatker = Math.trunc('kodeSatker' in item ? item.kodeSatker : item.no);
    if (!kodeSatker || kodeSatker <= 0) continue;
    const rawCat = item.category === 'Direktorat' ? 'Pusat' : item.category;
    const category =
      rawCat === 'Balai Kelas I' && item.unitKerja.toLowerCase().includes('kelas ii')
        ? ('Balai Kelas II' as const)
        : rawCat;
    map.set(kodeSatker, {
      kodeSatker,
      unitKerja: item.unitKerja,
      satker: item.satker,
      category,
    });
  }
  return map;
}

export function applySatkerMastersToData(
  rows: SatkerData[],
  masterMap: ReadonlyMap<number, SatkerMaster>
): SatkerData[] {
  if (masterMap.size === 0) return rows;
  return rows.map((row) => {
    const master = masterMap.get(row.no);
    if (!master) return row;
    if (
      row.unitKerja === master.unitKerja &&
      row.satker === master.satker &&
      row.category === master.category
    ) {
      return row;
    }
    return {
      ...row,
      unitKerja: master.unitKerja,
      satker: master.satker,
      category: master.category,
    };
  });
}

export function formatNumber(val: number | null | undefined, decimals = 2): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '-';
  return val.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function isIndicatorTercapai(
  indicator: IndicatorMeta,
  value: number | null | undefined
): boolean {
  if (value === null || value === undefined) return false;
  return value >= indicator.threshold;
}

export const UNIT_CLASS_OPTIONS: SatkerCategory[] = [
  'Balai Besar',
  'Balai Kelas I',
  'Balai Kelas II',
  'Loka',
  'Pusat',
];

export function normalizeCategoryLabel(raw: unknown): SatkerCategory {
  const text = String(raw || '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (text === 'balai besar') return 'Balai Besar';
  if (text === 'balai kelas ii') return 'Balai Kelas II';
  if (text === 'balai kelas i') return 'Balai Kelas I';
  if (text === 'loka') return 'Loka';
  if (text === 'pusat' || text === 'direktorat') return 'Pusat';
  if (text.startsWith('balai besar')) return 'Balai Besar';
  if (text.includes('kelas ii') || text.includes('kelas 2')) return 'Balai Kelas II';
  if (text.includes('kelas i') || text.includes('kelas 1')) return 'Balai Kelas I';
  if (text.startsWith('loka')) return 'Loka';
  if (text.startsWith('direktorat') || text.startsWith('sekretariat') || text.startsWith('pusat')) {
    return 'Pusat';
  }
  return 'Balai Kelas I';
}

export function computeCategoryOptions(
  satkers: SatkerData[]
): Array<{ key: SatkerCategory; label: string; count: number }> {
  const counts: Record<string, number> = {
    'Balai Besar': 0,
    'Balai Kelas I': 0,
    'Balai Kelas II': 0,
    Loka: 0,
    Pusat: 0,
  };

  for (let i = 0; i < satkers.length; i++) {
    const rawCat = satkers[i].category;
    const cat =
      rawCat === 'Direktorat'
        ? 'Pusat'
        : rawCat in counts
        ? rawCat
        : 'Balai Kelas I';
    counts[cat] = (counts[cat] || 0) + 1;
  }

  return UNIT_CLASS_OPTIONS.map((key) => ({
    key,
    label: `${key} (${counts[key] ?? 0})`,
    count: counts[key] ?? 0,
  }));
}

export function filterSatkers(
  satkers: SatkerData[],
  selectedCategories: string[] | string,
  searchQuery: string
): SatkerData[] {
  const q = searchQuery.trim().toLowerCase();
  const selectedSet = Array.isArray(selectedCategories)
    ? new Set(selectedCategories)
    : selectedCategories === 'ALL'
    ? null
    : new Set([selectedCategories]);

  return satkers.filter((s) => {
    const normalizedCat = s.category === 'Direktorat' ? 'Pusat' : s.category;
    const matchCat =
      selectedSet === null ||
      selectedSet.has(normalizedCat) ||
      selectedSet.has(s.category);
    const matchSearch =
      !q ||
      s.satker.toLowerCase().includes(q) ||
      s.unitKerja.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });
}

export function normalizeTextToken(value: unknown): string {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function compareEvaluationPeriods(a: string, b: string): number {
  const pa = PERIOD_SORT_PRIORITY.get(normalizeTextToken(a));
  const pb = PERIOD_SORT_PRIORITY.get(normalizeTextToken(b));
  if (pa !== undefined && pb !== undefined) return pa - pb;
  if (pa !== undefined) return -1;
  if (pb !== undefined) return 1;
  return a.localeCompare(b, 'id');
}

export function extractAvailableYearsAndPeriods(
  allSatkers: SatkerData[],
  config?: Pick<AppConfiguration, 'evaluationYear' | 'evaluationPeriod'>
): {
  years: string[];
  periods: string[];
  periodsByYear: Record<string, string[]>;
} {
  const yearSet = new Set<string>();
  const periodSet = new Set<string>();
  const periodsByYearMap = new Map<string, Set<string>>();

  const fallbackYear = config?.evaluationYear?.trim();
  const fallbackPeriod = config?.evaluationPeriod?.trim();

  for (let i = 0; i < allSatkers.length; i++) {
    const row = allSatkers[i];
    const yr = row.year?.trim() || fallbackYear;
    const pd = row.evaluationPeriod?.trim() || fallbackPeriod;
    if (yr) yearSet.add(yr);
    if (pd) periodSet.add(pd);
    if (yr && pd) {
      let set = periodsByYearMap.get(yr);
      if (!set) {
        set = new Set<string>();
        periodsByYearMap.set(yr, set);
      }
      set.add(pd);
    }
  }

  if (fallbackYear) yearSet.add(fallbackYear);
  if (fallbackPeriod) periodSet.add(fallbackPeriod);

  const years = Array.from(yearSet).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  const periods = Array.from(periodSet).sort(compareEvaluationPeriods);
  const periodsByYear: Record<string, string[]> = {};
  for (const [yr, set] of periodsByYearMap.entries()) {
    periodsByYear[yr] = Array.from(set).sort(compareEvaluationPeriods);
  }

  return { years, periods, periodsByYear };
}

export function filterSatkersByPeriod(
  allSatkers: SatkerData[],
  year: string,
  period: string,
  fallbackYear?: string,
  fallbackPeriod?: string
): SatkerData[] {
  const targetYear = normalizeTextToken(year);
  const targetPeriod = normalizeTextToken(period);

  const matched = allSatkers.filter((s) => {
    const rowYear = normalizeTextToken(s.year || fallbackYear || year);
    const rowPeriod = normalizeTextToken(s.evaluationPeriod || fallbackPeriod || period);
    const yearMatches = !targetYear || !rowYear || rowYear === targetYear;
    const periodMatches = !targetPeriod || !rowPeriod || rowPeriod === targetPeriod;
    return yearMatches && periodMatches;
  });

  // Deduplicate by satker.no within the selected period, keeping the latest/last row
  const byNo = new Map<number, SatkerData>();
  for (let i = 0; i < matched.length; i++) {
    byNo.set(matched[i].no, matched[i]);
  }
  return Array.from(byNo.values()).sort((a, b) => a.no - b.no);
}

/**
 * Check whether a user has organizational unit edit permission for a specific Satker.
 */
export function canUserEditSatker(user: UserProfile | null, satker: SatkerData): boolean {
  if (!user || user.status === 'inactive' || user.role === 'Viewer' || user.role === 'Auditor') {
    return false;
  }
  if (user.role === 'Admin') return true;
  if (user.role === 'Satker PIC') {
    if (user.assignedSatkerNo !== undefined && user.assignedSatkerNo === satker.no) {
      return true;
    }
    const assigned = normalizeTextToken(user.assignedSatker);
    if (assigned) {
      return (
        assigned === normalizeTextToken(satker.satker) ||
        assigned === normalizeTextToken(satker.unitKerja)
      );
    }
    const agency = normalizeTextToken(user.agency);
    if (agency) {
      return (
        agency === normalizeTextToken(satker.unitKerja) ||
        agency === normalizeTextToken(satker.satker)
      );
    }
  }
  return false;
}

/**
 * Single-pass calculation of dynamic summary statistics (TERCAPAI, TIDAK TERCAPAI, Averages)
 * scoped strictly to active (non-all-NULL) indicators in the evaluation period.
 */
export function calculateSummaryStats(satkers: SatkerData[]) {
  const count = satkers.length;
  const activeIndicators = getActivePeriodIndicatorMetas(satkers);
  const activeNormalizedIndicators = activeIndicators.filter((m) => m.pKey !== null);

  if (count === 0) {
    return {
      nationalAverage: null as number | null,
      tercapaiSummary: [] as SummaryThresholdResult[],
      rawAverages: {} as Record<string, number | null>,
      pAverages: {} as Record<string, number | null>,
      activeIndicators,
      activeNormalizedIndicators,
    };
  }

  const metricCount = activeIndicators.length;
  const rawSums = new Float64Array(metricCount);
  const validCounts = new Uint32Array(metricCount);
  const pSums = new Float64Array(metricCount);
  const validPCounts = new Uint32Array(metricCount);
  const tercapaiCounts = new Uint32Array(metricCount);
  const tidakTercapaiCounts = new Uint32Array(metricCount);
  let totalAvgSum = 0;
  let validAvgCount = 0;

  for (let sIdx = 0; sIdx < count; sIdx++) {
    const s = satkers[sIdx];
    if (isValidNumericScore(s.average)) {
      totalAvgSum += s.average;
      validAvgCount += 1;
    }

    for (let mIdx = 0; mIdx < metricCount; mIdx++) {
      const meta = activeIndicators[mIdx];
      const v = s[meta.key];
      if (isValidNumericScore(v)) {
        rawSums[mIdx] += v;
        validCounts[mIdx] += 1;
        if (v >= meta.threshold) {
          tercapaiCounts[mIdx] += 1;
        } else {
          tidakTercapaiCounts[mIdx] += 1;
        }
        if (meta.pKey) {
          const pScore = calculateNormalizedPercentage(meta, v);
          if (pScore !== null) {
            pSums[mIdx] += pScore;
            validPCounts[mIdx] += 1;
          }
        }
      }
    }
  }

  const rawAverages: Record<string, number | null> = {};
  const pAverages: Record<string, number | null> = {};
  const tercapaiSummary: SummaryThresholdResult[] = new Array(metricCount);

  for (let mIdx = 0; mIdx < metricCount; mIdx++) {
    const meta = activeIndicators[mIdx];
    const valid = validCounts[mIdx];
    const validP = validPCounts[mIdx];
    const tercapai = tercapaiCounts[mIdx];
    const tidakTercapai = tidakTercapaiCounts[mIdx];

    rawAverages[meta.key] = valid > 0 ? round2(rawSums[mIdx] / valid) : null;
    if (meta.pKey) {
      pAverages[meta.pKey] = validP > 0 ? round2(pSums[mIdx] / validP) : null;
    }

    tercapaiSummary[mIdx] = {
      indicatorKey: meta.key,
      label: meta.label,
      threshold: meta.threshold,
      tercapaiCount: tercapai,
      tidakTercapaiCount: tidakTercapai,
      totalEvaluated: valid,
      achievementRate: valid > 0 ? round2((tercapai / valid) * 100) : 0,
    };
  }

  return {
    nationalAverage: validAvgCount > 0 ? round2(totalAvgSum / validAvgCount) : null,
    tercapaiSummary,
    rawAverages,
    pAverages,
    activeIndicators,
    activeNormalizedIndicators,
  };
}

/**
 * Generate CSV string compliant with the MonGRC format (including Year & Evaluation Period),
 * omitting indicator columns that are entirely NULL in the evaluation period.
 */
export function exportSatkersToCSV(
  satkers: SatkerData[],
  contextMeta?: { year?: string; evaluationPeriod?: string }
): string {
  const summary = calculateSummaryStats(satkers);
  const activeMetas = summary.activeIndicators;
  const activeNormalizedMetas = summary.activeNormalizedIndicators;

  const headers = [
    'No',
    'Tahun',
    'Periode Evaluasi',
    'Unit Kerja / Satuan Kerja',
    'SATKER',
    'Kategori',
    ...activeMetas.map((m) => m.label),
    ...activeNormalizedMetas.map((m) => `P${m.label.replace('/', '')}`),
    'AVERAGE',
  ];

  const escapeCSV = (val: string | number | null | undefined): string => {
    if (val === null || val === undefined) return '';
    if (typeof val === 'number') {
      return `"${formatNumber(val, 2)}"`;
    }
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = satkers.map((s) =>
    [
      s.no,
      escapeCSV(s.year || contextMeta?.year || ''),
      escapeCSV(s.evaluationPeriod || contextMeta?.evaluationPeriod || ''),
      escapeCSV(s.unitKerja),
      escapeCSV(s.satker),
      escapeCSV(s.category),
      ...activeMetas.map((m) => escapeCSV(s[m.key] as number | null)),
      ...activeNormalizedMetas.map((m) => escapeCSV(s[m.pKey!] as number | null)),
      escapeCSV(s.average),
    ].join(',')
  );

  const pCount = activeNormalizedMetas.length;

  const avgRow = [
    '',
    '',
    '',
    '"Rata-Rata Satker"',
    'RATA-RATA',
    '',
    ...activeMetas.map((m) => escapeCSV(summary.rawAverages[m.key])),
    ...activeNormalizedMetas.map((m) => escapeCSV(summary.pAverages[m.pKey!])),
    escapeCSV(summary.nationalAverage),
  ].join(',');

  const tercapaiHeader = [
    '',
    '',
    '',
    '',
    '',
    '',
    ...activeMetas.map((m) => m.label),
    ...Array(pCount + 1).fill(''),
  ].join(',');

  const tercapaiCounts = [
    '',
    '',
    '',
    '',
    'TERCAPAI',
    '',
    ...summary.tercapaiSummary.map((t) => t.tercapaiCount),
    ...Array(pCount + 1).fill(''),
  ].join(',');

  const tidakTercapaiCounts = [
    '',
    '',
    '',
    '',
    'TIDAK TERCAPAI',
    '',
    ...summary.tercapaiSummary.map((t) => t.tidakTercapaiCount),
    ...Array(pCount + 1).fill(''),
  ].join(',');

  return [
    headers.join(','),
    ...rows,
    avgRow,
    Array(headers.length - 1).fill('').join(','),
    tercapaiHeader,
    tercapaiCounts,
    tidakTercapaiCounts,
  ].join('\n');
}

/**
 * Parse an uploaded CSV text into SatkerData records using dynamic header detection
 * (with positional fallback for legacy CSVs without Tahun / Periode Evaluasi headers).
 */
export function parseCSVToSatkers(
  csvText: string,
  fallbackMeta?: {
    year?: string;
    evaluationPeriod?: string;
    satkerMasterMap?: ReadonlyMap<number, SatkerMaster>;
  }
): { satkers: SatkerData[]; errors: string[] } {
  const errors: string[] = [];
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return { satkers: [], errors: ['File CSV kosong atau tidak memiliki data.'] };
  }

  const parseLine = (line: string): string[] => {
    const res: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        res.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    res.push(cur.trim());
    return res;
  };

  const parseVal = (str: string | undefined): number | null => {
    if (!str) return null;
    const clean = str.replace(/"/g, '').trim();
    return parseOptionalScoreValue(clean);
  };

  const rawHeaders = parseLine(lines[0]).map((h) => h.replace(/"/g, '').trim().toLowerCase());
  const findCol = (aliases: string[]): number =>
    rawHeaders.findIndex((h) => aliases.includes(h));

  const colNo = findCol(['kodesatker', 'kode_satker', 'kode satker', 'no', 'nomor']);
  const colYear = findCol(['year', 'tahun', 'tahun evaluasi', 'evaluation year']);
  const colPeriod = findCol(['evaluationperiod', 'evaluation_period', 'periode evaluasi', 'periode', 'triwulan', 'evaluation period', 'period']);
  const colUnit = findCol(['satkerlongname', 'satker_long_name', 'unit kerja / satuan kerja', 'unit kerja', 'satuan kerja']);
  const colSatker = findCol(['satkershortname', 'satker_short_name', 'satker']);
  const colCategory = findCol(['kategori', 'category']);

  const indicatorCols: Record<string, number> = {};
  for (const meta of INDICATOR_METAS) {
    const idx = findCol([meta.label.toLowerCase(), meta.key.toLowerCase()]);
    if (idx !== -1) indicatorCols[meta.key] = idx;
  }

  const hasDynamicHeaders =
    colNo !== -1 && (colSatker !== -1 || colUnit !== -1 || Object.keys(indicatorCols).length > 0);

  const parsedSatkers: SatkerData[] = [];

  for (let idx = 1; idx < lines.length; idx++) {
    const parts = parseLine(lines[idx]);
    const noStr = hasDynamicHeaders ? parts[colNo] : parts[0];
    const noVal = parseInt(noStr, 10);
    const unitRaw = hasDynamicHeaders ? (colUnit !== -1 ? parts[colUnit] : '') : parts[1];
    const satkerRaw = hasDynamicHeaders ? (colSatker !== -1 ? parts[colSatker] : '') : parts[2];

    if (
      isNaN(noVal) ||
      unitRaw?.toLowerCase().includes('rata-rata') ||
      satkerRaw?.toLowerCase().includes('tercapai')
    ) {
      continue;
    }

    const master = fallbackMeta?.satkerMasterMap?.get(noVal);
    const unitKerja = master?.unitKerja || unitRaw || `Satker ${noVal}`;
    const satker = master?.satker || satkerRaw || unitKerja;
    const categoryRaw =
      master?.category ||
      (hasDynamicHeaders && colCategory !== -1 ? parts[colCategory] : '') ||
      unitKerja;
    const category = normalizeCategoryLabel(categoryRaw);

    const year =
      (colYear !== -1 ? parts[colYear]?.replace(/"/g, '').trim() : '') ||
      fallbackMeta?.year;
    const evaluationPeriod =
      (colPeriod !== -1 ? parts[colPeriod]?.replace(/"/g, '').trim() : '') ||
      fallbackMeta?.evaluationPeriod;

    const getMetricVal = (key: string, legacyPos: number): number | null => {
      const col = indicatorCols[key];
      if (col !== undefined) return parseVal(parts[col]);
      return hasDynamicHeaders ? null : parseVal(parts[legacyPos]);
    };

    const rawRecord: Partial<SatkerData> = {
      no: noVal,
      unitKerja,
      satker,
      category,
      year: year || undefined,
      evaluationPeriod: evaluationPeriod || undefined,
      ski: getMetricVal('ski', 3),
      spip: getMetricVal('spip', 4),
      mri: getMetricVal('mri', 5),
      iepk: getMetricVal('iepk', 6),
      spipt: getMetricVal('spipt', 7),
      wbkRb: getMetricVal('wbkRb', 8),
      sakip: getMetricVal('sakip', 9),
      nka: getMetricVal('nka', 10),
      ikpa: getMetricVal('ikpa', 11),
      ipAsn: getMetricVal('ipAsn', 12),
      arsip: getMetricVal('arsip', 13),
      pekppp: getMetricVal('pekppp', 14),
    };

    parsedSatkers.push(recalculateSatkerScores(rawRecord));
  }

  if (parsedSatkers.length === 0) {
    errors.push('Tidak dapat menemukan baris Satker valid dalam CSV.');
  }

  return { satkers: parsedSatkers, errors };
}

export interface QuarterBucket {
  quarter: CanonicalQuarter;
  shortLabel: 'TW I' | 'TW II' | 'TW III' | 'TW IV';
  rows: SatkerData[];
}

const SHORT_QUARTER_LABEL: Record<CanonicalQuarter, QuarterBucket['shortLabel']> = {
  'Triwulan I': 'TW I',
  'Triwulan II': 'TW II',
  'Triwulan III': 'TW III',
  'Triwulan IV': 'TW IV',
};

/**
 * Group and deduplicate SatkerData rows into canonical Triwulan I-IV buckets for a target year.
 */
export function groupSatkersByQuarter(
  allSatkers: SatkerData[],
  year: string,
  fallbackYear?: string,
  fallbackPeriod?: string
): QuarterBucket[] {
  const targetYear = normalizeTextToken(year);
  const byQuarter = new Map<CanonicalQuarter, Map<number, SatkerData>>();

  for (const q of QUARTERLY_PERIODS) {
    byQuarter.set(q, new Map<number, SatkerData>());
  }

  for (let i = 0; i < allSatkers.length; i++) {
    const row = allSatkers[i];
    const rowYear = normalizeTextToken(row.year || fallbackYear || year);
    if (targetYear && rowYear && rowYear !== targetYear) continue;

    const quarter = normalizeQuarterLabel(row.evaluationPeriod || fallbackPeriod);
    if (!quarter) continue;

    const bucketMap = byQuarter.get(quarter);
    if (bucketMap) {
      bucketMap.set(row.no, row);
    }
  }

  return QUARTERLY_PERIODS.map((quarter) => ({
    quarter,
    shortLabel: SHORT_QUARTER_LABEL[quarter],
    rows: Array.from(byQuarter.get(quarter)?.values() ?? []).sort((a, b) => a.no - b.no),
  }));
}

export interface ChronologicalPeriodBucket {
  key: string;
  year: string;
  period: string;
  label: string;
  shortLabel: string;
  compactLabel: string;
  rows: SatkerData[];
}

function normalizePeriodDisplayLabel(raw: unknown): string {
  const quarter = normalizeQuarterLabel(raw);
  if (quarter) return quarter;
  const token = normalizeTextToken(raw);
  if (token === 'semester i' || token === 'semester 1') return 'Semester I';
  if (token === 'semester ii' || token === 'semester 2') return 'Semester II';
  if (token === 'tahunan') return 'Tahunan';
  return String(raw ?? '').trim().replace(/\s+/g, ' ');
}

function formatCompactPeriodName(period: string): string {
  const quarter = normalizeQuarterLabel(period);
  if (quarter) return SHORT_QUARTER_LABEL[quarter];
  const token = normalizeTextToken(period);
  if (token === 'semester i' || token === 'semester 1') return 'Sem I';
  if (token === 'semester ii' || token === 'semester 2') return 'Sem II';
  return period;
}

/**
 * Group and deduplicate all populated SatkerData rows chronologically across all spanning years and evaluation periods.
 */
export function groupSatkersAllPeriodsChronological(
  allSatkers: SatkerData[],
  fallbackYear?: string,
  fallbackPeriod?: string
): ChronologicalPeriodBucket[] {
  const bucketMap = new Map<
    string,
    { year: string; period: string; rowsByNo: Map<number, SatkerData> }
  >();

  for (let i = 0; i < allSatkers.length; i++) {
    const row = allSatkers[i];
    const yr = String(row.year || fallbackYear || '').trim();
    const pdRaw = String(row.evaluationPeriod || fallbackPeriod || '').trim();
    const pd = normalizePeriodDisplayLabel(pdRaw);
    if (!yr && !pd) continue;

    const yrToken = normalizeTextToken(yr);
    const pdToken = normalizeTextToken(pd);
    const key = `${yrToken}__${pdToken}`;

    let entry = bucketMap.get(key);
    if (!entry) {
      entry = {
        year: yr || '-',
        period: pd || '-',
        rowsByNo: new Map<number, SatkerData>(),
      };
      bucketMap.set(key, entry);
    }
    entry.rowsByNo.set(row.no, row);
  }

  return Array.from(bucketMap.entries())
    .map(([key, entry]) => {
      const rows = Array.from(entry.rowsByNo.values()).sort((a, b) => a.no - b.no);
      const compactPeriod = formatCompactPeriodName(entry.period);
      return {
        key,
        year: entry.year,
        period: entry.period,
        label: entry.year !== '-' ? `${entry.period} ${entry.year}` : entry.period,
        shortLabel: entry.year !== '-' ? `${compactPeriod} ${entry.year}` : compactPeriod,
        compactLabel: entry.year !== '-' ? `${compactPeriod} '${entry.year.slice(-2)}` : compactPeriod,
        rows,
      };
    })
    .filter((b) => b.rows.length > 0)
    .sort((a, b) => {
      const yearCmp = a.year.localeCompare(b.year, undefined, { numeric: true });
      if (yearCmp !== 0) return yearCmp;
      return compareEvaluationPeriods(a.period, b.period);
    });
}

export function computeQuarterCompositeAverage(rows: SatkerData[]): {
  value: number | null;
  evaluatedCount: number;
} {
  let sum = 0;
  let count = 0;
  for (let i = 0; i < rows.length; i++) {
    const avg = rows[i].average;
    if (isValidNumericScore(avg)) {
      sum += avg;
      count += 1;
    }
  }
  return {
    value: count > 0 ? round2(sum / count) : null,
    evaluatedCount: count,
  };
}

export function computeQuarterIndicatorAverage(
  rows: SatkerData[],
  meta: IndicatorMeta
): {
  rawValue: number | null;
  normalizedValue: number | null;
  evaluatedCount: number;
} {
  let rawSum = 0;
  let count = 0;
  for (let i = 0; i < rows.length; i++) {
    const val = rows[i][meta.key];
    if (isValidNumericScore(val)) {
      rawSum += val;
      count += 1;
    }
  }
  if (count === 0) {
    return { rawValue: null, normalizedValue: null, evaluatedCount: 0 };
  }
  const rawAvg = round2(rawSum / count);
  return {
    rawValue: rawAvg,
    normalizedValue: calculateNormalizedPercentage(meta, rawAvg),
    evaluatedCount: count,
  };
}

