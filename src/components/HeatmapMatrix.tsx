import React, { useState, useMemo } from 'react';
import { useGRC } from '../context/GRCContext';
import {
  computeCategoryOptions,
  filterSatkers,
  formatNumber,
  isIndicatorTercapai,
  isValidNumericScore,
} from '../utils/grcCalculations';
import { SatkerData, IndicatorMeta } from '../types/mongrc';
import { Search } from 'lucide-react';

export const HeatmapMatrix: React.FC = () => {
  const { 
    satkers, 
    activeIndicators,
    setSelectedSatkerNo, 
    selectedCategories, 
    toggleCategoryFilter,
    resetCategoryFilters,
    summaryStats 
  } = useGRC();

  const [searchFilter, setSearchFilter] = useState('');
  const [hoveredCell, setHoveredCell] = useState<{
    satker: SatkerData;
    indicator: IndicatorMeta;
    value: number | null;
  } | null>(null);

  const categoryOptions = useMemo(
    () => computeCategoryOptions(satkers),
    [satkers]
  );

  const filteredSatkers = useMemo(
    () => filterSatkers(satkers, selectedCategories, searchFilter),
    [satkers, selectedCategories, searchFilter]
  );

  // Color generator for heatmap cells based on performance ratio vs target threshold
  const getCellColorClass = (meta: IndicatorMeta, value: number | null | undefined): string => {
    if (value === null || value === undefined) {
      return 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500';
    }

    const threshold = meta.threshold;
    const ratio = value / threshold;

    if (ratio >= 1.05) {
      return 'bg-emerald-600 dark:bg-emerald-600 text-white font-medium'; // High achievement
    } else if (ratio >= 1.0) {
      return 'bg-emerald-500/85 dark:bg-emerald-500/80 text-white font-medium'; // Target reached
    } else if (ratio >= 0.85) {
      return 'bg-amber-100 dark:bg-amber-950/60 text-amber-950 dark:text-amber-200 font-medium'; // Close to target
    } else {
      return 'bg-rose-100 dark:bg-rose-950/60 text-rose-950 dark:text-rose-200 font-medium'; // Under target
    }
  };

  return (
    <div className="space-y-6">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
            Matriks Heatmap Kinerja GRC
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Visualisasi spasial atas dimensi tata kelola dan identifikasi celah kepatuhan serta anomali.
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 text-xs bg-white dark:bg-slate-900 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
          <span className="text-slate-500 dark:text-slate-400 font-medium">Status Capaian:</span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded-xs bg-emerald-600 inline-block" />
            <span>Memenuhi Target</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded-xs bg-amber-200 dark:bg-amber-900/70 border border-amber-300 dark:border-amber-700 inline-block" />
            <span>Mendekati (85-99%)</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded-xs bg-rose-200 dark:bg-rose-900/70 border border-rose-300 dark:border-rose-700 inline-block" />
            <span>Di Bawah Target (&lt;85%)</span>
          </span>
        </div>
      </div>

      {/* Control Bar: Search & Unit Class Checkboxes */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Search */}
        <div className="relative w-full lg:w-72 shrink-0">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchFilter}
            onChange={e => setSearchFilter(e.target.value)}
            placeholder="Cari satker dalam heatmap..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-[#007376] dark:focus:ring-[#06B3BC]"
          />
        </div>

        {/* Unit Class Checkboxes */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 w-full lg:w-auto">
          {categoryOptions.map(c => {
            const checkboxId = `heatmap-cat-${c.key.toLowerCase().replace(/\s+/g, '-')}`;
            const checked = selectedCategories.includes(c.key);
            return (
              <label
                key={c.key}
                htmlFor={checkboxId}
                className="inline-flex items-center gap-2 cursor-pointer select-none whitespace-nowrap"
              >
                <input
                  type="checkbox"
                  id={checkboxId}
                  className="ui-checkbox"
                  checked={checked}
                  onChange={() => toggleCategoryFilter(c.key)}
                />
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  {c.key}{' '}
                  <span className="font-mono tabular-nums text-[11px] text-slate-400 dark:text-slate-500">
                    ({c.count})
                  </span>
                </span>
              </label>
            );
          })}
          <button
            type="button"
            onClick={resetCategoryFilters}
            disabled={selectedCategories.length === categoryOptions.length}
            className="px-2.5 py-1 text-[11px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[#007376] dark:text-[#06B3BC] hover:bg-[#007376]/10 dark:hover:bg-[#06B3BC]/15 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
          >
            Pilih Semua
          </button>
        </div>
      </div>

      {/* Large Scrollable Heatmap Table Container */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto max-h-[720px] custom-scrollbar">
          <table className="w-full text-center border-collapse border-spacing-0 text-xs">
            {/* Table Header (Sticky top) */}
            <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 shadow-xs">
              <tr className="text-slate-700 dark:text-slate-200 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-1.5 px-1.5 text-left w-10 min-w-[40px] max-w-[40px] sticky left-0 bg-slate-100 dark:bg-slate-800 z-20">No</th>
                <th className="py-1.5 px-2 text-left min-w-[160px] sticky left-10 bg-slate-100 dark:bg-slate-800 z-20">
                  Satuan Kerja
                </th>
                {activeIndicators.map(m => (
                  <th key={m.key} className="py-1.5 px-1 min-w-[68px] whitespace-nowrap">
                    <div>{m.label}</div>
                    <div className="text-[10px] text-slate-400 dark:text-slate-400 font-normal font-mono tabular-nums lowercase">
                      target: {m.threshold}
                    </div>
                  </th>
                ))}
                <th className="py-1.5 px-2 min-w-[78px] text-right bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-slate-100">
                  Rata-Rata
                </th>
              </tr>
            </thead>

            {/* Table Body */}
            <tbody>
              {filteredSatkers.length === 0 ? (
                <tr>
                  <td
                    colSpan={3 + activeIndicators.length}
                    className="py-8 px-4 text-center text-slate-500 dark:text-slate-400"
                  >
                    Tidak ada satuan kerja yang sesuai dengan filter kelas unit atau pencarian saat ini.
                  </td>
                </tr>
              ) : (
                filteredSatkers.map(s => (
                <tr 
                  key={s.no} 
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/60 transition-colors cursor-pointer group"
                  onClick={() => setSelectedSatkerNo(s.no)}
                >
                  <td className="py-1 px-1.5 text-center font-mono tabular-nums font-semibold text-slate-400 dark:text-slate-500 sticky left-0 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800">
                    {s.no}
                  </td>
                  <td className="py-1 px-2 text-left font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[200px] sticky left-10 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800">
                    <div className="truncate">{s.satker}</div>
                    <div className="text-[10px] text-slate-400 dark:text-slate-400 font-normal truncate">{s.category}</div>
                  </td>

                  {/* Indicator Heatmap Cells */}
                  {activeIndicators.map(meta => {
                    const rawVal = s[meta.key] as number | null;
                    const colorClass = getCellColorClass(meta, rawVal);

                    return (
                      <td
                        key={meta.key}
                        className={`p-0 border-0 align-middle transition-colors hover:ring-2 hover:ring-inset hover:ring-blue-600 ${colorClass}`}
                        onMouseEnter={() => setHoveredCell({ satker: s, indicator: meta, value: rawVal })}
                        onMouseLeave={() => setHoveredCell(null)}
                      >
                        <div className="w-full h-9 flex items-center justify-center font-mono text-[11px] tabular-nums leading-none">
                          {formatNumber(rawVal)}
                        </div>
                      </td>
                    );
                  })}

                  {/* Composite Average Cell */}
                  <td className="py-1 px-2 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800/60">
                    {isValidNumericScore(s.average) ? (
                      <span className={`inline-block px-1.5 py-0.5 rounded-sm font-mono tabular-nums ${
                        s.average >= 85 ? 'text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/70' :
                        s.average >= 80 ? 'text-blue-900 dark:text-blue-300 bg-blue-100 dark:bg-blue-950/70' :
                        'text-rose-800 dark:text-rose-300 bg-rose-100 dark:bg-rose-950/70'
                      }`}>
                        {formatNumber(s.average)}
                      </span>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-500 font-normal">-</span>
                    )}
                  </td>
                </tr>
                ))
              )}
            </tbody>

            {/* Table Footer: TERCAPAI count and National Average */}
            <tfoot className="sticky bottom-0 z-10 bg-slate-100 dark:bg-slate-800 border-t-2 border-slate-300 dark:border-slate-700 font-semibold text-[11px]">
              {/* Row 1: Rata-Rata Nasional */}
              <tr>
                <td colSpan={2} className="py-1.5 px-2 text-left font-bold text-slate-800 dark:text-slate-100 sticky left-0 bg-slate-100 dark:bg-slate-800 z-10">
                  Rata-Rata Nasional
                </td>
                {activeIndicators.map(meta => (
                  <td key={`avg-${meta.key}`} className="py-1.5 px-1 font-mono tabular-nums font-bold text-slate-800 dark:text-slate-200">
                    {formatNumber(summaryStats.rawAverages[meta.key])}
                  </td>
                ))}
                <td className="py-1.5 px-2 text-right font-mono tabular-nums font-extrabold text-blue-900 dark:text-blue-200 bg-blue-100 dark:bg-blue-950/80 text-xs">
                  {formatNumber(summaryStats.nationalAverage)}
                </td>
              </tr>

              {/* Row 2: Target Tercapai Count */}
              <tr>
                <td colSpan={2} className="py-1.5 px-2 text-left font-bold text-emerald-800 dark:text-emerald-300 sticky left-0 bg-slate-100 dark:bg-slate-800 z-10">
                  Jumlah Satker TERCAPAI
                </td>
                {summaryStats.tercapaiSummary.map(item => (
                  <td key={`tercapai-${item.indicatorKey}`} className="py-1.5 px-1 font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50/50 dark:bg-emerald-950/40">
                    {item.tercapaiCount}
                  </td>
                ))}
                <td className="py-1.5 px-2 text-right text-emerald-800 dark:text-emerald-300">
                  <span className="font-mono tabular-nums">
                    {summaryStats.tercapaiSummary.reduce((a, b) => a + b.tercapaiCount, 0)}
                  </span>{' '}
                  Total
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Floating Info Tooltip when hovering any cell */}
      {hoveredCell && (
        <div className="fixed bottom-6 right-6 z-40 bg-slate-900 dark:bg-slate-800 text-white p-4 rounded-xl shadow-xl border border-slate-700 max-w-xs text-xs pointer-events-none animate-in fade-in duration-150">
          <div className="font-bold text-sm text-blue-300">
            {hoveredCell.satker.satker}
          </div>
          <div className="text-slate-300 text-[11px] mb-2">{hoveredCell.satker.unitKerja}</div>
          <div className="pt-2 border-t border-slate-700 space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-400">Indikator:</span>
              <span className="font-semibold">{hoveredCell.indicator.fullName} ({hoveredCell.indicator.label})</span>
            </div>
            <div className="flex justify-between font-mono">
              <span className="text-slate-400">Nilai Satker:</span>
              <span className="font-bold text-white text-sm">{formatNumber(hoveredCell.value)}</span>
            </div>
            <div className="flex justify-between font-mono">
              <span className="text-slate-400">Target:</span>
              <span className="text-amber-300 font-semibold">{hoveredCell.indicator.threshold}</span>
            </div>
            <div className="flex justify-between pt-1">
              <span className="text-slate-400">Status:</span>
              {hoveredCell.value === null ? (
                <span className="text-slate-400 font-bold">BELUM DINILAI (-)</span>
              ) : (
                <span className={isIndicatorTercapai(hoveredCell.indicator, hoveredCell.value) ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                  {isIndicatorTercapai(hoveredCell.indicator, hoveredCell.value) ? 'TERCAPAI' : 'TIDAK TERCAPAI'}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
