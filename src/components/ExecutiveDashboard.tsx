import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useGRC } from '../context/GRCContext';
import { IndicatorMeta } from '../types/mongrc';
import { RadarChart } from './RadarChart';
import {
  INDICATOR_META_BY_KEY,
  computeCategoryOptions,
  filterSatkers,
  formatNumber,
  isValidNumericScore,
} from '../utils/grcCalculations';
import { 
  Award, 
  TrendingUp, 
  AlertTriangle, 
  Search, 
  ChevronRight,
  ShieldAlert,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
} from 'lucide-react';

type IndicatorKey = IndicatorMeta['key'];
type RankTableSortField = 'rank' | 'satker' | 'category' | 'average' | IndicatorKey;

const DEFAULT_VISIBLE_INDICATORS: IndicatorKey[] = ['spip', 'mri', 'sakip', 'ikpa'];

export const ExecutiveDashboard: React.FC = () => {
  const { 
    satkers, 
    summaryStats, 
    activeIndicators,
    activeNormalizedIndicators,
    setSelectedSatkerNo, 
    selectedCategories, 
    toggleCategoryFilter,
    resetCategoryFilters,
    setActiveTab 
  } = useGRC();

  // Radar selection
  const [radarPrimaryId, setRadarPrimaryId] = useState<number>(1);
  const [radarCompareId, setRadarCompareId] = useState<number | null>(11);

  // Leaderboard indicator column selection & sorting
  const [visibleIndicators, setVisibleIndicators] = useState<IndicatorKey[]>(
    DEFAULT_VISIBLE_INDICATORS
  );
  const [sortField, setSortField] = useState<RankTableSortField>('rank');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [searchFilter, setSearchFilter] = useState('');

  const activeIndicatorsSig = useMemo(
    () => activeIndicators.map((m) => m.key).join(','),
    [activeIndicators]
  );
  const prevActiveSigRef = useRef<string>(activeIndicatorsSig);

  useEffect(() => {
    if (prevActiveSigRef.current === activeIndicatorsSig) return;
    prevActiveSigRef.current = activeIndicatorsSig;

    const availableKeys = new Set<IndicatorKey>(activeIndicators.map((m) => m.key));
    setVisibleIndicators((prev) => {
      const kept = prev.filter((k) => availableKeys.has(k));
      if (kept.length > 0 || activeIndicators.length === 0) return kept;
      const defaultsAvailable = DEFAULT_VISIBLE_INDICATORS.filter((k) => availableKeys.has(k));
      return defaultsAvailable.length > 0
        ? defaultsAvailable
        : activeIndicators.slice(0, 4).map((m) => m.key);
    });

    if (
      sortField !== 'rank' &&
      sortField !== 'satker' &&
      sortField !== 'category' &&
      sortField !== 'average' &&
      !availableKeys.has(sortField)
    ) {
      setSortField('rank');
      setSortOrder('asc');
    }
  }, [activeIndicators, activeIndicatorsSig, sortField]);

  const visibleIndicatorSet = useMemo(
    () => new Set<IndicatorKey>(visibleIndicators),
    [visibleIndicators]
  );

  const activeIndicatorMetas = useMemo(
    () => activeIndicators.filter((m) => visibleIndicatorSet.has(m.key)),
    [activeIndicators, visibleIndicatorSet]
  );

  const satkerByNo = useMemo(
    () => new Map(satkers.map((s) => [s.no, s])),
    [satkers]
  );

  // Primary and Compare Satker objects
  const primarySatker = useMemo(() => {
    return satkerByNo.get(radarPrimaryId) || satkers[0];
  }, [satkerByNo, satkers, radarPrimaryId]);

  const compareSatker = useMemo(() => {
    if (!radarCompareId) return null;
    return satkerByNo.get(radarCompareId) || null;
  }, [satkerByNo, radarCompareId]);

  // Ranked satkers (composite average descending; unscored null averages sink to bottom)
  const sortedSatkers = useMemo(() => {
    return [...satkers].sort((a, b) => {
      const hasA = isValidNumericScore(a.average);
      const hasB = isValidNumericScore(b.average);
      if (!hasA && !hasB) return a.no - b.no;
      if (!hasA) return 1;
      if (!hasB) return -1;
      return (b.average as number) - (a.average as number) || a.no - b.no;
    });
  }, [satkers]);

  const rankBySatkerNo = useMemo(() => {
    const map = new Map<number, number>();
    for (let i = 0; i < sortedSatkers.length; i++) {
      map.set(sortedSatkers[i].no, i + 1);
    }
    return map;
  }, [sortedSatkers]);

  const scoredSatkers = useMemo(
    () => sortedSatkers.filter((s) => isValidNumericScore(s.average)),
    [sortedSatkers]
  );
  const topSatker = scoredSatkers[0] ?? sortedSatkers[0];
  const lowestSatker = scoredSatkers[scoredSatkers.length - 1] ?? sortedSatkers[sortedSatkers.length - 1];

  const handleSort = (field: RankTableSortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortField(field);
    if (field === 'rank' || field === 'satker' || field === 'category') {
      setSortOrder('asc');
    } else {
      setSortOrder('desc');
    }
  };

  const toggleIndicatorColumn = (key: IndicatorKey) => {
    setVisibleIndicators((prev) => {
      const exists = prev.includes(key);
      if (exists && sortField === key) {
        setSortField('rank');
        setSortOrder('asc');
      }
      return exists ? prev.filter((k) => k !== key) : [...prev, key];
    });
  };

  const handleSelectAllIndicators = () => {
    setVisibleIndicators(activeIndicators.map((m) => m.key));
  };

  const handleResetIndicators = () => {
    const availableKeys = new Set<IndicatorKey>(activeIndicators.map((m) => m.key));
    const defaultsAvailable = DEFAULT_VISIBLE_INDICATORS.filter((k) => availableKeys.has(k));
    const nextVisible =
      defaultsAvailable.length > 0
        ? defaultsAvailable
        : activeIndicators.slice(0, 4).map((m) => m.key);
    setVisibleIndicators(nextVisible);
    if (
      sortField !== 'rank' &&
      sortField !== 'satker' &&
      sortField !== 'category' &&
      sortField !== 'average' &&
      !nextVisible.includes(sortField)
    ) {
      setSortField('rank');
      setSortOrder('asc');
    }
  };

  // Filtered leaderboard
  const displayedSatkers = useMemo(() => {
    return filterSatkers(satkers, selectedCategories, searchFilter).sort((a, b) => {
      const rankA = rankBySatkerNo.get(a.no) ?? Number.MAX_SAFE_INTEGER;
      const rankB = rankBySatkerNo.get(b.no) ?? Number.MAX_SAFE_INTEGER;
      let diff = 0;

      if (sortField === 'rank') {
        diff = rankA - rankB;
      } else if (sortField === 'average') {
        const missingA = !isValidNumericScore(a.average);
        const missingB = !isValidNumericScore(b.average);
        if (missingA && missingB) return rankA - rankB;
        if (missingA) return 1;
        if (missingB) return -1;
        diff = (a.average as number) - (b.average as number) || rankB - rankA;
      } else if (sortField === 'satker') {
        diff = a.satker.localeCompare(b.satker, 'id');
      } else if (sortField === 'category') {
        diff = a.category.localeCompare(b.category, 'id') || rankA - rankB;
      } else {
        const valA = a[sortField] as number | null | undefined;
        const valB = b[sortField] as number | null | undefined;
        const missingA = !isValidNumericScore(valA);
        const missingB = !isValidNumericScore(valB);
        if (missingA && missingB) return rankA - rankB;
        if (missingA) return 1;
        if (missingB) return -1;
        diff = (valA as number) - (valB as number) || rankB - rankA;
      }

      return sortOrder === 'desc' ? -diff : diff;
    });
  }, [satkers, selectedCategories, searchFilter, sortField, sortOrder, rankBySatkerNo]);

  // Calculate overall target achievement rate across all metrics
  const { totalEvaluations, totalTercapai, overallTercapaiRate } = useMemo(() => {
    let evalSum = 0;
    let passSum = 0;
    for (const item of summaryStats.tercapaiSummary) {
      evalSum += item.totalEvaluated;
      passSum += item.tercapaiCount;
    }
    return {
      totalEvaluations: evalSum,
      totalTercapai: passSum,
      overallTercapaiRate: evalSum > 0 ? (passSum / evalSum) * 100 : 0,
    };
  }, [summaryStats.tercapaiSummary]);

  // Indicators needing highest intervention (lowest achievement rate)
  const vulnerableIndicators = useMemo(() => {
    return [...summaryStats.tercapaiSummary]
      .sort((a, b) => a.achievementRate - b.achievementRate)
      .slice(0, 3);
  }, [summaryStats]);

  // Highest performing indicators
  const strongestIndicators = useMemo(() => {
    return [...summaryStats.tercapaiSummary]
      .sort((a, b) => b.achievementRate - a.achievementRate)
      .slice(0, 3);
  }, [summaryStats]);

  const categories = useMemo(
    () => computeCategoryOptions(satkers),
    [satkers]
  );

  return (
    <div className="space-y-7">
      {/* Page Title & Context Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-3 border-b border-slate-200/90 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
            Dashboard MonGRC
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Evaluasi Governance, Risk, and Compliance Satuan Kerja di lingkungan Ditjen P2
          </p>
        </div>

        {/* Quick View Switcher button to Spreadsheet */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('spreadsheet')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#007376] dark:text-[#06B3BC] bg-[#007376]/8 dark:bg-[#06B3BC]/12 border border-[#007376]/25 dark:border-[#06B3BC]/30 rounded-lg hover:bg-[#007376]/15 dark:hover:bg-[#06B3BC]/20 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Spreadsheet</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Top KPI Metrics Row (4 Clean structural cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: National Average */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Kinerja Rata-Rata
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#007376]/10 dark:bg-[#06B3BC]/15 flex items-center justify-center shrink-0">
              <Award className="w-4 h-4 text-[#007376] dark:text-[#06B3BC]" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              {formatNumber(summaryStats.nationalAverage)}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">/ 100</span>
          </div>
          <div className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
            Kategori:{' '}
            <span className="font-semibold text-[#1f7a4c] dark:text-[#43B178]">Baik (Kepatuhan Terjaga)</span>
          </div>
        </div>

        {/* KPI 2: Overall Compliance Rate */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Tingkat Ketercapaian
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#43B178]/12 dark:bg-[#43B178]/15 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4 text-[#1f7a4c] dark:text-[#43B178]" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              {totalEvaluations > 0 ? `${formatNumber(overallTercapaiRate, 1)}%` : '-'}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium tabular-nums">
              ({totalTercapai}/{totalEvaluations} target)
            </span>
          </div>
          <div className="mt-2.5 space-y-1.5">
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-gradient-to-r from-[#16AF97] to-[#43B178] h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(0, overallTercapaiRate))}%` }}
              />
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Terpenuhi sesuai ambang standar
            </div>
          </div>
        </div>

        {/* KPI 3: Highest Ranked Satker */}
        <div 
          onClick={() => {
            if (!topSatker) return;
            setRadarPrimaryId(topSatker.no);
            setSelectedSatkerNo(topSatker.no);
          }}
          className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-5 hover:border-[#06B3BC] dark:hover:border-[#06B3BC]/70 cursor-pointer transition-colors flex flex-col justify-between group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Satker Skor Tertinggi
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#06B3BC]/12 dark:bg-[#06B3BC]/15 flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4 text-[#007376] dark:text-[#06B3BC]" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-base font-bold text-slate-900 dark:text-slate-100 truncate group-hover:text-[#007376] dark:group-hover:text-[#06B3BC] transition-colors">
              {topSatker?.satker || '-'}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{topSatker?.category || '-'}</div>
          </div>
          <div className="mt-2.5 text-xs font-mono font-bold text-[#007376] dark:text-[#06B3BC] tabular-nums">
            Skor Komposit: {topSatker ? formatNumber(topSatker.average) : '-'}
          </div>
        </div>

        {/* KPI 4: Lowest Unit / Needs Intervention */}
        <div 
          onClick={() => {
            if (!lowestSatker) return;
            setRadarPrimaryId(lowestSatker.no);
            setSelectedSatkerNo(lowestSatker.no);
          }}
          className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-5 hover:border-[#E4872D] dark:hover:border-[#E4872D]/70 cursor-pointer transition-colors flex flex-col justify-between group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Perlu Akselerasi
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#E4872D]/12 dark:bg-[#E4872D]/15 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4 text-[#b35b0a] dark:text-[#E4872D]" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-base font-bold text-slate-900 dark:text-slate-100 truncate group-hover:text-[#b35b0a] dark:group-hover:text-[#E4872D] transition-colors">
              {lowestSatker?.satker || '-'}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{lowestSatker?.category || '-'}</div>
          </div>
          <div className="mt-2.5 text-xs font-mono font-bold text-[#b35b0a] dark:text-[#E4872D] tabular-nums">
            Skor Komposit: {lowestSatker ? formatNumber(lowestSatker.average) : '-'}
          </div>
        </div>
      </div>

      {/* Main Grid: Radar Comparison on Left, Systemic Highlights on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols): Radar Multi-Dimensional Comparison */}
        <div className="lg:col-span-7 min-w-0 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-4 sm:p-6 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Profil Dimensi GRC
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Bandingkan performa tata kelola Satker terhadap rata-rata nasional.
              </p>
            </div>

            {/* Selectors for Satker */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-2 w-full sm:w-auto">
              <div className="w-full sm:w-auto min-w-0">
                <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Satker Utama:
                </label>
                <select
                  value={primarySatker?.no ?? radarPrimaryId}
                  onChange={e => setRadarPrimaryId(parseInt(e.target.value, 10))}
                  className="w-full sm:w-auto text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#007376] dark:focus:ring-[#06B3BC]"
                >
                  {satkers.map(s => (
                    <option key={s.no} value={s.no}>
                      {s.satker} ({formatNumber(s.average)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="w-full sm:w-auto min-w-0">
                <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Bandingkan:
                </label>
                <select
                  value={radarCompareId ?? ''}
                  onChange={e => setRadarCompareId(e.target.value ? parseInt(e.target.value, 10) : null)}
                  className="w-full sm:w-auto text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#E4872D]"
                >
                  <option value="">(Tidak Ada)</option>
                  {satkers.map(s => (
                    <option key={s.no} value={s.no}>
                      {s.satker} ({formatNumber(s.average)})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* SVG Radar Chart component */}
          <div className="pt-4 w-full min-w-0 flex justify-center">
            {primarySatker ? (
              <RadarChart
                primarySatker={primarySatker}
                compareSatker={compareSatker}
                nationalAverages={summaryStats.pAverages}
                activeNormalizedIndicators={activeNormalizedIndicators}
                size={460}
              />
            ) : (
              <div className="py-16 text-xs text-slate-500 dark:text-slate-400">
                Belum ada data Satker pada periode evaluasi ini.
              </div>
            )}
          </div>
        </div>

        {/* Right Column (5 cols): Systemic Diagnosis & Strategic Highlights */}
        <div className="lg:col-span-5 space-y-5">
          {/* Critical Vulnerabilities Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-1.5">
              <div className="w-7 h-7 rounded-lg bg-[#E4872D]/12 dark:bg-[#E4872D]/15 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-4 h-4 text-[#b35b0a] dark:text-[#E4872D]" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Prioritas Intervensi
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3.5">
              Indikator dengan tingkat ketercapaian terendah yang membutuhkan asistensi terpadu.
            </p>

            <div className="space-y-2.5">
              {vulnerableIndicators.length === 0 ? (
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  Belum ada indikator yang dinilai pada periode evaluasi ini.
                </div>
              ) : (
                vulnerableIndicators.map(item => {
                  const meta = INDICATOR_META_BY_KEY.get(item.indicatorKey);
                  return (
                    <div 
                      key={item.indicatorKey} 
                      className="p-3 bg-[#E4872D]/6 dark:bg-[#E4872D]/10 border border-[#E4872D]/22 dark:border-[#E4872D]/25 rounded-lg text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 font-bold text-slate-900 dark:text-slate-100">
                        <span className="truncate">{meta?.label} · {meta?.fullName}</span>
                        <span className="text-[#9e4f07] dark:text-[#E4872D] font-mono tabular-nums shrink-0">
                          {item.tercapaiCount}/{item.totalEvaluated} Satker
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                        <span>Target: <strong className="font-mono tabular-nums">{item.threshold}</strong></span>
                        <span className="font-semibold text-[#9e4f07] dark:text-[#E4872D] tabular-nums">
                          {formatNumber(item.achievementRate, 1)}% Memenuhi
                        </span>
                      </div>
                      <div className="w-full bg-[#E4872D]/20 dark:bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
                        <div 
                          className="bg-[#E4872D] h-full rounded-full" 
                          style={{ width: `${item.achievementRate}%` }} 
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Strongest Indicators Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-1.5">
              <div className="w-7 h-7 rounded-lg bg-[#43B178]/12 dark:bg-[#43B178]/15 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4 text-[#1f7a4c] dark:text-[#43B178]" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Pilar Tata Kelola Terkuat
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3.5">
              Indikator dengan tingkat kepatuhan dan pencapaian target paling konsisten.
            </p>

            <div className="space-y-2.5">
              {strongestIndicators.length === 0 ? (
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  Belum ada indikator yang dinilai pada periode evaluasi ini.
                </div>
              ) : (
                strongestIndicators.map(item => {
                  const meta = INDICATOR_META_BY_KEY.get(item.indicatorKey);
                  return (
                    <div 
                      key={item.indicatorKey} 
                      className="p-3 bg-[#43B178]/6 dark:bg-[#43B178]/10 border border-[#43B178]/22 dark:border-[#43B178]/25 rounded-lg text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 font-bold text-slate-900 dark:text-slate-100">
                        <span className="truncate">{meta?.label} · {meta?.fullName}</span>
                        <span className="text-[#1f7a4c] dark:text-[#43B178] font-mono tabular-nums shrink-0">
                          {item.tercapaiCount}/{item.totalEvaluated} Satker
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                        <span>Target: <strong className="font-mono tabular-nums">{item.threshold}</strong></span>
                        <span className="font-semibold text-[#1f7a4c] dark:text-[#43B178] tabular-nums">
                          {formatNumber(item.achievementRate, 1)}% Memenuhi
                        </span>
                      </div>
                      <div className="w-full bg-[#43B178]/20 dark:bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
                        <div 
                          className="bg-gradient-to-r from-[#16AF97] to-[#43B178] h-full rounded-full" 
                          style={{ width: `${item.achievementRate}%` }} 
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Leaderboard & Ranking Section */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-200/90 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Peringkat Seluruh Satuan Kerja
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Daftar lengkap {satkers.length} unit kerja diurutkan berdasarkan skor komposit GRC. Klik baris untuk telaah detail.
            </p>
          </div>

          {/* Search & Unit Class Checkboxes */}
          <div className="mt-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Search Input */}
            <div className="relative w-full lg:w-72 shrink-0">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchFilter}
                onChange={e => setSearchFilter(e.target.value)}
                placeholder="Cari satker / unit kerja..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-[#007376] dark:focus:ring-[#06B3BC]"
              />
            </div>

            {/* Unit Class Checkboxes */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 w-full lg:w-auto">
              {categories.map((cat) => {
                const checkboxId = `exec-cat-${cat.key.toLowerCase().replace(/\s+/g, '-')}`;
                const checked = selectedCategories.includes(cat.key);
                return (
                  <label
                    key={cat.key}
                    htmlFor={checkboxId}
                    className="inline-flex items-center gap-2 cursor-pointer select-none whitespace-nowrap"
                  >
                    <input
                      type="checkbox"
                      id={checkboxId}
                      className="ui-checkbox"
                      checked={checked}
                      onChange={() => toggleCategoryFilter(cat.key)}
                    />
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                      {cat.key}{' '}
                      <span className="font-mono tabular-nums text-[11px] text-slate-400 dark:text-slate-500">
                        ({cat.count})
                      </span>
                    </span>
                  </label>
                );
              })}
              <button
                type="button"
                onClick={resetCategoryFilters}
                disabled={selectedCategories.length === categories.length}
                className="px-2.5 py-1 text-[11px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[#007376] dark:text-[#06B3BC] hover:bg-[#007376]/10 dark:hover:bg-[#06B3BC]/15 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
              >
                Pilih Semua
              </button>
            </div>
          </div>
          {/* Indicator Column Selector Checkboxes */}
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            {activeIndicators.length === 0 ? (
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Belum ada kolom indikator yang memiliki nilai pada periode evaluasi ini.
              </div>
            ) : (
              <div className="flex flex-wrap items-center lg:justify-end gap-x-4 gap-y-2.5">
                {activeIndicators.map((meta) => {
                  const checkboxId = `rank-col-${meta.key}`;
                  const checked = visibleIndicatorSet.has(meta.key);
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
                        onChange={() => toggleIndicatorColumn(meta.key)}
                      />
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        {meta.label}
                      </span>
                    </label>
                  );
                })}
                <button
                  type="button"
                  onClick={handleSelectAllIndicators}
                  disabled={activeIndicatorMetas.length === activeIndicators.length}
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
            )}
          </div>
        </div>

        {/* Table Leaderboard */}
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse border-spacing-0 text-xs [&_th]:border [&_th]:border-slate-200/80 dark:[&_th]:border-slate-700/80 [&_td]:border [&_td]:border-slate-200/80 dark:[&_td]:border-slate-700/80">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 font-semibold uppercase tracking-wider text-[11px]">
                <th
                  aria-sort={sortField === 'rank' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="py-1.5 px-2 w-12 text-center whitespace-nowrap"
                >
                  <button
                    type="button"
                    onClick={() => handleSort('rank')}
                    className={`inline-flex items-center justify-center gap-1 uppercase tracking-wider font-semibold cursor-pointer transition-colors ${
                      sortField === 'rank'
                        ? 'text-[#007376] dark:text-[#06B3BC]'
                        : 'text-slate-600 dark:text-slate-300 hover:text-[#007376] dark:hover:text-[#06B3BC]'
                    }`}
                  >
                    <span>Rank</span>
                    {sortField === 'rank' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-45" />
                    )}
                  </button>
                </th>
                <th
                  aria-sort={sortField === 'satker' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="py-1.5 px-2.5 whitespace-nowrap"
                >
                  <button
                    type="button"
                    onClick={() => handleSort('satker')}
                    className={`inline-flex items-center gap-1 uppercase tracking-wider font-semibold cursor-pointer transition-colors ${
                      sortField === 'satker'
                        ? 'text-[#007376] dark:text-[#06B3BC]'
                        : 'text-slate-600 dark:text-slate-300 hover:text-[#007376] dark:hover:text-[#06B3BC]'
                    }`}
                  >
                    <span>Satker / Unit Kerja</span>
                    {sortField === 'satker' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-45" />
                    )}
                  </button>
                </th>
                <th
                  aria-sort={sortField === 'category' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="py-1.5 px-2.5 whitespace-nowrap"
                >
                  <button
                    type="button"
                    onClick={() => handleSort('category')}
                    className={`inline-flex items-center gap-1 uppercase tracking-wider font-semibold cursor-pointer transition-colors ${
                      sortField === 'category'
                        ? 'text-[#007376] dark:text-[#06B3BC]'
                        : 'text-slate-600 dark:text-slate-300 hover:text-[#007376] dark:hover:text-[#06B3BC]'
                    }`}
                  >
                    <span>Kategori</span>
                    {sortField === 'category' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-45" />
                    )}
                  </button>
                </th>
                {activeIndicatorMetas.map((meta) => {
                  const isActive = sortField === meta.key;
                  return (
                    <th
                      key={meta.key}
                      aria-sort={isActive ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="py-1.5 px-2 text-center whitespace-nowrap"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort(meta.key)}
                        className={`inline-flex items-center justify-center gap-1 uppercase tracking-wider font-semibold cursor-pointer transition-colors ${
                          isActive
                            ? 'text-[#007376] dark:text-[#06B3BC]'
                            : 'text-slate-600 dark:text-slate-300 hover:text-[#007376] dark:hover:text-[#06B3BC]'
                        }`}
                      >
                        <span>{meta.label}</span>
                        {isActive ? (
                          sortOrder === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-45" />
                        )}
                      </button>
                    </th>
                  );
                })}
                <th
                  aria-sort={sortField === 'average' ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="py-1.5 px-2.5 text-right whitespace-nowrap"
                >
                  <button
                    type="button"
                    onClick={() => handleSort('average')}
                    className={`inline-flex items-center justify-end gap-1 uppercase tracking-wider font-semibold cursor-pointer transition-colors ${
                      sortField === 'average'
                        ? 'text-[#007376] dark:text-[#06B3BC]'
                        : 'text-slate-600 dark:text-slate-300 hover:text-[#007376] dark:hover:text-[#06B3BC]'
                    }`}
                  >
                    <span>Rata-Rata</span>
                    {sortField === 'average' ? (
                      sortOrder === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-45" />
                    )}
                  </button>
                </th>
                <th className="py-1.5 px-2 text-center whitespace-nowrap">Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {displayedSatkers.length === 0 ? (
                <tr>
                  <td
                    colSpan={5 + activeIndicatorMetas.length}
                    className="py-6 text-center text-slate-500 dark:text-slate-400"
                  >
                    Tidak ditemukan satuan kerja yang sesuai dengan kriteria pencarian.
                  </td>
                </tr>
              ) : (
                displayedSatkers.map((s) => {
                  const nationalRank = rankBySatkerNo.get(s.no) ?? 0;
                  const isTop3 = nationalRank <= 3;

                  return (
                    <tr
                      key={s.no}
                      onClick={() => setSelectedSatkerNo(s.no)}
                      className="hover:bg-[#16AF97]/6 dark:hover:bg-[#06B3BC]/8 cursor-pointer transition-colors"
                    >
                      <td className="py-1 px-2 text-center font-mono tabular-nums font-bold text-slate-500 dark:text-slate-400">
                        {isTop3 ? (
                          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#E4872D]/15 text-[#9e4f07] dark:text-[#E4872D] border border-[#E4872D]/30 text-[11px] font-mono tabular-nums font-extrabold">
                            {nationalRank}
                          </span>
                        ) : (
                          nationalRank
                        )}
                      </td>
                      <td className="py-1 px-2.5 max-w-[180px] sm:max-w-[240px] lg:max-w-sm overflow-hidden">
                        <div className="font-bold text-slate-900 dark:text-slate-100 truncate" title={s.satker}>
                          {s.satker}
                        </div>
                        <div
                          className="hidden lg:block text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-sm"
                          title={s.unitKerja}
                        >
                          {s.unitKerja}
                        </div>
                      </td>
                      <td className="py-1 px-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {s.category}
                      </td>
                      {activeIndicatorMetas.map((meta) => {
                        const rawVal = s[meta.key] as number | null | undefined;
                        const isMissing = !isValidNumericScore(rawVal);
                        return (
                          <td
                            key={meta.key}
                            className={`py-1 px-2 text-center font-mono tabular-nums whitespace-nowrap ${
                              isMissing
                                ? 'text-slate-400 dark:text-slate-500'
                                : 'text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {formatNumber(rawVal)}
                          </td>
                        );
                      })}
                      <td className="py-1 px-2.5 text-right font-mono tabular-nums font-bold text-xs text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {isValidNumericScore(s.average) ? (
                          <span className={`inline-block px-1.5 py-0.5 rounded-sm font-mono tabular-nums ${
                            s.average >= 85 ? 'text-[#1b6e43] dark:text-[#43B178] bg-[#43B178]/12 dark:bg-[#43B178]/15 font-extrabold' :
                            s.average >= 80 ? 'text-[#007376] dark:text-[#06B3BC] bg-[#007376]/10 dark:bg-[#06B3BC]/15' :
                            s.average >= 75 ? 'text-slate-800 dark:text-slate-200' :
                            'text-[#9e4f07] dark:text-[#E4872D] bg-[#E4872D]/12 dark:bg-[#E4872D]/15'
                          }`}>
                            {formatNumber(s.average)}
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500 font-normal">-</span>
                        )}
                      </td>
                      <td className="py-1 px-2 text-center whitespace-nowrap">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedSatkerNo(s.no);
                          }}
                          className="px-2 py-0.5 text-[11px] font-semibold text-[#007376] dark:text-[#06B3BC] hover:bg-[#007376]/10 dark:hover:bg-[#06B3BC]/15 rounded-md transition-colors cursor-pointer"
                        >
                          Detail
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
