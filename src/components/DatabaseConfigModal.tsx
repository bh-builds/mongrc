import React, { useState, useEffect } from 'react';
import { useGRC } from '../context/GRCContext';
import {
  APPS_SCRIPT_DO_POST_TEMPLATE,
  DEFAULT_APP_CONFIG,
  DEFAULT_APPS_SCRIPT_URL,
} from '../services/googleSheetsService';
import {
  Database,
  X,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Unlock,
  Settings,
  Users,
  BarChart3,
  Link2,
  Copy,
  Check,
  RotateCcw,
  RefreshCw,
} from 'lucide-react';

export const DatabaseConfigModal: React.FC = () => {
  const {
    isDatabaseModalOpen,
    setIsDatabaseModalOpen,
    isAuthenticated,
    isSheetsLive,
    isSatkerSheetLive,
    satkerMasters,
    isSyncingDb,
    lastSyncedAt,
    dbSyncError,
    doPostMissing,
    clearDbSyncError,
    appConfig,
    updateAppConfiguration,
    isConfigSheetLive,
    configSheetUnsupported,
    appsScriptUrl,
    updateAppsScriptUrl,
    resetAppsScriptUrlToDefault,
    refreshFromSpreadsheet,
    satkers,
    users,
    currentUser,
  } = useGRC();

  const [appTitle, setAppTitle] = useState(appConfig.appTitle);
  const [evaluationYear, setEvaluationYear] = useState(
    appConfig.evaluationYear || DEFAULT_APP_CONFIG.evaluationYear || ''
  );
  const [evaluationPeriod, setEvaluationPeriod] = useState(
    appConfig.evaluationPeriod || DEFAULT_APP_CONFIG.evaluationPeriod
  );
  const [editLocked, setEditLocked] = useState(appConfig.spreadsheetEditLocked);
  const [appsScriptUrlInput, setAppsScriptUrlInput] = useState(appsScriptUrl);
  const [savedNotice, setSavedNotice] = useState<{ syncedToSheet: boolean; text: string } | null>(null);
  const [actionNotice, setActionNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [showTemplate, setShowTemplate] = useState(false);
  const [showConfigTemplate, setShowConfigTemplate] = useState(false);
  const [copiedTemplate, setCopiedTemplate] = useState(false);

  const isAdmin = currentUser?.role === 'Admin';

  useEffect(() => {
    if (isDatabaseModalOpen) {
      setAppTitle(appConfig.appTitle);
      setEvaluationYear(appConfig.evaluationYear || DEFAULT_APP_CONFIG.evaluationYear || '');
      setEvaluationPeriod(appConfig.evaluationPeriod || DEFAULT_APP_CONFIG.evaluationPeriod);
      setEditLocked(appConfig.spreadsheetEditLocked);
      setAppsScriptUrlInput(appsScriptUrl);
      setSavedNotice(null);
      setActionNotice(null);
    }
  }, [isDatabaseModalOpen, appConfig, appsScriptUrl]);

  if (!isDatabaseModalOpen) return null;

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await updateAppConfiguration({
      appTitle: appTitle.trim() || DEFAULT_APP_CONFIG.appTitle,
      evaluationYear: evaluationYear.trim() || DEFAULT_APP_CONFIG.evaluationYear,
      evaluationPeriod: evaluationPeriod.trim() || DEFAULT_APP_CONFIG.evaluationPeriod,
      spreadsheetEditLocked: editLocked,
    });
    if (res.success) {
      setSavedNotice({
        syncedToSheet: res.syncedToSheet,
        text: res.syncedToSheet
          ? 'Konfigurasi sistem berhasil disimpan ke tab Configuration melalui Apps Script.'
          : 'Konfigurasi tersimpan lokal di browser.',
      });
      setTimeout(() => setSavedNotice(null), 4000);
    }
  };

  const handleSaveUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionNotice(null);
    const res = await updateAppsScriptUrl(appsScriptUrlInput);
    if (res.success) {
      setActionNotice({
        ok: true,
        text: 'Endpoint Google Apps Script berhasil disimpan dan data telah dimuat ulang.',
      });
    } else if (res.error) {
      setActionNotice({ ok: false, text: res.error });
    }
  };

  const handleResetUrl = async () => {
    setActionNotice(null);
    const res = await resetAppsScriptUrlToDefault();
    setAppsScriptUrlInput(DEFAULT_APPS_SCRIPT_URL);
    if (res.success) {
      setActionNotice({
        ok: true,
        text: 'Endpoint Google Apps Script dikembalikan ke URL default dan data telah dimuat ulang.',
      });
    } else if (res.error) {
      setActionNotice({ ok: false, text: res.error });
    }
  };

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_DO_POST_TEMPLATE);
      setCopiedTemplate(true);
      setTimeout(() => setCopiedTemplate(false), 2500);
    } catch {
      // ignore clipboard failure
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 dark:bg-black/75 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-[#16AF97]/15 dark:bg-[#16AF97]/20 text-[#007376] dark:text-[#16AF97] rounded-xl">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
                Koneksi Google Apps Script &amp; Konfigurasi
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sinkronisasi data MonGRC melalui Google Apps Script Web App
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsDatabaseModalOpen(false)}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 custom-scrollbar text-xs">
          {/* Google Apps Script Connection Status */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${
                    isSheetsLive ? 'text-[#1f7a4c] dark:text-[#43B178]' : 'text-[#E4872D]'
                  }`}
                />
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {isAdmin
                      ? 'Admin Aktif (Apps Script)'
                      : isAuthenticated
                      ? `Terautentikasi (${currentUser?.role})`
                      : isSheetsLive
                      ? 'Terhubung ke Google Apps Script (Read-Only)'
                      : isSyncingDb
                      ? 'Menghubungkan ke Google Apps Script...'
                      : 'Koneksi Google Apps Script Terputus'}
                  </span>
                  <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">·</span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 break-words min-w-0 tabular-nums">
                    {isAuthenticated && (
                      <>
                        Login:{' '}
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {currentUser?.username}
                        </span>
                      </>
                    )}
                    {!isAuthenticated && <span>{satkers.length} Satker termuat</span>}
                    {lastSyncedAt && <span> · Sinkron: {lastSyncedAt}</span>}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={isSyncingDb}
                onClick={() => void refreshFromSpreadsheet()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#06B3BC]/60 hover:text-[#007376] dark:hover:text-[#06B3BC] text-slate-700 dark:text-slate-200 font-semibold shrink-0 cursor-pointer disabled:opacity-50 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingDb ? 'animate-spin text-[#16AF97]' : ''}`} />
                <span>Muat Ulang</span>
              </button>
            </div>

            {actionNotice && (
              <div
                className={`p-3 rounded-lg border flex items-start justify-between gap-2 ${
                  actionNotice.ok
                    ? 'bg-[#43B178]/10 dark:bg-[#43B178]/15 border-[#43B178]/30 text-[#1b6e43] dark:text-[#43B178]'
                    : 'bg-[#E4872D]/10 dark:bg-[#E4872D]/15 border-[#E4872D]/30 text-[#9e4f07] dark:text-[#E4872D]'
                }`}
              >
                <span>{actionNotice.text}</span>
                <button
                  type="button"
                  onClick={() => setActionNotice(null)}
                  className="hover:underline shrink-0 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            )}

            {dbSyncError && (
              <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    <span>{dbSyncError}</span>
                  </div>
                  <button
                    onClick={clearDbSyncError}
                    className="text-rose-600 dark:text-rose-300 hover:underline shrink-0 cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
                {doPostMissing && isAdmin && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowTemplate((prev) => !prev)}
                      className="text-[11px] font-semibold underline cursor-pointer"
                    >
                      {showTemplate
                        ? 'Sembunyikan contoh fungsi doPost(e)'
                        : 'Lihat contoh fungsi doPost(e) untuk Apps Script'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {showTemplate && isAdmin && (
              <div className="p-3 rounded-lg bg-slate-900 text-slate-100 border border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#16AF97]">
                    Contoh handler doPost(e) pada Google Apps Script
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyTemplate()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer"
                  >
                    {copiedTemplate ? (
                      <Check className="w-3 h-3 text-[#43B178]" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedTemplate ? 'Disalin' : 'Salin Kode'}</span>
                  </button>
                </div>
                <pre className="text-[10px] font-mono overflow-x-auto max-h-44 leading-relaxed text-slate-300">
                  {APPS_SCRIPT_DO_POST_TEMPLATE}
                </pre>
              </div>
            )}

            {/* Live Collection Summary */}
            <div className={`grid grid-cols-1 ${isAdmin ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-2 pt-1`}>
              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">
                  <BarChart3 className="w-3.5 h-3.5 text-[#007376] dark:text-[#06B3BC]" />
                  <span>Sheet Data</span>
                </div>
                <div className="mt-1 font-mono tabular-nums font-bold text-sm text-slate-900 dark:text-slate-100">
                  {satkers.length} Baris
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">
                  <Database className="w-3.5 h-3.5 text-[#16AF97]" />
                  <span>Master Satker</span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="font-mono tabular-nums font-bold text-sm text-slate-900 dark:text-slate-100">
                    {satkerMasters.length} Unit
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    {isSatkerSheetLive ? 'Live' : 'Cache'}
                  </span>
                </div>
              </div>
              {isAdmin && (
                <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">
                    <Users className="w-3.5 h-3.5 text-[#1f7a4c] dark:text-[#43B178]" />
                    <span>Akun Pengguna</span>
                  </div>
                  <div className="mt-1 font-mono tabular-nums font-bold text-sm text-slate-900 dark:text-slate-100">
                    {users.length} Akun
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Apps Script Endpoint Configuration (Admin only) */}
          {isAdmin && (
            <form
              onSubmit={handleSaveUrl}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 text-xs">
                  <Link2 className="w-4 h-4 text-[#007376] dark:text-[#16AF97]" />
                  <span>Endpoint Web App Google Apps Script</span>
                </h4>
                <button
                  type="button"
                  onClick={() => void handleResetUrl()}
                  disabled={isSyncingDb}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-[#007376] dark:text-slate-400 dark:hover:text-[#06B3BC] cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset URL Default</span>
                </button>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  required
                  value={appsScriptUrlInput}
                  onChange={(e) => setAppsScriptUrlInput(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="flex-1 px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#007376] dark:focus:ring-[#06B3BC]"
                />
                <button
                  type="submit"
                  disabled={isSyncingDb}
                  className="px-3.5 py-2 rounded-lg bg-[#007376] hover:bg-[#005d60] dark:bg-[#007376] dark:hover:bg-[#16AF97] dark:hover:text-slate-950 text-white font-semibold transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
                >
                  Terapkan Endpoint
                </button>
              </div>
            </form>
          )}

          {/* System Configuration Form */}
          <form onSubmit={handleSaveConfig} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 text-sm">
                  <Settings className="w-4 h-4 text-[#007376] dark:text-[#06B3BC]" />
                  <span>Pengaturan Sistem</span>
                </h4>
                {isConfigSheetLive ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#43B178]/12 dark:bg-[#43B178]/15 text-[#1b6e43] dark:text-[#43B178] border border-[#43B178]/30">
                    Tab Configuration Live
                  </span>
                ) : configSheetUnsupported ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#E4872D]/12 dark:bg-[#E4872D]/15 text-[#9e4f07] dark:text-[#E4872D] border border-[#E4872D]/30">
                    Lokal · Perlu Update code.gs
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                {configSheetUnsupported && isAdmin && (
                  <button
                    type="button"
                    onClick={() => setShowConfigTemplate((prev) => !prev)}
                    className="text-[11px] font-semibold text-[#007376] dark:text-[#06B3BC] hover:underline cursor-pointer"
                  >
                    {showConfigTemplate ? 'Tutup Kode code.gs' : 'Lihat Update code.gs'}
                  </button>
                )}
                {!isAdmin && (
                  <span className="text-[11px] text-[#9e4f07] dark:text-[#E4872D] font-medium">
                    Hanya Admin yang dapat mengubah konfigurasi
                  </span>
                )}
              </div>
            </div>

            {showConfigTemplate && isAdmin && (
              <div className="p-3 rounded-lg bg-slate-900 text-slate-100 border border-slate-700 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#16AF97]">
                    Kode Google Apps Script (mendukung Satker, Data, Users &amp; Configuration)
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyTemplate()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer shrink-0"
                  >
                    {copiedTemplate ? (
                      <Check className="w-3 h-3 text-[#43B178]" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedTemplate ? 'Disalin' : 'Salin Kode'}</span>
                  </button>
                </div>
                <pre className="text-[10px] font-mono overflow-x-auto max-h-44 leading-relaxed text-slate-300">
                  {APPS_SCRIPT_DO_POST_TEMPLATE}
                </pre>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Judul Aplikasi
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={appTitle}
                  onChange={(e) => setAppTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 disabled:opacity-60 focus:outline-hidden focus:ring-2 focus:ring-[#007376] dark:focus:ring-[#06B3BC]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tahun
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={evaluationYear}
                    onChange={(e) => setEvaluationYear(e.target.value)}
                    placeholder={DEFAULT_APP_CONFIG.evaluationYear}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 disabled:opacity-60 font-mono tabular-nums focus:outline-hidden focus:ring-2 focus:ring-[#007376] dark:focus:ring-[#06B3BC]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Periode
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={evaluationPeriod}
                    onChange={(e) => setEvaluationPeriod(e.target.value)}
                    placeholder={DEFAULT_APP_CONFIG.evaluationPeriod}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 disabled:opacity-60 font-mono focus:outline-hidden focus:ring-2 focus:ring-[#007376] dark:focus:ring-[#06B3BC]"
                  />
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {editLocked ? (
                  <Lock className="w-4 h-4 text-[#E4872D] shrink-0" />
                ) : (
                  <Unlock className="w-4 h-4 text-[#1f7a4c] dark:text-[#43B178] shrink-0" />
                )}
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    Kunci Pengeditan Grid Spreadsheet
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Mencegah pengeditan langsung pada tabel skor oleh operator.
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={!isAdmin}
                onClick={() => setEditLocked((prev) => !prev)}
                className={`px-3 py-1.5 rounded-lg font-semibold border transition-colors shrink-0 ${
                  editLocked
                    ? 'bg-[#E4872D]/12 dark:bg-[#E4872D]/15 text-[#9e4f07] dark:text-[#E4872D] border-[#E4872D]/35'
                    : 'bg-[#43B178]/12 dark:bg-[#43B178]/15 text-[#1b6e43] dark:text-[#43B178] border-[#43B178]/35'
                } disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed`}
              >
                {editLocked ? 'Terkunci (Hanya-Baca)' : 'Terbuka (Bisa Edit)'}
              </button>
            </div>

            {savedNotice && (
              <div
                className={`p-2.5 rounded-lg border flex items-center gap-2 ${
                  savedNotice.syncedToSheet
                    ? 'bg-[#43B178]/10 dark:bg-[#43B178]/15 border-[#43B178]/30 text-[#1b6e43] dark:text-[#43B178]'
                    : 'bg-[#E4872D]/10 dark:bg-[#E4872D]/15 border-[#E4872D]/30 text-[#9e4f07] dark:text-[#E4872D]'
                }`}
              >
                {savedNotice.syncedToSheet ? (
                  <CheckCircle2 className="w-4 h-4 text-[#1f7a4c] dark:text-[#43B178] shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-[#b35b0a] dark:text-[#E4872D] shrink-0" />
                )}
                <span>{savedNotice.text}</span>
              </div>
            )}

            {isAdmin && (
              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={isSyncingDb}
                  className="px-4 py-2 rounded-lg bg-[#007376] hover:bg-[#005d60] dark:bg-[#007376] dark:hover:bg-[#06B3BC] dark:hover:text-slate-950 text-white font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  Simpan Konfigurasi
                </button>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};
