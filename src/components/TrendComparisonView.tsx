import React, { useMemo, useState, useEffect, useRef } from 'react';
import { useGRC } from '../context/GRCContext';
import { INDICATOR_METAS } from '../data/baselineData';
import { IndicatorMeta, SatkerCategory, SatkerData } from '../types/mongrc';
import {
  UNIT_CLASS_OPTIONS,
  computeQuarterCompositeAverage,
  computeQuarterIndicatorAverage,
  formatNumber,
  getActivePeriodIndicatorMetas,
  groupSatkersAllPeriodsChronological,
  groupSatkersByQuarter,
  isValidNumericScore,
  round2,
} from '../utils/grcCalculations';
import {
  TrendingUp,
  Search,
  Info,
  RotateCcw,
  ChevronDown,
  Check,
  Trophy,
} from 'lucide-react';

type ScopeType = 'all' | 'class' | 'satker';
type MetricMode = 'composite' | 'indicators';
type IndicatorScaleMode = 'normalized' | 'raw';
type IndicatorKey = IndicatorMeta['key'];

const ALL_PERIODS_OPTION = 'ALL';
const DEFAULT_TREND_INDICATORS: IndicatorKey[] = ['spip', 'mri', 'sakip', 'ikpa'];

const SERIES_PALETTE = [
  '#007376', // Kemenkes Teal
  '#E4872D', // Amber
  '#06B3BC', // Cyan
  '#43B178', // Emerald
  '#6366f1', // Indigo
  '#ec4899', // Rose/Pink
  '#0284c7', // Sky
  '#8b5cf6', // Violet
  '#d97706', // Dark Amber
  '#0f766e', // Deep Teal
  '#be123c', // Crimson
  '#4f46e5', // Royal Blue
];

interface TrendPeriodBucket {
  key: string;
  year: string;
  period: string;
  fullLabel: string;
  axisLabel: string;
  shortLabel: string;
  rows: SatkerData[];
}

interface PeriodPoint {
  key: string;
  fullLabel: string;
  shortLabel: string;
  value: number | null;
  rawValue: number | null;
  normalizedValue: number | null;
  evaluatedCount: number;
  deltaFromPrev: number | null;
  prevPeriodLabel: string | null;
}

interface TrendSeries {
  id: string;
  label: string;
  subLabel?: string;
  color: string;
  isDashed?: boolean;
  scale: '5-scale' | '100-scale';
  threshold?: number;
  points: PeriodPoint[];
  totalDelta: number | null;
  firstPeriodShort: string | null;
  lastPeriodShort: string | null;
}

function computeSeriesDeltas(
  rawPoints: Array<{
    key: string;
    fullLabel: string;
    shortLabel: string;
    value: number | null;
    rawValue: number | null;
    normalizedValue: number | null;
    evaluatedCount: number;
  }>
): {
  points: PeriodPoint[];
  totalDelta: number | null;
  firstPeriodShort: string | null;
  lastPeriodShort: string | null;
} {
  let prevValue: number | null = null;
  let prevShort: string | null = null;
  let firstValue: number | null = null;
  let firstShort: string | null = null;
  let lastValue: number | null = null;
  let lastShort: string | null = null;

  const points: PeriodPoint[] = rawPoints.map((pt) => {
    let deltaFromPrev: number | null = null;
    const prevPeriodLabel = prevShort;
    if (isValidNumericScore(pt.value)) {
      if (isValidNumericScore(prevValue)) {
        deltaFromPrev = round2(pt.value - prevValue);
      }
      if (!isValidNumericScore(firstValue)) {
        firstValue = pt.value;
        firstShort = pt.shortLabel;
      }
      lastValue = pt.value;
      lastShort = pt.shortLabel;
      prevValue = pt.value;
      prevShort = pt.shortLabel;
    }

    return {
      ...pt,
      deltaFromPrev,
      prevPeriodLabel,
    };
  });

  const totalDelta =
    isValidNumericScore(firstValue) &&
    isValidNumericScore(lastValue) &&
    firstShort !== lastShort
      ? round2(lastValue - firstValue)
      : null;

  return {
    points,
    totalDelta,
    firstPeriodShort: firstShort,
    lastPeriodShort: lastShort,
  };
}

function formatDeltaText(delta: number | null, suffix = ''): string {
  if (!isValidNumericScore(delta)) return '—';
  if (delta === 0) return `• 0,00${suffix}`;
  const arrow = delta > 0 ? '▲ +' : '▼ ';
  return `${arrow}${formatNumber(delta, 2)}${suffix}`;
}

