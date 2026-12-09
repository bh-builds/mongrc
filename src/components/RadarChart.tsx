import React, { useMemo, useState } from 'react';
import { IndicatorMeta, SatkerData } from '../types/mongrc';
import { NORMALIZED_INDICATOR_METAS, formatNumber } from '../utils/grcCalculations';

interface RadarChartProps {
  primarySatker: SatkerData;
  compareSatker?: SatkerData | null;
  nationalAverages: Record<string, number | null>;
  activeNormalizedIndicators?: IndicatorMeta[];
  size?: number;
}

export const RadarChart: React.FC<RadarChartProps> = ({
  primarySatker,
  compareSatker,
  nationalAverages,
  activeNormalizedIndicators,
  size = 460,
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [pinnedIndex, setPinnedIndex] = useState<number | null>(null);

  const dimensions = useMemo(() => {
    const source = (activeNormalizedIndicators ?? NORMALIZED_INDICATOR_METAS).filter(
      (m) => m.pKey !== null
    );
    return source.map((m) => ({
      key: m.pKey!,
      rawKey: m.key,
      label: m.label,
      fullName: m.fullName,
      scale: m.scale,
      threshold: m.scale === '5-scale' ? m.threshold * 20 : m.threshold,
      rawThreshold: m.threshold,
    }));
  }, [activeNormalizedIndicators]);

  const safeHoveredIndex =
    hoveredIndex !== null && hoveredIndex < dimensions.length ? hoveredIndex : null;
  const safePinnedIndex =
    pinnedIndex !== null && pinnedIndex < dimensions.length ? pinnedIndex : null;
  const activeIndex = safeHoveredIndex ?? safePinnedIndex;

  const togglePinnedAxis = (index: number) => {
    setPinnedIndex((prev) => (prev === index ? null : index));
  };

  if (dimensions.length === 0) {
    return (
      <div className="py-16 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
        Belum ada indikator ternormalisasi yang terisi pada periode evaluasi ini.
      </div>
    );
  }

  if (dimensions.length < 3) {
    return (
      <div className="w-full max-w-md py-6 px-2 sm:px-4 space-y-3">
        <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
          Grafik radar memerlukan minimal 3 indikator terisi. Menampilkan ringkasan {dimensions.length} indikator aktif:
        </p>
        <div className="space-y-2.5">
          {dimensions.map((dim) => {
            const primaryP = primarySatker[dim.key] as number | null;
            const primaryRaw = primarySatker[dim.rawKey] as number | null;
            const nationalP = nationalAverages[dim.key] ?? null;
            const compareP = compareSatker ? (compareSatker[dim.key] as number | null) : null;
            return (
              <div
                key={dim.key}
                className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5"
              >
                <div className="font-bold text-slate-900 dark:text-slate-100">
                  {dim.fullName} ({dim.label})
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono tabular-nums text-[11px]">
                  <span className="text-[#007376] dark:text-[#06B3BC] font-bold">
                    {primarySatker.satker}: {formatNumber(primaryP)} ({formatNumber(primaryRaw)})
                  </span>
                  {compareSatker && (
                    <span className="text-[#b85f0b] dark:text-[#E4872D] font-bold">
                      {compareSatker.satker}: {formatNumber(compareP)}
                    </span>
                  )}
                  <span className="text-slate-500 dark:text-slate-400">
                    Nasional: {formatNumber(nationalP)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const totalAxes = dimensions.length;
  const center = size / 2;
  // Reserve 64px outer margin inside the viewBox so outermost labels stay completely within bounds
  const radius = Math.max(80, size / 2 - 64);
  const angleStep = (2 * Math.PI) / totalAxes;

  // Function to convert polar to cartesian coordinates
  const getCoordinates = (value: number, index: number, maxVal = 100) => {
    const angle = index * angleStep - Math.PI / 2;
    const clampedVal = Math.max(0, Math.min(maxVal, value));
    const r = (clampedVal / maxVal) * radius;
    return {
      x: center + r * Math.cos(angle),
      y: center + r * Math.sin(angle),
    };
  };

  const toNumericOrZero = (val: number | null | undefined): number =>
    typeof val === 'number' && Number.isFinite(val) ? val : 0;

  // Polygon points generator
  const getPolygonPoints = (getValue: (dim: (typeof dimensions)[0]) => number) => {
    return dimensions
      .map((dim, i) => {
        const val = getValue(dim);
        const { x, y } = getCoordinates(val, i);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  // Concentric background rings (20%, 40%, 60%, 80%, 100%)
  const rings = [20, 40, 60, 80, 100];

  const primaryPoints = getPolygonPoints((dim) => toNumericOrZero(primarySatker[dim.key]));
  const nationalPoints = getPolygonPoints((dim) => toNumericOrZero(nationalAverages[dim.key]));
  const comparePoints = compareSatker
    ? getPolygonPoints((dim) => toNumericOrZero(compareSatker[dim.key]))
    : null;

  return (
    <div className="relative flex flex-col items-center w-full max-w-full min-w-0 select-none">
      <div className="w-full flex justify-center min-w-0" style={{ maxWidth: `${size}px` }}>
        <svg
          className="w-full h-auto block aspect-square"
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={`Grafik radar dimensi GRC ${primarySatker.satker}`}
        >
          {/* Background Concentric Polygon Web */}
          {rings.map((ringVal) => {
            const ringPoints = dimensions
              .map((_, i) => {
                const { x, y } = getCoordinates(ringVal, i);
                return `${x.toFixed(1)},${y.toFixed(1)}`;
              })
              .join(' ');

            return (
              <g key={ringVal}>
                <polygon
                  points={ringPoints}
                  fill="none"
                  className={
                    ringVal === 100
                      ? 'stroke-slate-300 dark:stroke-slate-600'
                      : 'stroke-slate-200 dark:stroke-slate-700'
                  }
                  strokeWidth={ringVal === 100 ? 1.5 : 1}
                  strokeDasharray={ringVal === 100 ? undefined : '2 2'}
                />
                {/* Ring percentage label */}
                <text
                  x={center}
                  y={center - (ringVal / 100) * radius - 2}
                  textAnchor="middle"
                  className="text-[9px] fill-slate-400 dark:fill-slate-500 font-mono select-none pointer-events-none"
                >
                  {ringVal}%
                </text>
              </g>
            );
          })}

          {/* Radial Axis Spokes & Interactive Axis Labels */}
          {dimensions.map((dim, i) => {
            const { x, y } = getCoordinates(100, i);
            const isActive = activeIndex === i;

            // Label position inside the padded viewBox perimeter
            const labelAngle = i * angleStep - Math.PI / 2;
            const labelRadius = radius + 22;
            const labelX = center + labelRadius * Math.cos(labelAngle);
            const labelY = center + labelRadius * Math.sin(labelAngle);

            return (
              <g key={dim.key}>
                <line
                  x1={center}
                  y1={center}
                  x2={x}
                  y2={y}
                  className={isActive ? 'stroke-[#06B3BC]' : 'stroke-slate-200 dark:stroke-slate-700'}
                  strokeWidth={isActive ? 1.5 : 1}
                />
                <g
                  role="button"
                  tabIndex={0}
                  aria-label={`Lihat detail indikator ${dim.fullName} (${dim.label})`}
                  aria-pressed={safePinnedIndex === i}
                  className="cursor-pointer focus:outline-hidden"
                  onMouseEnter={() => setHoveredIndex(i)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  onClick={() => togglePinnedAxis(i)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      togglePinnedAxis(i);
                    }
                  }}
                >
                  {/* Generous transparent hit target for comfortable mobile tap */}
                  <circle cx={labelX} cy={labelY} r={22} fill="transparent" />
                  <text
                    x={labelX}
                    y={labelY + 4}
                    textAnchor="middle"
                    className={`text-[11px] sm:text-[11px] font-semibold transition-colors ${
                      isActive
                        ? 'fill-[#007376] dark:fill-[#06B3BC] font-bold'
                        : 'fill-slate-600 dark:fill-slate-300'
                    }`}
                  >
                    {dim.label}
                  </text>
                </g>
              </g>
            );
          })}

          {/* 1. National Benchmark Area */}
          <polygon
            points={nationalPoints}
            fill="rgba(148, 163, 184, 0.16)"
            stroke="#94a3b8"
            strokeWidth={1.5}
            strokeDasharray="4 3"
            className="pointer-events-none"
          />

          {/* 2. Compare Satker Area (if selected) */}
          {comparePoints && (
            <polygon
              points={comparePoints}
              fill="rgba(228, 135, 45, 0.16)"
              stroke="#E4872D"
              strokeWidth={2}
              className="pointer-events-none"
            />
          )}

          {/* 3. Primary Satker Area */}
          <polygon
            points={primaryPoints}
            className="fill-[#16AF97]/22 dark:fill-[#06B3BC]/20 stroke-[#007376] dark:stroke-[#06B3BC] pointer-events-none"
            strokeWidth={2.5}
          />

          {/* Data points for Primary Satker */}
          {dimensions.map((dim, i) => {
            const rawVal = primarySatker[dim.key] as number | null;
            const isNullVal = rawVal === null || rawVal === undefined || !Number.isFinite(rawVal);
            const { x, y } = getCoordinates(isNullVal ? 0 : rawVal, i);
            const isActive = activeIndex === i;

            return (
              <g
                key={`dot-${dim.key}`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIndex(i)}
                onMouseLeave={() => setHoveredIndex(null)}
                onClick={() => togglePinnedAxis(i)}
              >
                <circle cx={x} cy={y} r={14} fill="transparent" />
                <circle
                  cx={x}
                  cy={y}
                  r={isActive ? 6 : 4}
                  className={
                    isNullVal
                      ? 'fill-white dark:fill-slate-900 stroke-slate-400 dark:stroke-slate-500 transition-all duration-150'
                      : 'fill-[#007376] dark:fill-[#06B3BC] stroke-white dark:stroke-slate-900 transition-all duration-150'
                  }
                  strokeWidth={1.5}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Chart Legend */}
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 mt-2 w-full text-xs font-medium text-slate-700 dark:text-slate-300">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-3.5 h-3.5 rounded-sm bg-[#007376] dark:bg-[#06B3BC] border border-[#007376] dark:border-[#06B3BC] inline-block opacity-90 shrink-0" />
          <span className="truncate max-w-[200px] sm:max-w-none">{primarySatker.satker} (Utama)</span>
        </div>

        {compareSatker && (
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-3.5 h-3.5 rounded-sm bg-[#E4872D] border border-[#E4872D] inline-block opacity-90 shrink-0" />
            <span className="truncate max-w-[200px] sm:max-w-none">{compareSatker.satker} (Pembanding)</span>
          </div>
        )}

        <div className="flex items-center gap-2 shrink-0">
          <span className="w-4 h-0.5 border-t-2 border-dashed border-slate-400 dark:border-slate-500 inline-block" />
          <span className="text-slate-500 dark:text-slate-400">Rata-Rata Nasional Satker</span>
        </div>
      </div>

      {/* Interactive Axis Hint for Touch/Click Discovery */}
      {activeIndex === null && (
        <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500 text-center">
          Ketuk atau arahkan kursor ke label indikator untuk melihat perbandingan nilai.
        </p>
      )}

      {/* Active Dimension Inspection Detail Card */}
      {activeIndex !== null && (
        <div className="mt-3 p-3 bg-white dark:bg-slate-800/95 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xs text-xs max-w-sm w-full">
          <div className="flex items-start justify-between gap-2">
            <div className="font-bold text-slate-900 dark:text-slate-100 text-sm leading-snug">
              {dimensions[activeIndex].fullName} ({dimensions[activeIndex].label})
            </div>
            {safePinnedIndex !== null && (
              <button
                type="button"
                onClick={() => {
                  setPinnedIndex(null);
                  setHoveredIndex(null);
                }}
                className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 px-1.5 py-0.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 shrink-0 cursor-pointer"
                aria-label="Tutup detail indikator"
              >
                Tutup
              </button>
            )}
          </div>
          <div
            className={`grid ${
              compareSatker ? 'grid-cols-3' : 'grid-cols-2'
            } gap-2 mt-2 pt-2 border-t border-slate-100 dark:border-slate-700 font-mono tabular-nums text-[11px]`}
          >
            <div className="min-w-0">
              <span className="text-slate-500 dark:text-slate-400 block text-[10px] font-sans truncate">
                {primarySatker.satker}
              </span>
              <span className="font-bold text-[#007376] dark:text-[#06B3BC] text-sm">
                {formatNumber(primarySatker[dimensions[activeIndex].key] as number | null)}
              </span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 ml-1">
                ({formatNumber(primarySatker[dimensions[activeIndex].rawKey] as number | null)})
              </span>
            </div>
            {compareSatker && (
              <div className="min-w-0">
                <span className="text-slate-500 dark:text-slate-400 block text-[10px] font-sans truncate">
                  {compareSatker.satker}
                </span>
                <span className="font-bold text-[#b85f0b] dark:text-[#E4872D] text-sm">
                  {formatNumber(compareSatker[dimensions[activeIndex].key] as number | null)}
                </span>
              </div>
            )}
            <div className="min-w-0">
              <span className="text-slate-500 dark:text-slate-400 block text-[10px] font-sans">
                Rata-Rata Nasional
              </span>
              <span className="font-bold text-slate-700 dark:text-slate-200 text-sm">
                {formatNumber(nationalAverages[dimensions[activeIndex].key])}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
