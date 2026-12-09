import React, { useState, useMemo, useEffect } from 'react';
import { useGRC } from '../context/GRCContext';
import { RadarChart } from './RadarChart';
import {
  calculateNormalizedPercentage,
  formatNumber,
  getDimensionMaxScore,
  isIndicatorTercapai,
  isValidNumericScore,
  recalculateSatkerScores,
} from '../utils/grcCalculations';
import { SatkerData } from '../types/mongrc';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  Edit3,
  Save,
  Lock,
  Loader2,
} from 'lucide-react';

type RawScoreKey =
  | 'ski'
  | 'spip'
  | 'mri'
  | 'iepk'
  | 'spipt'
  | 'wbkRb'
  | 'sakip'
  | 'nka'
  | 'ikpa'
  | 'ipAsn'
  | 'arsip'
  | 'pekppp';

export const SatkerDetailDrawer: React.FC = () => {
  const {
    satkers,
    activeIndicators,
    activeNormalizedIndicators,
    selectedSatkerNo,
    setSelectedSatkerNo,
    summaryStats,
    canEditSatker,
    appConfig,
    saveSatkerScores,
    selectedYear,
    selectedPeriod,
  } = useGRC();

  // Modal score editing state
  const [isEditingScores, setIsEditingScores] = useState(false);
  const [draftInputs, setDraftInputs] = useState<Record<RawScoreKey, string>>({} as Record<RawScoreKey, string>);
  const [isSaving, setIsSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const satker = useMemo(() => {
    return satkers.find((s) => s.no === selectedSatkerNo) || null;
  }, [satkers, selectedSatkerNo]);

  // Reset edit mode whenever switching satker or closing
  useEffect(() => {
    setIsEditingScores(false);
    setSaveFeedback(null);
  }, [selectedSatkerNo]);

  // Preview satker with live recalculated percentages & composite while editing
  const previewSatker = useMemo(() => {
    if (!satker) return null;
    if (!isEditingScores) return satker;

    const draft: SatkerData = { ...satker };
    for (const meta of activeIndicators) {
      const rawStr = (draftInputs[meta.key as RawScoreKey] ?? '').trim();
      const lower = rawStr.toLowerCase();
      if (rawStr === '' || lower === 'null' || rawStr === '-' || lower === 'n/a' || lower === 'na') {
        (draft as unknown as Record<string, unknown>)[meta.key] = null;
      } else {
        const num = Number(rawStr.replace(',', '.'));
        if (Number.isFinite(num)) {
          (draft as unknown as Record<string, unknown>)[meta.key] = num;
        }
      }
    }
    return recalculateSatkerScores(draft);
  }, [satker, isEditingScores, draftInputs, activeIndicators]);

  const rank = useMemo(() => {
    if (!satker) return 0;
    const sorted = [...satkers].sort((a, b) => {
      const hasA = isValidNumericScore(a.average);
      const hasB = isValidNumericScore(b.average);
      if (!hasA && !hasB) return a.no - b.no;
      if (!hasA) return 1;
      if (!hasB) return -1;
      return (b.average as number) - (a.average as number) || a.no - b.no;
    });
    const idx = sorted.findIndex((s) => s.no === satker.no);
    return idx !== -1 ? idx + 1 : 0;
  }, [satkers, satker]);

  if (!satker || !previewSatker) return null;

  const canModifyThisSatker = canEditSatker(satker);
  const isLocked = appConfig.spreadsheetEditLocked;

  const startEditingScores = () => {
    const initialDraft = {} as Record<RawScoreKey, string>;
    for (const meta of activeIndicators) {
      const val = satker[meta.key] as number | null;
      initialDraft[meta.key as RawScoreKey] = isValidNumericScore(val) ? String(val) : '';
    }
    setDraftInputs(initialDraft);
    setSaveFeedback(null);
    setIsEditingScores(true);
  };

  const handleSaveModalScores = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveFeedback(null);

    const parsedUpdates: Partial<Pick<SatkerData, RawScoreKey>> = {};
    for (const meta of activeIndicators) {
      const key = meta.key as RawScoreKey;
      const rawStr = (draftInputs[key] ?? '').trim();
      const lower = rawStr.toLowerCase();
      if (rawStr === '' || lower === 'null' || rawStr === '-' || lower === 'n/a' || lower === 'na') {
        parsedUpdates[key] = null;
      } else {
        const parsed = Number(rawStr.replace(',', '.'));
        if (!Number.isFinite(parsed) || parsed < 0) {
          setSaveFeedback({
            ok: false,
            text: `Nilai untuk indikator ${meta.label} harus berupa angka valid (>= 0) atau kosong/NULL.`,
          });
          return;
        }
        const maxAllowed = getDimensionMaxScore(meta);
        if (parsed > maxAllowed) {
          setSaveFeedback({
            ok: false,
            text: `Nilai untuk indikator ${meta.label} tidak boleh melebihi skor maksimal (${maxAllowed}).`,
          });
          return;
        }
        parsedUpdates[key] = parsed;
      }
    }

    setIsSaving(true);
    const res = await saveSatkerScores(satker.no, parsedUpdates);
    setIsSaving(false);

    if (res.success) {
      setIsEditingScores(false);
      setSaveFeedback({
        ok: true,
        text: `Pembaruan skor ${satker.satker} berhasil disimpan melalui Apps Script.`,
      });
      setTimeout(() => setSaveFeedback(null), 4000);
    } else {
      setSaveFeedback({
        ok: false,
        text: res.error || 'Gagal menyimpan pembaruan ke Google Apps Script.',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/45 dark:bg-black/65 backdrop-blur-[1px] flex justify-end">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800 animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="p-6 bg-gradient-to-br from-[#005759] via-[#003e41] to-slate-900 dark:from-[#004144] dark:via-slate-900 dark:to-slate-950 text-white shrink-0 border-b border-white/10 dark:border-slate-800">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1.5 text-[11px]">
                <span className="font-bold uppercase tracking-wider text-[#16AF97]">
                  {satker.category}
                </span>
                <span className="text-white/30">·</span>
                <span className="font-semibold text-white/85 tabular-nums">
                  {satker.evaluationPeriod || selectedPeriod} {satker.year || selectedYear}
                </span>
                <span className="text-white/30">·</span>
                <span className="text-white/80 tabular-nums">
                  Peringkat #{rank} dari {satkers.length} Satker
                </span>
              </div>
              <h2 className="text-xl font-extrabold tracking-tight text-white">
                {satker.satker}
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">{satker.unitKerja}</p>
            </div>

            <button
              onClick={() => setSelectedSatkerNo(null)}
              className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              aria-label="Tutup detail"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Score Ribbon */}
          <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-white/15 text-center font-mono">
            <div className="bg-white/10 backdrop-blur-xs p-2.5 rounded-lg border border-white/10">
              <span className="text-[10px] uppercase tracking-wider text-white/70 block font-sans">Skor Komposit</span>
              <span className="text-lg font-bold text-white tabular-nums">
                {formatNumber(previewSatker.average)}
              </span>
            </div>
            <div className="bg-white/10 backdrop-blur-xs p-2.5 rounded-lg border border-white/10">
              <span className="text-[10px] uppercase tracking-wider text-white/70 block font-sans">Rata-Rata Nasional</span>
              <span className="text-lg font-bold text-slate-200 tabular-nums">
                {formatNumber(summaryStats.nationalAverage)}
              </span>
            </div>
            <div className="bg-white/10 backdrop-blur-xs p-2.5 rounded-lg border border-white/10">
              <span className="text-[10px] uppercase tracking-wider text-white/70 block font-sans">Deviasi Benchmark</span>
              {isValidNumericScore(previewSatker.average) && isValidNumericScore(summaryStats.nationalAverage) ? (
                <span
                  className={`text-lg font-bold tabular-nums ${
                    previewSatker.average >= summaryStats.nationalAverage
                      ? 'text-[#43B178]'
                      : 'text-[#E4872D]'
                  }`}
                >
                  {previewSatker.average >= summaryStats.nationalAverage ? '+' : ''}
                  {formatNumber(previewSatker.average - summaryStats.nationalAverage)}
                </span>
              ) : (
                <span className="text-lg font-bold tabular-nums text-slate-300">-</span>
              )}
            </div>
          </div>
        </div>

        {/* Drawer Scrollable Content */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 space-y-6 custom-scrollbar">
          {/* PROFILE & RADAR ANALYSIS */}
          <div className="space-y-6 min-w-0">
              {/* Radar visualization */}
              <div className="bg-slate-50/70 dark:bg-slate-950/60 p-3 sm:p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 w-full min-w-0 flex justify-center overflow-hidden">
                <RadarChart
                  primarySatker={previewSatker}
                  nationalAverages={summaryStats.pAverages}
                  activeNormalizedIndicators={activeNormalizedIndicators}
                  size={380}
                />
              </div>

              {/* Complete Metric Breakdown Table + Single-Satker Edit Form */}
              <form onSubmit={handleSaveModalScores} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Rincian {activeIndicators.length} Indikator Kinerja GRC
                  </h4>

                  {canModifyThisSatker && !isEditingScores && (
                    isLocked ? (
                      <span
                        title="Mode edit spreadsheet sedang terkunci. Admin dapat membuka kunci dari menu Spreadsheet."
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E4872D]/12 dark:bg-[#E4872D]/15 border border-[#E4872D]/30 text-[11px] font-medium text-[#9e4f07] dark:text-[#E4872D]"
                      >
                        <Lock className="w-3 h-3" />
                        <span>Edit Terkunci</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={startEditingScores}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#007376] hover:bg-[#005d60] dark:bg-[#007376] dark:hover:bg-[#06B3BC] dark:hover:text-slate-950 text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit Skor</span>
                      </button>
                    )
                  )}
                </div>

                {saveFeedback && (
                  <div
                    className={`p-3 rounded-lg border text-xs flex items-start justify-between gap-2 ${
                      saveFeedback.ok
                        ? 'bg-[#43B178]/10 dark:bg-[#43B178]/15 border-[#43B178]/30 text-[#1b6e43] dark:text-[#43B178]'
                        : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {saveFeedback.ok ? (
                        <CheckCircle2 className="w-4 h-4 text-[#1f7a4c] dark:text-[#43B178] shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      )}
                      <span>{saveFeedback.text}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSaveFeedback(null)}
                      className="hover:underline shrink-0 cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>
                )}

                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden text-xs">
                  <table className="w-full text-left border-collapse border-spacing-0 [&_th]:border [&_th]:border-slate-200/80 dark:[&_th]:border-slate-700/80 [&_td]:border [&_td]:border-slate-200/80 dark:[&_td]:border-slate-700/80">
                    <thead className="bg-slate-50 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 font-semibold text-[11px]">
                      <tr>
                        <th className="py-1.5 px-2">Indikator</th>
                        <th className="py-1.5 px-2 text-center">Skor Riil</th>
                        <th className="py-1.5 px-2 text-center">Target</th>
                        <th className="py-1.5 px-2 text-center">Status</th>
                        <th
                          className="py-1.5 px-2 text-right"
                          title="Read-Only: Dihitung otomatis dari (Skor Riil ÷ Skor Maksimal Dimensi) × 100%"
                        >
                          Skor (<span className="font-mono tabular-nums">0-100</span>) · RO
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeIndicators.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="py-6 px-3 text-center text-slate-500 dark:text-slate-400"
                          >
                            Belum ada indikator yang memiliki nilai pada periode evaluasi ini.
                          </td>
                        </tr>
                      ) : (
                        activeIndicators.map((m) => {
                          const rawVal = previewSatker[m.key] as number | null;
                          const isNullVal = !isValidNumericScore(rawVal);
                          const maxScore = getDimensionMaxScore(m);
                          const reached = isIndicatorTercapai(m, rawVal);
                          const pVal = m.pKey !== null ? calculateNormalizedPercentage(m, rawVal) : null;

                          return (
                            <tr key={m.key} className="hover:bg-[#16AF97]/5 dark:hover:bg-slate-800/50">
                              <td className="py-1 px-2">
                                <div className="font-bold text-slate-900 dark:text-slate-100">{m.label}</div>
                                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                  {m.fullName} (maks. <span className="font-mono tabular-nums">{maxScore}</span>)
                                </div>
                              </td>
                              <td
                                className={`py-1 px-2 text-center font-mono tabular-nums font-semibold ${
                                  isNullVal && !isEditingScores
                                    ? 'text-slate-400 dark:text-slate-500 font-normal'
                                    : 'text-slate-800 dark:text-slate-200'
                                }`}
                              >
                                {isEditingScores ? (
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={draftInputs[m.key as RawScoreKey] ?? ''}
                                    onChange={(e) =>
                                      setDraftInputs((prev) => ({
                                        ...prev,
                                        [m.key]: e.target.value,
                                      }))
                                    }
                                    placeholder="-"
                                    className="w-20 px-1.5 py-0.5 text-center font-mono tabular-nums text-xs bg-white dark:bg-slate-800 border border-[#06B3BC] rounded-sm text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#007376] dark:focus:ring-[#06B3BC]"
                                  />
                                ) : (
                                  formatNumber(rawVal)
                                )}
                              </td>
                              <td className="py-1 px-2 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                {m.threshold}
                              </td>
                              <td className="py-1 px-2 text-center">
                                {isNullVal ? (
                                  <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">-</span>
                                ) : reached ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1f7a4c] dark:text-[#43B178]">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-[#1f7a4c] dark:text-[#43B178]" />
                                    Tercapai
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9e4f07] dark:text-[#E4872D]">
                                    <AlertTriangle className="w-3.5 h-3.5 text-[#b35b0a] dark:text-[#E4872D]" />
                                    Belum
                                  </span>
                                )}
                              </td>
                              <td
                                aria-readonly="true"
                                className={`py-1 px-2 text-right font-mono tabular-nums font-bold bg-slate-50/40 dark:bg-slate-800/30 select-none ${
                                  pVal === null
                                    ? 'text-slate-400 dark:text-slate-500 font-normal'
                                    : 'text-slate-800 dark:text-slate-100'
                                }`}
                              >
                                {formatNumber(pVal)}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {isEditingScores && (
                  <div className="p-4 rounded-xl bg-[#007376]/6 dark:bg-[#06B3BC]/10 border border-[#007376]/20 dark:border-[#06B3BC]/25 space-y-3">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => {
                          setIsEditingScores(false);
                          setSaveFeedback(null);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={isSaving}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#007376] hover:bg-[#005d60] dark:bg-[#007376] dark:hover:bg-[#16AF97] dark:hover:text-slate-950 text-white font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        {isSaving ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        <span>{isSaving ? 'Menyimpan...' : 'Simpan ke Spreadsheet'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </form>
          </div>
        </div>
      </div>
    </div>
  );
};
