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

  if (dimensions.length === 0) {
    return (
      <div className="py-16 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
        Belum ada indikator ternormalisasi yang terisi pada periode evaluasi ini.
      </div>
    );
  }

  if (dimensions.length < 3) {
    return (
      <div className="w-full max-w-md py-6 px-4 space-y-3">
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
  const radius = size / 2 - 55; // Leave margin for labels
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
    <div className="relative flex flex-col items-center select-none">
      <svg
        width={size}
        height={size}
        className="overflow-visible"
        viewBox={`0 0 ${size} ${size}`}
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
                className="text-[9px] fill-slate-400 dark:fill-slate-500 font-mono select-none"
              >
                {ringVal}%
              </text>
            </g>
          );
        })}

        {/* Radial Axis Spokes */}
        {dimensions.map((dim, i) => {
          const { x, y } = getCoordinates(100, i);
          const isHovered = safeHoveredIndex === i;

          // Label position slightly outside the circle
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
                className={isHovered ? 'stroke-[#06B3BC]' : 'stroke-slate-200 dark:stroke-slate-700'}
                strokeWidth={isHovered ? 1.5 : 1}
              />
              <text
                x={labelX}
                y={labelY + 4}
                textAnchor="middle"
                className={`text-[11px] font-semibold transition-colors cursor-pointer ${
                  isHovered
                    ? 'fill-[#007376] dark:fill-[#06B3BC] font-bold'
                    : 'fill-slate-600 dark:fill-slate-300'
                }`}
                onMouseEnter={() => setHoveredIndex(i)}
                onMouseLeave={() => setHoveredIndex(null)}
              >
                {dim.label}
              </text>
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
        />

        {/* 2. Compare Satker Area (if selected) */}
        {comparePoints && (
          <polygon
            points={comparePoints}
            fill="rgba(228, 135, 45, 0.16)"
            stroke="#E4872D"
            strokeWidth={2}
          />
        )}

        {/* 3. Primary Satker Area */}
        <polygon
          points={primaryPoints}
          className="fill-[#16AF97]/22 dark:fill-[#06B3BC]/20 stroke-[#007376] dark:stroke-[#06B3BC]"
          strokeWidth={2.5}
        />

        {/* Data points for Primary Satker */}
        {dimensions.map((dim, i) => {
          const rawVal = primarySatker[dim.key] as number | null;
          const isNullVal = rawVal === null || rawVal === undefined || !Number.isFinite(rawVal);
          const { x, y } = getCoordinates(isNullVal ? 0 : rawVal, i);
          const isHovered = safeHoveredIndex === i;

          return (
            <circle
              key={`dot-${dim.key}`}
              cx={x}
              cy={y}
              r={isHovered ? 6 : 4}
              className={
                isNullVal
                  ? 'fill-white dark:fill-slate-900 stroke-slate-400 dark:stroke-slate-500 cursor-pointer transition-all duration-150'
                  : 'fill-[#007376] dark:fill-[#06B3BC] stroke-white dark:stroke-slate-900 cursor-pointer transition-all duration-150'
              }
              strokeWidth={1.5}
              onMouseEnter={() => setHoveredIndex(i)}
              onMouseLeave={() => setHoveredIndex(null)}
            />
          );
        })}
      </svg>

      {/* Chart Legend */}
      <div className="flex flex-wrap items-center justify-center gap-5 mt-2 text-xs font-medium text-slate-700 dark:text-slate-300">
        <div className="flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-sm bg-[#007376] dark:bg-[#06B3BC] border border-[#007376] dark:border-[#06B3BC] inline-block opacity-90" />
          <span>{primarySatker.satker} (Utama)</span>
        </div>

        {compareSatker && (
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-sm bg-[#E4872D] border border-[#E4872D] inline-block opacity-90" />
            <span>{compareSatker.satker} (Pembanding)</span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <span className="w-4 h-0.5 border-t-2 border-dashed border-slate-400 dark:border-slate-500 inline-block" />
          <span className="text-slate-500 dark:text-slate-400">Rata-Rata Nasional Satker</span>
        </div>
      </div>

      {/* Hovered Dimension Inspection Detail Card */}
      {safeHoveredIndex !== null && (
        <div className="mt-3 p-3 bg-white dark:bg-slate-800/95 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xs text-xs max-w-sm w-full">
          <div className="font-bold text-slate-900 dark:text-slate-100 text-sm">
            {dimensions[safeHoveredIndex].fullName} ({dimensions[safeHoveredIndex].label})
          </div>
          <div
            className={`grid ${
              compareSatker ? 'grid-cols-3' : 'grid-cols-2'
            } gap-2 mt-2 pt-2 border-t border-slate-100 dark:border-slate-700 font-mono tabular-nums text-[11px]`}
          >
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[10px] font-sans truncate">
                {primarySatker.satker}
              </span>
              <span className="font-bold text-[#007376] dark:text-[#06B3BC] text-sm">
                {formatNumber(primarySatker[dimensions[safeHoveredIndex].key] as number | null)}
              </span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 ml-1">
                ({formatNumber(primarySatker[dimensions[safeHoveredIndex].rawKey] as number | null)})
              </span>
            </div>
            {compareSatker && (
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-[10px] font-sans truncate">
                  {compareSatker.satker}
                </span>
                <span className="font-bold text-[#b85f0b] dark:text-[#E4872D] text-sm">
                  {formatNumber(compareSatker[dimensions[safeHoveredIndex].key] as number | null)}
                </span>
              </div>
            )}
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[10px] font-sans">
                Rata-Rata Nasional
              </span>
              <span className="font-bold text-slate-700 dark:text-slate-200 text-sm">
                {formatNumber(nationalAverages[dimensions[safeHoveredIndex].key])}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