export const TrendComparisonView: React.FC = () => {
  const {
    allSatkers,
    uniqueSatkers,
    selectedYear,
    setSelectedYear,
    availableYears,
    appConfig,
  } = useGRC();

  const [trenYearSelection, setTrenYearSelection] = useState<string>(ALL_PERIODS_OPTION);
  const [isYearMenuOpen, setIsYearMenuOpen] = useState(false);
  const prevSelectedYearRef = useRef<string>(selectedYear);
  const yearDropdownRef = useRef<HTMLDivElement>(null);

  // Default to Semua periode on mount; sync only when global header Tahun is actively changed
  useEffect(() => {
    if (selectedYear && selectedYear !== prevSelectedYearRef.current) {
      prevSelectedYearRef.current = selectedYear;
      setTrenYearSelection(selectedYear);
    }
  }, [selectedYear]);

  useEffect(() => {
    if (!isYearMenuOpen) return;
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (yearDropdownRef.current && !yearDropdownRef.current.contains(event.target as Node)) {
        setIsYearMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsYearMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isYearMenuOpen]);

  const isAllPeriods = trenYearSelection === ALL_PERIODS_OPTION;

  const [scopeType, setScopeType] = useState<ScopeType>('all');
  const [selectedUnitClass, setSelectedUnitClass] = useState<SatkerCategory>('Balai Besar');
  const [selectedSatkerNo, setSelectedSatkerNo] = useState<number>(() => uniqueSatkers[0]?.no ?? 1);
  const [satkerSearch, setSatkerSearch] = useState('');

  const [metricMode, setMetricMode] = useState<MetricMode>('composite');
  const [scaleMode, setScaleMode] = useState<IndicatorScaleMode>('normalized');
  const [selectedIndicators, setSelectedIndicators] = useState<IndicatorKey[]>(
    DEFAULT_TREND_INDICATORS
  );
  const [hiddenSeriesIds, setHiddenSeriesIds] = useState<Set<string>>(new Set());
  const [hoveredPeriodIdx, setHoveredPeriodIdx] = useState<number | null>(null);
  const [pinnedPeriodIdx, setPinnedPeriodIdx] = useState<number | null>(null);

  const periodBuckets: TrendPeriodBucket[] = useMemo(() => {
    if (isAllPeriods) {
      return groupSatkersAllPeriodsChronological(
        allSatkers,
        appConfig.evaluationYear,
        appConfig.evaluationPeriod
      ).map((b) => ({
        key: b.key,
        year: b.year,
        period: b.period,
        fullLabel: b.label,
        axisLabel: b.shortLabel,
        shortLabel: b.shortLabel,
        rows: b.rows,
      }));
    }

    return groupSatkersByQuarter(
      allSatkers,
      trenYearSelection,
      appConfig.evaluationYear,
      appConfig.evaluationPeriod
    ).map((b) => ({
      key: `${trenYearSelection}__${b.quarter}`,
      year: trenYearSelection,
      period: b.quarter,
      fullLabel: `${b.quarter} ${trenYearSelection}`,
      axisLabel: b.quarter,
      shortLabel: b.shortLabel,
      rows: b.rows,
    }));
  }, [
    isAllPeriods,
    allSatkers,
    trenYearSelection,
    appConfig.evaluationYear,
    appConfig.evaluationPeriod,
  ]);

  const allScopedRows = useMemo(
    () => periodBuckets.flatMap((b) => b.rows),
    [periodBuckets]
  );

  const populatedBuckets = useMemo(
    () => periodBuckets.filter((b) => b.rows.length > 0),
    [periodBuckets]
  );

  const spanningYearsText = useMemo(() => {
    const yrs = Array.from(
      new Set(populatedBuckets.map((b) => b.year).filter((y) => y && y !== '-'))
    ).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    if (yrs.length === 0) return '-';
    if (yrs.length === 1) return yrs[0];
    return `${yrs[0]}–${yrs[yrs.length - 1]}`;
  }, [populatedBuckets]);

  // Reset hover/pin index when timeline structure changes
  useEffect(() => {
    setHoveredPeriodIdx(null);
    setPinnedPeriodIdx(null);
  }, [trenYearSelection, periodBuckets.length]);

  // Master list of satkers available in this scope (fallback to uniqueSatkers)
  const satkerOptions = useMemo(() => {
    const map = new Map<number, SatkerData>();
    for (const s of uniqueSatkers) map.set(s.no, s);
    for (const s of allScopedRows) map.set(s.no, s);
    return Array.from(map.values()).sort((a, b) => a.no - b.no);
  }, [uniqueSatkers, allScopedRows]);

  const filteredSatkerOptions = useMemo(() => {
    const q = satkerSearch.trim().toLowerCase();
    if (!q) return satkerOptions;
    return satkerOptions.filter(
      (s) =>
        s.satker.toLowerCase().includes(q) ||
        s.unitKerja.toLowerCase().includes(q) ||
        String(s.no).includes(q)
    );
  }, [satkerOptions, satkerSearch]);

  useEffect(() => {
    if (
      satkerOptions.length > 0 &&
      !satkerOptions.some((s) => s.no === selectedSatkerNo)
    ) {
      setSelectedSatkerNo(satkerOptions[0].no);
    }
  }, [satkerOptions, selectedSatkerNo]);

  // Active indicators present in at least one period of the current timeline
  const activePeriodIndicators = useMemo(() => {
    const detected = getActivePeriodIndicatorMetas(allScopedRows);
    return detected.length > 0 ? detected : INDICATOR_METAS;
  }, [allScopedRows]);

  const activeIndicatorKeysSig = useMemo(
    () => activePeriodIndicators.map((m) => m.key).join(','),
    [activePeriodIndicators]
  );

  useEffect(() => {
    const allowed = new Set<IndicatorKey>(activePeriodIndicators.map((m) => m.key));
    setSelectedIndicators((prev) => {
      const kept = prev.filter((k) => allowed.has(k));
      if (kept.length > 0) return kept;
      const defaults = DEFAULT_TREND_INDICATORS.filter((k) => allowed.has(k));
      return defaults.length > 0
        ? defaults
        : activePeriodIndicators.slice(0, 4).map((m) => m.key);
    });
  }, [activeIndicatorKeysSig, activePeriodIndicators]);

  // Unit class counts for dropdown labels
  const unitClassCounts = useMemo(() => {
    const uniqueByNo = new Map<number, SatkerCategory>();
    for (const s of satkerOptions) {
      const cat = s.category === 'Direktorat' ? 'Pusat' : s.category;
      uniqueByNo.set(s.no, cat);
    }
    const counts: Record<string, number> = {};
    for (const opt of UNIT_CLASS_OPTIONS) counts[opt] = 0;
    for (const cat of uniqueByNo.values()) {
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return counts;
  }, [satkerOptions]);

  const selectedSatkerObj = useMemo(
    () => satkerOptions.find((s) => s.no === selectedSatkerNo) ?? satkerOptions[0] ?? null,
    [satkerOptions, selectedSatkerNo]
  );

  const filterRowsForScope = (rows: SatkerData[]): SatkerData[] => {
    if (scopeType === 'all') return rows;
    if (scopeType === 'class') {
      return rows.filter((s) => {
        const cat = s.category === 'Direktorat' ? 'Pusat' : s.category;
        return cat === selectedUnitClass;
      });
    }
    return rows.filter((s) => s.no === selectedSatkerNo);
  };

  const selectedIndicatorMetas = useMemo(() => {
    const set = new Set<IndicatorKey>(selectedIndicators);
    return activePeriodIndicators.filter((m) => set.has(m.key));
  }, [activePeriodIndicators, selectedIndicators]);

  const hasMixedScalesInRaw = useMemo(() => {
    if (metricMode !== 'indicators' || scaleMode !== 'raw') return false;
    const scales = new Set(selectedIndicatorMetas.map((m) => m.scale));
    return scales.size > 1;
  }, [metricMode, scaleMode, selectedIndicatorMetas]);

  const allSelectedAreFiveScale = useMemo(() => {
    if (metricMode !== 'indicators' || scaleMode !== 'raw' || selectedIndicatorMetas.length === 0) {
      return false;
    }
    return selectedIndicatorMetas.every((m) => m.scale === '5-scale');
  }, [metricMode, scaleMode, selectedIndicatorMetas]);

  // Build chart & table series
  const seriesList: TrendSeries[] = useMemo(() => {
    if (metricMode === 'composite') {
      const primaryLabel =
        scopeType === 'all'
          ? 'Rata-Rata Seluruh Satker'
          : scopeType === 'class'
          ? `Rata-Rata ${selectedUnitClass}`
          : selectedSatkerObj?.satker || 'Satker Terpilih';

      const primaryRawPoints = periodBuckets.map((bucket) => {
        const scopedRows = filterRowsForScope(bucket.rows);
        const { value, evaluatedCount } = computeQuarterCompositeAverage(scopedRows);
        return {
          key: bucket.key,
          fullLabel: bucket.fullLabel,
          shortLabel: bucket.shortLabel,
          value,
          rawValue: value,
          normalizedValue: value,
          evaluatedCount,
        };
      });

      const primaryCalc = computeSeriesDeltas(primaryRawPoints);
      const result: TrendSeries[] = [
        {
          id: 'composite-primary',
          label: primaryLabel,
          subLabel: 'Skor Komposit GRC (0–100)',
          color: SERIES_PALETTE[0],
          scale: '100-scale',
          points: primaryCalc.points,
          totalDelta: primaryCalc.totalDelta,
          firstPeriodShort: primaryCalc.firstPeriodShort,
          lastPeriodShort: primaryCalc.lastPeriodShort,
        },
      ];

      if (scopeType !== 'all') {
        const benchmarkRawPoints = periodBuckets.map((bucket) => {
          const { value, evaluatedCount } = computeQuarterCompositeAverage(bucket.rows);
          return {
            key: bucket.key,
            fullLabel: bucket.fullLabel,
            shortLabel: bucket.shortLabel,
            value,
            rawValue: value,
            normalizedValue: value,
            evaluatedCount,
          };
        });
        const benchCalc = computeSeriesDeltas(benchmarkRawPoints);
        result.push({
          id: 'composite-national-benchmark',
          label: 'Rata-Rata Seluruh Satker (Pembanding)',
          subLabel: 'Tolok Ukur Nasional (0–100)',
          color: '#64748b',
          isDashed: true,
          scale: '100-scale',
          points: benchCalc.points,
          totalDelta: benchCalc.totalDelta,
          firstPeriodShort: benchCalc.firstPeriodShort,
          lastPeriodShort: benchCalc.lastPeriodShort,
        });
      }

      return result;
    }

    // Multi-KPI mode
    return selectedIndicatorMetas.map((meta, idx) => {
      const rawPoints = periodBuckets.map((bucket) => {
        const scopedRows = filterRowsForScope(bucket.rows);
        const { rawValue, normalizedValue, evaluatedCount } = computeQuarterIndicatorAverage(
          scopedRows,
          meta
        );
        const plottedValue = scaleMode === 'normalized' ? normalizedValue : rawValue;
        return {
          key: bucket.key,
          fullLabel: bucket.fullLabel,
          shortLabel: bucket.shortLabel,
          value: plottedValue,
          rawValue,
          normalizedValue,
          evaluatedCount,
        };
      });

      const calc = computeSeriesDeltas(rawPoints);
      return {
        id: `kpi-${meta.key}`,
        label: meta.label,
        subLabel: `${meta.fullName} · ${meta.unit}`,
        color: SERIES_PALETTE[idx % SERIES_PALETTE.length],
        scale: meta.scale,
        threshold:
          scaleMode === 'normalized' && meta.scale === '5-scale'
            ? round2(meta.threshold * 20)
            : meta.threshold,
        points: calc.points,
        totalDelta: calc.totalDelta,
        firstPeriodShort: calc.firstPeriodShort,
        lastPeriodShort: calc.lastPeriodShort,
      };
    });
  }, [
    metricMode,
    scopeType,
    selectedUnitClass,
    selectedSatkerNo,
    selectedSatkerObj,
    periodBuckets,
    selectedIndicatorMetas,
    scaleMode,
  ]);

  // Reset hidden series if active series IDs change significantly
  useEffect(() => {
    const validIds = new Set(seriesList.map((s) => s.id));
    setHiddenSeriesIds((prev) => {
      const next = new Set(Array.from(prev).filter((id) => validIds.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [seriesList]);

  const visibleSeries = useMemo(
    () => seriesList.filter((s) => !hiddenSeriesIds.has(s.id)),
    [seriesList, hiddenSeriesIds]
  );

  // Default active inspected period: hovered -> pinned -> latest populated period -> 0
  const latestPopulatedIdx = useMemo(() => {
    for (let i = periodBuckets.length - 1; i >= 0; i--) {
      if (periodBuckets[i].rows.length > 0) return i;
    }
    return 0;
  }, [periodBuckets]);

  const activePeriodIdx = Math.min(
    Math.max(0, periodBuckets.length - 1),
    hoveredPeriodIdx ?? pinnedPeriodIdx ?? latestPopulatedIdx
  );

  const topPerformersByPeriod = useMemo(() => {
    let prevRankByNo: Map<number, number> | null = null;
    let prevScoreByNo: Map<number, number> | null = null;
    let prevShortLabel: string | null = null;

    const groups: Array<{
      key: string;
      bucketIdx: number;
      fullLabel: string;
      shortLabel: string;
      scoredCount: number;
      prevPeriodLabel: string | null;
      items: Array<{
        rank: number;
        satker: SatkerData;
        score: number;
        category: string;
        scoreDelta: number | null;
        rankDelta: number | null;
        isNewToData: boolean;
      }>;
    }> = [];

    periodBuckets.forEach((bucket, bucketIdx) => {
      const scopedRows =
        scopeType === 'class'
          ? bucket.rows.filter((s) => {
              const cat = s.category === 'Direktorat' ? 'Pusat' : s.category;
              return cat === selectedUnitClass;
            })
          : bucket.rows;

      const ranked = scopedRows
        .filter((s) => isValidNumericScore(s.average))
        .sort(
          (a, b) =>
            (b.average as number) - (a.average as number) || a.no - b.no
        );

      if (ranked.length === 0) return;

      const currRankByNo = new Map<number, number>();
      const currScoreByNo = new Map<number, number>();
      ranked.forEach((s, idx) => {
        currRankByNo.set(s.no, idx + 1);
        currScoreByNo.set(s.no, s.average as number);
      });

      const top5 = ranked.slice(0, 5).map((s, idx) => {
        const rank = idx + 1;
        const score = s.average as number;
        const prevRank = prevRankByNo?.get(s.no);
        const prevScore = prevScoreByNo?.get(s.no);
        const hasPrev = prevRank !== undefined && prevScore !== undefined;
        return {
          rank,
          satker: s,
          score,
          category: s.category === 'Direktorat' ? 'Pusat' : s.category,
          scoreDelta: hasPrev ? round2(score - prevScore) : null,
          rankDelta: hasPrev ? prevRank - rank : null,
          isNewToData: prevRankByNo !== null && !hasPrev,
        };
      });

      groups.push({
        key: bucket.key,
        bucketIdx,
        fullLabel: bucket.fullLabel,
        shortLabel: bucket.shortLabel,
        scoredCount: ranked.length,
        prevPeriodLabel: prevShortLabel,
        items: top5,
      });

      prevRankByNo = currRankByNo;
      prevScoreByNo = currScoreByNo;
      prevShortLabel = bucket.shortLabel;
    });

    return groups;
  }, [periodBuckets, scopeType, selectedUnitClass]);

  const toggleSeriesVisibility = (id: string) => {
    setHiddenSeriesIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (seriesList.length - next.size > 1) {
        next.add(id);
      }
      return next;
    });
  };

  const toggleIndicator = (key: IndicatorKey) => {
    setSelectedIndicators((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSelectAllIndicators = () => {
    setSelectedIndicators(activePeriodIndicators.map((m) => m.key));
  };

  const handleResetIndicators = () => {
    const allowed = new Set<IndicatorKey>(activePeriodIndicators.map((m) => m.key));
    const defaults = DEFAULT_TREND_INDICATORS.filter((k) => allowed.has(k));
    setSelectedIndicators(
      defaults.length > 0 ? defaults : activePeriodIndicators.slice(0, 4).map((m) => m.key)
    );
  };

  const handleYearDropdownChange = (val: string) => {
    setTrenYearSelection(val);
    if (val !== ALL_PERIODS_OPTION) {
      prevSelectedYearRef.current = val;
      setSelectedYear(val);
    }
  };

  // Y-axis scaling
  const yMax = allSelectedAreFiveScale ? 5 : 100;
  const yTicks = allSelectedAreFiveScale ? [0, 1, 2, 3, 4, 5] : [0, 20, 40, 60, 80, 100];
  const valueSuffix = metricMode === 'indicators' && scaleMode === 'normalized' ? '%' : '';

  // Single-KPI threshold line (drawn when exactly 1 visible KPI series is plotted)
  const singleThresholdGuide = useMemo(() => {
    if (metricMode !== 'indicators' || visibleSeries.length !== 1) return null;
    const target = visibleSeries[0];
    if (!isValidNumericScore(target.threshold)) return null;
    return {
      label: `Ambang Batas ${target.label}`,
      value: target.threshold,
      color: target.color,
    };
  }, [metricMode, visibleSeries]);

  // Dynamic SVG layout geometry so multi-year timelines stay readable
  const colCount = Math.max(1, periodBuckets.length);
  const svgWidth = Math.max(920, colCount * 124);
  const svgHeight = 330;
  const padLeft = 56;
  const padRight = 38;
  const padTop = 26;
  const padBottom = 46;
  const plotWidth = svgWidth - padLeft - padRight;
  const plotHeight = svgHeight - padTop - padBottom;

  const getX = (idx: number): number => {
    return padLeft + ((idx + 0.5) / colCount) * plotWidth;
  };

  const getY = (val: number): number => {
    const clamped = Math.max(0, Math.min(yMax, val));
    return padTop + plotHeight - (clamped / yMax) * plotHeight;
  };

  const scopeSummaryLabel =
    scopeType === 'all'
      ? 'Rata-Rata Seluruh Satker'
      : scopeType === 'class'
      ? `Kelas Unit: ${selectedUnitClass}`
      : `Satker: ${selectedSatkerObj?.satker || '-'}`;

  const yearOptions =
    availableYears.length > 0
      ? availableYears
      : [selectedYear || appConfig.evaluationYear || String(new Date().getFullYear())];

  return (
    <div className="space-y-6">
      {/* Page Title & Context Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-3 border-b border-slate-200/90 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            {isAllPeriods ? 'Analisis Tren Lintas Periode' : 'Analisis Tren Triwulanan'}
          </h1>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isAllPeriods ? (
              <>
                <span>Seluruh Periode Lintas Tahun</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {spanningYearsText}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {populatedBuckets.length} periode terisi
                </span>
                <span aria-hidden="true">·</span>
                <span>{scopeSummaryLabel}</span>
              </>
            ) : (
              <>
                <span>Perbandingan Triwulan I – Triwulan IV</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Tahun {trenYearSelection}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {populatedBuckets.length}/4 triwulan terisi
                </span>
                <span aria-hidden="true">·</span>
                <span>{scopeSummaryLabel}</span>
              </>
            )}
          </div>
        </div>

        {/* Tren Year / All-Periods Switcher */}
        <div ref={yearDropdownRef} className="relative flex items-center gap-2 shrink-0">
          <label
            htmlFor="tren-year-select"
            className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap"
          >
            Tahun Evaluasi:
          </label>
          <div className="relative">
            <button
              id="tren-year-select"
              type="button"
              aria-haspopup="listbox"
              aria-expanded={isYearMenuOpen}
              onClick={() => setIsYearMenuOpen((prev) => !prev)}
              className="inline-flex items-center justify-between gap-2.5 min-w-[156px] px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-[#007376]/60 dark:hover:border-[#06B3BC]/60 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#007376]/30 dark:focus-visible:ring-[#06B3BC]/40 cursor-pointer tabular-nums whitespace-nowrap transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                {isAllPeriods && (
                  <span
                    className="w-2 h-2 rounded-full bg-[#16AF97] shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span>{isAllPeriods ? 'Semua periode' : trenYearSelection}</span>
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-150 ${
                  isYearMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isYearMenuOpen && (
              <div
                role="listbox"
                aria-label="Pilih Tahun Evaluasi"
                className="absolute right-0 top-full mt-1.5 w-48 py-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg z-40"
              >
                <button
                  type="button"
                  role="option"
                  aria-selected={isAllPeriods}
                  onClick={() => {
                    handleYearDropdownChange(ALL_PERIODS_OPTION);
                    setIsYearMenuOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                    isAllPeriods
                      ? 'bg-[#007376]/10 dark:bg-[#06B3BC]/15 text-[#007376] dark:text-[#06B3BC] font-semibold'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 font-medium'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="w-2 h-2 rounded-full bg-[#16AF97] shrink-0"
                      aria-hidden="true"
                    />
                    <span>Semua periode</span>
                  </span>
                  {isAllPeriods && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>

                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                {yearOptions.map((yr) => {
                  const selected = !isAllPeriods && trenYearSelection === yr;
                  return (
                    <button
                      key={yr}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        handleYearDropdownChange(yr);
                        setIsYearMenuOpen(false);
                      }}
                      className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
                        selected
                          ? 'bg-[#007376]/10 dark:bg-[#06B3BC]/15 text-[#007376] dark:text-[#06B3BC] font-semibold'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 font-medium'
                      }`}
                    >
                      <span>{yr}</span>
                      {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Control Bar Card */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          {/* Left: Organizational Scope Controls */}
          <div className="flex flex-col md:flex-row md:items-center gap-3 flex-wrap">
            <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200/70 dark:border-slate-700/70 w-fit">
              <button
                type="button"
                onClick={() => setScopeType('all')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  scopeType === 'all'
                    ? 'bg-white dark:bg-slate-900 text-[#007376] dark:text-[#06B3BC] shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Seluruh Satker
              </button>
              <button
                type="button"
                onClick={() => setScopeType('class')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  scopeType === 'class'
                    ? 'bg-white dark:bg-slate-900 text-[#007376] dark:text-[#06B3BC] shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Kelas Unit
              </button>
              <button
                type="button"
                onClick={() => setScopeType('satker')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  scopeType === 'satker'
                    ? 'bg-white dark:bg-slate-900 text-[#007376] dark:text-[#06B3BC] shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Satker Tertentu
              </button>
            </div>

            {/* Conditional Unit Class Dropdown */}
            {scopeType === 'class' && (
              <select
                aria-label="Pilih Kelas Unit"
                value={selectedUnitClass}
                onChange={(e) => setSelectedUnitClass(e.target.value as SatkerCategory)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#007376]/30 dark:focus:ring-[#06B3BC]/40 cursor-pointer"
              >
                {UNIT_CLASS_OPTIONS.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls} ({unitClassCounts[cls] ?? 0} satker)
                  </option>
                ))}
              </select>
            )}

            {/* Conditional Specific Satker Search & Dropdown */}
            {scopeType === 'satker' && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <div className="relative w-full sm:w-44">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={satkerSearch}
                    onChange={(e) => setSatkerSearch(e.target.value)}
                    placeholder="Filter nama satker..."
                    aria-label="Filter daftar satuan kerja"
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-[#007376] dark:focus:ring-[#06B3BC]"
                  />
                </div>
                <select
                  aria-label="Pilih Satuan Kerja"
                  value={selectedSatkerNo}
                  onChange={(e) => setSelectedSatkerNo(Number(e.target.value))}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#007376]/30 dark:focus:ring-[#06B3BC]/40 cursor-pointer max-w-xs truncate"
                >
                  {filteredSatkerOptions.length === 0 ? (
                    <option value={selectedSatkerNo}>Tidak ada satker cocok</option>
                  ) : (
                    filteredSatkerOptions.map((s) => (
                      <option key={s.no} value={s.no}>
                        {s.no}. {s.satker} ({s.category === 'Direktorat' ? 'Pusat' : s.category})
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}
          </div>

          {/* Right: Metric Mode & Scale Toggle */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200/70 dark:border-slate-700/70">
              <button
                type="button"
                onClick={() => setMetricMode('composite')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  metricMode === 'composite'
                    ? 'bg-white dark:bg-slate-900 text-[#007376] dark:text-[#06B3BC] shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Rata-Rata Komposit
              </button>
              <button
                type="button"
                onClick={() => setMetricMode('indicators')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  metricMode === 'indicators'
                    ? 'bg-white dark:bg-slate-900 text-[#007376] dark:text-[#06B3BC] shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Per Indikator (KPI)
              </button>
            </div>

            {metricMode === 'indicators' && (
              <div
                className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200/70 dark:border-slate-700/70"
                title="Pilih skala sumbu Y untuk perbandingan multi-KPI"
              >
                <button
                  type="button"
                  onClick={() => setScaleMode('normalized')}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    scaleMode === 'normalized'
                      ? 'bg-white dark:bg-slate-900 text-[#007376] dark:text-[#06B3BC] shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  Skala 0–100%
                </button>
                <button
                  type="button"
                  onClick={() => setScaleMode('raw')}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    scaleMode === 'raw'
                      ? 'bg-white dark:bg-slate-900 text-[#007376] dark:text-[#06B3BC] shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  Nilai Asli
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Multi-KPI Checkboxes Row (when metricMode === 'indicators') */}
        {metricMode === 'indicators' && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
              {activePeriodIndicators.map((meta) => {
                const checkboxId = `tren-kpi-${meta.key}`;
                const checked = selectedIndicators.includes(meta.key);
                const selectedIdx = selectedIndicatorMetas.findIndex((m) => m.key === meta.key);
                const seriesColor =
                  selectedIdx >= 0 ? SERIES_PALETTE[selectedIdx % SERIES_PALETTE.length] : null;
                return (
                  <label
                    key={meta.key}
                    htmlFor={checkboxId}
                    className="inline-flex items-center gap-2 cursor-pointer select-none whitespace-nowrap"
                  >
                    <input
                      type="checkbox"
                      id={checkboxId}
                      className="ui-checkbox"
                      checked={checked}
                      onChange={() => toggleIndicator(meta.key)}
                    />
                    {seriesColor && (
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: seriesColor }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                      {meta.label}
                    </span>
                  </label>
                );
              })}

              <button
                type="button"
                onClick={handleSelectAllIndicators}
                disabled={selectedIndicators.length === activePeriodIndicators.length}
                className="px-2.5 py-1 text-[11px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[#007376] dark:text-[#06B3BC] hover:bg-[#007376]/10 dark:hover:bg-[#06B3BC]/15 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
              >
                Pilih Semua
              </button>
              <button
                type="button"
                onClick={handleResetIndicators}
                className="px-2.5 py-1 text-[11px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                Reset
              </button>
            </div>

            {hasMixedScalesInRaw && (
              <div className="flex items-center gap-2 text-[11px] text-[#9c5008] dark:text-[#E4872D]">
                <Info className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Anda memilih indikator campuran skala 0–5 dan 0–100 dalam mode Nilai Asli. Gunakan{' '}
                  <button
                    type="button"
                    onClick={() => setScaleMode('normalized')}
                    className="underline font-semibold cursor-pointer"
                  >
                    Skala 0–100%
                  </button>{' '}
                  agar kurva sebanding secara visual.
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Empty State */}
      {populatedBuckets.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
          <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
            <TrendingUp className="w-5 h-5" />
          </div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {isAllPeriods
              ? 'Belum Ada Data Evaluasi yang Tersedia'
              : `Belum Ada Data Triwulanan untuk Tahun ${trenYearSelection}`}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            {isAllPeriods
              ? 'Belum ditemukan catatan evaluasi di seluruh tahun. Sinkronkan data dari Google Sheets atau impor CSV terlebih dahulu.'
              : `Tidak ditemukan catatan evaluasi Triwulan I – IV pada Tahun ${trenYearSelection}. Pilih tahun evaluasi lain atau sinkronkan data dari Google Sheets / CSV.`}
          </p>
        </div>
      ) : metricMode === 'indicators' && selectedIndicatorMetas.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Belum Ada Indikator Dipilih
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Centang minimal satu indikator di atas untuk menampilkan grafik tren dan tabel delta periode.
          </p>
          <button
            type="button"
            onClick={handleResetIndicators}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#007376] hover:bg-[#005d60] text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Tampilkan Indikator Default</span>
          </button>
        </div>
      ) : (
        <>
          {/* Primary Visual Anchor: Interactive SVG Line Chart */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {metricMode === 'composite'
                    ? `Tren Skor Komposit GRC — ${scopeSummaryLabel}`
                    : `Tren Capaian Indikator (${scaleMode === 'normalized' ? 'Skala 0–100%' : 'Nilai Asli'}) — ${scopeSummaryLabel}`}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Arahkan kursor atau klik kolom periode untuk meninjau rincian skor dan selisih antar periode.
                </p>
              </div>

              {/* Interactive Series Legend */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                {seriesList.map((s) => {
                  const isHidden = hiddenSeriesIds.has(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleSeriesVisibility(s.id)}
                      title={isHidden ? `Tampilkan ${s.label}` : `Sembunyikan ${s.label}`}
                      className={`inline-flex items-center gap-2 transition-opacity cursor-pointer whitespace-nowrap ${
                        isHidden ? 'opacity-40 line-through' : 'opacity-100'
                      }`}
                    >
                      <span
                        className="w-4 h-0.5 inline-block rounded-full"
                        style={{
                          backgroundColor: s.isDashed ? 'transparent' : s.color,
                          borderTop: s.isDashed ? `2px dashed ${s.color}` : undefined,
                        }}
                      />
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {s.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {populatedBuckets.length === 1 && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-600 dark:text-slate-300">
                <Info className="w-4 h-4 text-[#007376] dark:text-[#06B3BC] shrink-0" />
                <span>
                  Saat ini baru <strong>{populatedBuckets[0].fullLabel}</strong> yang memiliki data. Garis tren penghubung dan selisih delta akan muncul otomatis saat periode lainnya tersedia.
                </span>
              </div>
            )}

            {/* SVG Line Chart Canvas */}
            <div className="w-full overflow-x-auto custom-scrollbar">
              <div
                style={{
                  minWidth: `${periodBuckets.length > 5 ? svgWidth : 600}px`,
                }}
              >
                <svg
                  viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                  className="w-full h-auto select-none overflow-visible"
                  role="img"
                  aria-label={`Grafik tren kinerja ${isAllPeriods ? 'seluruh periode' : `tahun ${trenYearSelection}`}`}
                >
                  {/* Horizontal Gridlines & Y-Axis Labels */}
                  {yTicks.map((tick) => {
                    const y = getY(tick);
                    return (
                      <g key={tick}>
                        <line
                          x1={padLeft}
                          y1={y}
                          x2={svgWidth - padRight}
                          y2={y}
                          className={
                            tick === 0
                              ? 'stroke-slate-300 dark:stroke-slate-600'
                              : 'stroke-slate-100 dark:stroke-slate-800'
                          }
                          strokeWidth={1}
                        />
                        <text
                          x={padLeft - 10}
                          y={y + 4}
                          textAnchor="end"
                          className="text-[11px] fill-slate-500 dark:fill-slate-400 font-mono tabular-nums"
                        >
                          {allSelectedAreFiveScale ? formatNumber(tick, 1) : `${tick}${valueSuffix}`}
                        </text>
                      </g>
                    );
                  })}

                  {/* Optional Single-KPI Threshold Reference Line */}
                  {singleThresholdGuide &&
                    singleThresholdGuide.value >= 0 &&
                    singleThresholdGuide.value <= yMax && (
                      <g>
                        <line
                          x1={padLeft}
                          y1={getY(singleThresholdGuide.value)}
                          x2={svgWidth - padRight}
                          y2={getY(singleThresholdGuide.value)}
                          stroke={singleThresholdGuide.color}
                          strokeWidth={1.25}
                          strokeDasharray="5 4"
                          opacity={0.55}
                        />
                        <text
                          x={svgWidth - padRight}
                          y={getY(singleThresholdGuide.value) - 6}
                          textAnchor="end"
                          fill={singleThresholdGuide.color}
                          className="text-[10px] font-semibold font-mono tabular-nums"
                        >
                          Target: {formatNumber(singleThresholdGuide.value, 2)}
                          {valueSuffix}
                        </text>
                      </g>
                    )}

                  {/* Active Period Vertical Crosshair Column */}
                  {periodBuckets.length > 0 && (
                    <g>
                      <rect
                        x={getX(activePeriodIdx) - plotWidth / (colCount * 2)}
                        y={padTop}
                        width={plotWidth / colCount}
                        height={plotHeight}
                        className="fill-[#007376]/5 dark:fill-[#06B3BC]/7"
                        rx={4}
                      />
                      <line
                        x1={getX(activePeriodIdx)}
                        y1={padTop}
                        x2={getX(activePeriodIdx)}
                        y2={padTop + plotHeight}
                        className="stroke-[#007376]/40 dark:stroke-[#06B3BC]/45"
                        strokeWidth={1.25}
                        strokeDasharray="3 3"
                      />
                    </g>
                  )}

                  {/* X-Axis Period Labels */}
                  {periodBuckets.map((bucket, idx) => {
                    const x = getX(idx);
                    const isActive = activePeriodIdx === idx;
                    const hasData = bucket.rows.length > 0;
                    return (
                      <g key={bucket.key}>
                        <line
                          x1={x}
                          y1={padTop}
                          x2={x}
                          y2={padTop + plotHeight}
                          className="stroke-slate-100 dark:stroke-slate-800/80"
                          strokeWidth={1}
                        />
                        <text
                          x={x}
                          y={svgHeight - 20}
                          textAnchor="middle"
                          className={`text-xs transition-colors ${
                            isActive
                              ? 'fill-[#007376] dark:fill-[#06B3BC] font-bold'
                              : hasData
                              ? 'fill-slate-700 dark:fill-slate-200 font-semibold'
                              : 'fill-slate-400 dark:fill-slate-500 font-medium'
                          }`}
                        >
                          {bucket.axisLabel}
                        </text>
                        <text
                          x={x}
                          y={svgHeight - 6}
                          textAnchor="middle"
                          className="text-[10px] fill-slate-400 dark:fill-slate-500 font-mono tabular-nums"
                        >
                          {hasData ? `${bucket.rows.length} satker` : 'Kosong'}
                        </text>
                      </g>
                    );
                  })}

                  {/* Series Lines (solid for consecutive periods, dashed across missing gaps) */}
                  {visibleSeries.map((series) => {
                    const populated = series.points
                      .map((pt, idx) => ({ pt, idx }))
                      .filter((item) => isValidNumericScore(item.pt.value));

                    return (
                      <g key={series.id}>
                        {populated.map((curr, pos) => {
                          if (pos === 0) return null;
                          const prev = populated[pos - 1];
                          const isGap = curr.idx - prev.idx > 1;
                          return (
                            <line
                              key={`${series.id}-seg-${prev.idx}-${curr.idx}`}
                              x1={getX(prev.idx)}
                              y1={getY(prev.pt.value!)}
                              x2={getX(curr.idx)}
                              y2={getY(curr.pt.value!)}
                              stroke={series.color}
                              strokeWidth={series.isDashed ? 2 : 2.5}
                              strokeDasharray={
                                series.isDashed || isGap ? '5 4' : undefined
                              }
                              strokeLinecap="round"
                              opacity={series.isDashed ? 0.8 : 0.95}
                            />
                          );
                        })}

                        {/* Data Point Dots & Optional Direct Value Label */}
                        {series.points.map((pt, idx) => {
                          if (!isValidNumericScore(pt.value)) return null;
                          const cx = getX(idx);
                          const cy = getY(pt.value);
                          const isActive = activePeriodIdx === idx;
                          const showInlineLabel =
                            visibleSeries.length <= 2 || isActive;

                          return (
                            <g key={`${series.id}-pt-${pt.key}`}>
                              {isActive && (
                                <circle
                                  cx={cx}
                                  cy={cy}
                                  r={9}
                                  fill={series.color}
                                  opacity={0.16}
                                />
                              )}
                              <circle
                                cx={cx}
                                cy={cy}
                                r={isActive ? 5.5 : 4.2}
                                fill={series.color}
                                className="stroke-white dark:stroke-slate-900 transition-all duration-150"
                                strokeWidth={2}
                              />
                              {showInlineLabel && visibleSeries.length <= 2 && (
                                <text
                                  x={cx}
                                  y={cy - 10}
                                  textAnchor="middle"
                                  fill={series.color}
                                  className="text-[11px] font-bold font-mono tabular-nums"
                                >
                                  {formatNumber(pt.value, 2)}
                                  {valueSuffix}
                                </text>
                              )}
                            </g>
                          );
                        })}
                      </g>
                    );
                  })}

                  {/* Interactive Hover / Click Column Hitboxes */}
                  {periodBuckets.map((bucket, idx) => {
                    const colW = plotWidth / colCount;
                    const colX = padLeft + idx * colW;
                    return (
                      <rect
                        key={`hit-${bucket.key}`}
                        x={colX}
                        y={padTop}
                        width={colW}
                        height={plotHeight + padBottom - 8}
                        fill="transparent"
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredPeriodIdx(idx)}
                        onMouseLeave={() => setHoveredPeriodIdx(null)}
                        onClick={() =>
                          setPinnedPeriodIdx((prev) => (prev === idx ? null : idx))
                        }
                      />
                    );
                  })}
                </svg>
              </div>
            </div>

            {/* Period Inspection Strip (Non-overlapping detail panel for active period) */}
            {periodBuckets[activePeriodIdx] && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Inspeksi Periode: {periodBuckets[activePeriodIdx].fullLabel}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {periodBuckets[activePeriodIdx].rows.length > 0
                      ? `${filterRowsForScope(periodBuckets[activePeriodIdx].rows).length} satker dalam cakupan`
                      : 'Belum ada data pada periode ini'}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {visibleSeries.map((s) => {
                    const pt = s.points[activePeriodIdx];
                    const showNativeRaw =
                      metricMode === 'indicators' &&
                      scaleMode === 'normalized' &&
                      s.scale === '5-scale' &&
                      isValidNumericScore(pt?.rawValue);
                    return (
                      <div
                        key={`inspect-${s.id}`}
                        className="px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                            <span
                              className="w-2.5 h-2.5 rounded-xs shrink-0"
                              style={{ backgroundColor: s.color }}
                            />
                            <span className="truncate">{s.label}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                            {pt?.prevPeriodLabel
                              ? `vs ${pt.prevPeriodLabel}: ${formatDeltaText(pt.deltaFromPrev, valueSuffix)}`
                              : showNativeRaw
                              ? `Skala asli: ${formatNumber(pt.rawValue, 2)} / 5,00`
                              : 'Titik awal periode'}
                          </div>
                        </div>
                        <div className="text-right shrink-0 font-mono tabular-nums">
                          <div
                            className="text-sm font-bold"
                            style={{ color: isValidNumericScore(pt?.value) ? s.color : undefined }}
                          >
                            {isValidNumericScore(pt?.value)
                              ? `${formatNumber(pt.value, 2)}${valueSuffix}`
                              : '—'}
                          </div>
                          {showNativeRaw && (
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              ({formatNumber(pt.rawValue, 2)})
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Period Delta Comparison Table */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {isAllPeriods
                    ? 'Tabel Perbandingan Delta Lintas Periode'
                    : 'Tabel Perbandingan Delta Triwulanan'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isAllPeriods
                    ? `Nilai capaian setiap periode terisi lintas tahun (${spanningYearsText}) dan selisih terhadap periode sebelumnya.`
                    : `Nilai capaian setiap triwulan dan perubahan dibandingkan triwulan terisi sebelumnya pada Tahun ${trenYearSelection}.`}
                </p>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap">
                {metricMode === 'composite'
                  ? 'Satuan: Skor Komposit (0–100)'
                  : scaleMode === 'normalized'
                  ? 'Satuan: Ternormalisasi (0–100%)'
                  : 'Satuan: Nilai Indikator Asli'}
              </div>
            </div>

            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full min-w-[760px] text-left border-collapse border-spacing-0 text-xs [&_th]:border [&_th]:border-slate-200/80 dark:[&_th]:border-slate-700/80 [&_td]:border [&_td]:border-slate-200/80 dark:[&_td]:border-slate-700/80">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 font-semibold text-[11px]">
                    <th className="py-3 px-4 sticky left-0 z-10 bg-slate-50 dark:bg-slate-800/95 min-w-[210px]">
                      Metrik / Seri Pembanding
                    </th>
                    {periodBuckets.map((bucket, idx) => (
                      <th
                        key={`th-${bucket.key}`}
                        className={`py-3 px-4 text-right whitespace-nowrap ${
                          activePeriodIdx === idx
                            ? 'bg-[#007376]/8 dark:bg-[#06B3BC]/12 text-[#007376] dark:text-[#06B3BC]'
                            : ''
                        }`}
                      >
                        <div>{isAllPeriods ? bucket.shortLabel : bucket.axisLabel}</div>
                        <div className="text-[10px] font-normal text-slate-400 dark:text-slate-500 font-mono tabular-nums mt-0.5">
                          {bucket.rows.length > 0 ? `${bucket.rows.length} satker` : 'Belum ada data'}
                        </div>
                      </th>
                    ))}
                    <th className="py-3 px-4 text-right whitespace-nowrap min-w-[140px]">
                      <div>Perubahan Total</div>
                      <div className="text-[10px] font-normal text-slate-400 dark:text-slate-500 mt-0.5">
                        Awal → Akhir
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleSeries.map((s) => (
                    <tr
                      key={`row-${s.id}`}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 sticky left-0 z-10 bg-white dark:bg-slate-900">
                        <div className="flex items-start gap-2.5">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0 mt-1"
                            style={{
                              backgroundColor: s.isDashed ? 'transparent' : s.color,
                              border: s.isDashed ? `1.5px dashed ${s.color}` : undefined,
                            }}
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {s.label}
                            </div>
                            {s.subLabel && (
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[240px]">
                                {s.subLabel}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {s.points.map((pt, idx) => {
                        const hasVal = isValidNumericScore(pt.value);
                        const hasDelta = isValidNumericScore(pt.deltaFromPrev);
                        const showNativeRaw =
                          metricMode === 'indicators' &&
                          scaleMode === 'normalized' &&
                          s.scale === '5-scale' &&
                          isValidNumericScore(pt.rawValue);

                        const deltaColorClass = !hasDelta
                          ? 'text-slate-400 dark:text-slate-500'
                          : pt.deltaFromPrev! > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : pt.deltaFromPrev! < 0
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-slate-500 dark:text-slate-400';

                        return (
                          <td
                            key={`${s.id}-cell-${pt.key}`}
                            className={`py-2.5 px-4 text-right font-mono tabular-nums align-top ${
                              activePeriodIdx === idx
                                ? 'bg-[#007376]/4 dark:bg-[#06B3BC]/6'
                                : ''
                            }`}
                          >
                            {hasVal ? (
                              <div className="space-y-0.5">
                                <div className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                                  {formatNumber(pt.value, 2)}
                                  {valueSuffix}
                                </div>
                                {showNativeRaw && (
                                  <div className="text-[10px] text-slate-400 dark:text-slate-500">
                                    Asli: {formatNumber(pt.rawValue, 2)} / 5,00
                                  </div>
                                )}
                                {hasDelta ? (
                                  <div className={`text-[11px] font-semibold ${deltaColorClass}`}>
                                    {formatDeltaText(pt.deltaFromPrev, valueSuffix)}
                                  </div>
                                ) : (
                                  <div className="text-[10px] text-slate-400 dark:text-slate-500">
                                    Basis awal
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-600">—</span>
                            )}
                          </td>
                        );
                      })}

                      <td className="py-2.5 px-4 text-right font-mono tabular-nums align-top">
                        {isValidNumericScore(s.totalDelta) ? (
                          <div className="space-y-0.5">
                            <div
                              className={`font-bold text-xs ${
                                s.totalDelta > 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : s.totalDelta < 0
                                  ? 'text-rose-700 dark:text-rose-400'
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {formatDeltaText(s.totalDelta, valueSuffix)}
                            </div>
                            <div className="text-[10px] text-slate-400 dark:text-slate-500">
                              {s.firstPeriodShort} → {s.lastPeriodShort}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Top 5 Performers Per Period */}
          {topPerformersByPeriod.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <div className="p-1.5 rounded-lg bg-[#007376]/10 dark:bg-[#06B3BC]/15 text-[#007376] dark:text-[#06B3BC] shrink-0 mt-0.5">
                    <Trophy className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Top 5 Performer per Periode
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {scopeType === 'class'
                        ? `Peringkat 5 besar Kelas Unit ${selectedUnitClass} di setiap periode. Klik nama Satker untuk melihat trennya.`
                        : scopeType === 'satker'
                        ? `Peringkat 5 besar seluruh Satker di setiap periode (Satker terpilih disorot). Klik nama Satker untuk berpindah.`
                        : `Peringkat 5 besar seluruh Satker berdasarkan skor komposit di setiap periode. Klik nama Satker untuk melihat trennya.`}
                    </p>
                  </div>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap">
                  Urutan: Skor Komposit (0–100)
                </div>
              </div>

              <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {topPerformersByPeriod.map((group) => {
                  const isHighlightedPeriod = group.bucketIdx === activePeriodIdx;
                  return (
                    <div
                      key={`top5-${group.key}`}
                      className={`rounded-lg border overflow-hidden flex flex-col transition-colors ${
                        isHighlightedPeriod
                          ? 'border-[#007376]/45 dark:border-[#06B3BC]/45'
                          : 'border-slate-200 dark:border-slate-700/80'
                      }`}
                    >
                      <div
                        className={`px-3.5 py-2.5 border-b flex items-center justify-between gap-2 ${
                          isHighlightedPeriod
                            ? 'bg-[#007376]/8 dark:bg-[#06B3BC]/12 border-[#007376]/20 dark:border-[#06B3BC]/25'
                            : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200/80 dark:border-slate-700/80'
                        }`}
                      >
                        <div className="min-w-0">
                          <div
                            className={`text-xs font-bold truncate ${
                              isHighlightedPeriod
                                ? 'text-[#007376] dark:text-[#06B3BC]'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {group.fullLabel}
                          </div>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap shrink-0">
                          {group.scoredCount} satker
                        </div>
                      </div>

                      <div className="divide-y divide-slate-200/70 dark:divide-slate-700/70 bg-white dark:bg-slate-900 flex-1">
                        {group.items.map((item) => {
                          const isSelectedSatker =
                            scopeType === 'satker' && selectedSatkerNo === item.satker.no;
                          const rankColorClass =
                            item.rank === 1
                              ? 'text-[#007376] dark:text-[#06B3BC] font-extrabold'
                              : item.rank <= 3
                              ? 'text-slate-800 dark:text-slate-100 font-bold'
                              : 'text-slate-500 dark:text-slate-400 font-semibold';

                          const hasScoreDelta = isValidNumericScore(item.scoreDelta);
                          const scoreDeltaClass = !hasScoreDelta
                            ? 'text-slate-400 dark:text-slate-500'
                            : item.scoreDelta! > 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : item.scoreDelta! < 0
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-slate-500 dark:text-slate-400';

                          return (
                            <button
                              key={`${group.key}-satker-${item.satker.no}`}
                              type="button"
                              onClick={() => {
                                setScopeType('satker');
                                setSelectedSatkerNo(item.satker.no);
                              }}
                              className={`w-full px-3.5 py-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                                isSelectedSatker
                                  ? 'bg-[#007376]/8 dark:bg-[#06B3BC]/12'
                                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                              }`}
                              title={`Lihat tren ${item.satker.unitKerja}`}
                            >
                              <span
                                className={`w-5 text-center text-xs font-mono tabular-nums shrink-0 ${rankColorClass}`}
                              >
                                {item.rank}
                              </span>

                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                  {item.satker.satker}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 min-w-0">
                                  <span className="truncate">{item.category}</span>
                                  {hasScoreDelta && (
                                    <>
                                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                                      <span className={`font-mono tabular-nums whitespace-nowrap shrink-0 ${scoreDeltaClass}`}>
                                        {item.scoreDelta! > 0 ? '+' : ''}
                                        {formatNumber(item.scoreDelta, 2)}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>

                              <div className="text-right font-mono tabular-nums shrink-0">
                                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                  {formatNumber(item.score, 2)}
                                </div>
                                <div className="text-[10px] leading-tight mt-0.5">
                                  {item.isNewToData ? (
                                    <span className="text-slate-400 dark:text-slate-500">Baru</span>
                                  ) : item.rankDelta === null ? (
                                    <span className="text-slate-400 dark:text-slate-500">Basis</span>
                                  ) : item.rankDelta > 0 ? (
                                    <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                      ▲{item.rankDelta}
                                    </span>
                                  ) : item.rankDelta < 0 ? (
                                    <span className="text-rose-700 dark:text-rose-400 font-semibold">
                                      ▼{Math.abs(item.rankDelta)}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400 dark:text-slate-500">—</span>
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
