import React, { useEffect, useRef, useState } from 'react';
import { useGRC } from '../context/GRCContext';
import { 
  ChevronDown,
  Users,
  LogOut,
  LogIn,
  Building2,
  Sun,
  Moon,
  Database,
  Lock,
  Unlock,
  LayoutDashboard,
  Grid3X3,
  Table2,
  Check,
  Menu,
  X,
  TrendingUp
} from 'lucide-react';

interface HeaderProps {
  onOpenImportModal?: () => void;
  onOpenLoginModal?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenLoginModal }) => {
  const { 
    currentUser, 
    logout,
    activeTab, 
    setActiveTab, 
    theme,
    toggleTheme,
    isSheetsLive,
    isSyncingDb,
    setIsDatabaseModalOpen,
    appConfig,
    setSpreadsheetEditLocked,
    selectedYear,
    setSelectedYear,
    selectedPeriod,
    setSelectedPeriod,
    availableYears,
    availablePeriodsForYear,
  } = useGRC();

  const isAdmin = currentUser?.role === 'Admin';
  const isEditLocked = appConfig.spreadsheetEditLocked;

  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  const userDropdownRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (showUserDropdown && userDropdownRef.current && !userDropdownRef.current.contains(target)) {
        setShowUserDropdown(false);
      }
      if (showMobileMenu && mobileMenuRef.current && !mobileMenuRef.current.contains(target)) {
        setShowMobileMenu(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowUserDropdown(false);
        setShowMobileMenu(false);
      }
    };

    const handleResize = () => {
      if (window.innerWidth >= 1024 && showMobileMenu) {
        setShowMobileMenu(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [showUserDropdown, showMobileMenu]);

  const handleLogout = () => {
    setShowUserDropdown(false);
    setShowMobileMenu(false);
    logout();
  };

  const handleSelectTab = (tab: 'executive' | 'heatmap' | 'spreadsheet' | 'tren' | 'users') => {
    setActiveTab(tab);
    setShowMobileMenu(false);
  };

  const handleOpenLogin = () => {
    setShowMobileMenu(false);
    if (onOpenLoginModal) {
      onOpenLoginModal();
    } else {
      setIsDatabaseModalOpen(true);
    }
  };

  const periodOptions =
    availablePeriodsForYear.length > 0
      ? availablePeriodsForYear
      : [selectedPeriod || appConfig.evaluationPeriod];
  const yearOptions =
    availableYears.length > 0
      ? availableYears
      : [selectedYear || appConfig.evaluationYear];

  const navItems: Array<{
    key: 'executive' | 'heatmap' | 'spreadsheet' | 'tren' | 'users';
    label: string;
    icon: React.ReactNode;
  }> = [
    { key: 'executive', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
    { key: 'heatmap', label: 'Heatmap', icon: <Grid3X3 className="w-4 h-4 shrink-0" /> },
    { key: 'spreadsheet', label: 'Spreadsheet', icon: <Table2 className="w-4 h-4 shrink-0" /> },
    { key: 'tren', label: 'Tren', icon: <TrendingUp className="w-4 h-4 shrink-0" /> },
    { key: 'users', label: 'Pengguna', icon: <Users className="w-4 h-4 shrink-0" /> },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t-2 border-t-[#007376] dark:border-t-[#06B3BC] border-b border-b-slate-200/90 dark:border-b-slate-800 transition-colors duration-150">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-2 sm:gap-4 h-16 min-w-0">
          {/* Zone 1: Wordmark with official logo + active Periode - Tahun selector */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink">
            <div
              className="flex items-center gap-2 sm:gap-2.5 shrink-0 cursor-pointer group"
              onClick={() => handleSelectTab('executive')}
            >
              <img 
                src="./assets/aistudio/favicon_f44d1301.png" 
                alt="Logo MonGRC Kemenkes" 
                className="w-8 h-8 sm:w-9 sm:h-9 object-contain shrink-0 transition-transform duration-150 group-hover:scale-105" 
              />
              <div>
                <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap block leading-none">
                  Mon<span className="text-[#007376] dark:text-[#06B3BC]">GRC</span>
                </span>
                <span className="text-[10px] font-semibold tracking-wider text-slate-500 dark:text-slate-400 whitespace-nowrap block leading-tight mt-0.5">
                  Ditjen P2
                </span>
              </div>
            </div>

            <div
              className="flex items-center border-l border-slate-200 dark:border-slate-700 pl-2 sm:pl-3 min-w-0 shrink"
              title="Tahun dan Periode Evaluasi Aktif"
            >
              <div className="inline-flex items-center gap-0.5 sm:gap-1 px-2 sm:px-2.5 py-1 rounded-lg bg-[#007376]/8 text-[#007376] border border-[#007376]/20 dark:bg-[#06B3BC]/12 dark:text-[#06B3BC] dark:border-[#06B3BC]/30 text-[11px] sm:text-xs font-semibold whitespace-nowrap max-w-[148px] sm:max-w-none overflow-hidden">
                <select
                  aria-label="Pilih Tahun Evaluasi"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="bg-transparent text-inherit font-semibold focus:outline-hidden cursor-pointer pr-0.5 tabular-nums shrink-0 dark:[color-scheme:dark]"
                >
                  {yearOptions.map((year) => (
                    <option key={year} value={year} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                      {year}
                    </option>
                  ))}
                </select>
                <span className="opacity-50 shrink-0">-</span>
                <select
                  aria-label="Pilih Periode Evaluasi"
                  value={selectedPeriod}
                  onChange={(e) => setSelectedPeriod(e.target.value)}
                  className="bg-transparent text-inherit font-semibold focus:outline-hidden cursor-pointer min-w-0 truncate dark:[color-scheme:dark]"
                >
                  {periodOptions.map((period) => (
                    <option key={period} value={period} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                      {period}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Zone 2: Desktop Navigation Links (>= 1024px) */}
          <nav className="hidden lg:flex items-center gap-1 text-sm font-medium">
            <button
              onClick={() => setActiveTab('executive')}
              className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'executive'
                  ? 'bg-[#007376]/10 dark:bg-[#06B3BC]/15 text-[#007376] dark:text-[#06B3BC] font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#007376] dark:hover:text-[#06B3BC] hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
              }`}
            >
              Dashboard
            </button>
            <button
              onClick={() => setActiveTab('heatmap')}
              className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'heatmap'
                  ? 'bg-[#007376]/10 dark:bg-[#06B3BC]/15 text-[#007376] dark:text-[#06B3BC] font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#007376] dark:hover:text-[#06B3BC] hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
              }`}
            >
              Heatmap
            </button>
            <button
              onClick={() => setActiveTab('spreadsheet')}
              className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'spreadsheet'
                  ? 'bg-[#007376]/10 dark:bg-[#06B3BC]/15 text-[#007376] dark:text-[#06B3BC] font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#007376] dark:hover:text-[#06B3BC] hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
              }`}
            >
              Spreadsheet
            </button>
            <button
              onClick={() => setActiveTab('tren')}
              className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'tren'
                  ? 'bg-[#007376]/10 dark:bg-[#06B3BC]/15 text-[#007376] dark:text-[#06B3BC] font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#007376] dark:hover:text-[#06B3BC] hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
              }`}
            >
              Tren
            </button>
            <button
              onClick={() => setActiveTab('users')}
              className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'users'
                  ? 'bg-[#007376]/10 dark:bg-[#06B3BC]/15 text-[#007376] dark:text-[#06B3BC] font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#007376] dark:hover:text-[#06B3BC] hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Pengguna</span>
            </button>
          </nav>

          {/* Zone 3 (Desktop >= 1024px): Theme Toggle + Actions & Active User / Login */}
          <div className="hidden lg:flex items-center gap-2 min-w-0 shrink">
            {/* Light / Dark Mode Toggle Button */}
            <button
              type="button"
              onClick={toggleTheme}
              role="switch"
              aria-checked={theme === 'dark'}
              aria-label={theme === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
              title={theme === 'dark' ? 'Mode Gelap aktif — Klik untuk Mode Terang' : 'Mode Terang aktif — Klik untuk Mode Gelap'}
              className="inline-flex items-center gap-0.5 p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:border-[#06B3BC]/50 dark:hover:border-[#06B3BC]/50 transition-colors shrink-0 cursor-pointer"
            >
              <span
                className={`p-1 rounded-md transition-all ${
                  theme === 'light'
                    ? 'bg-white text-[#E4872D] shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
              </span>
              <span
                className={`p-1 rounded-md transition-all ${
                  theme === 'dark'
                    ? 'bg-slate-900 text-[#06B3BC] shadow-xs'
                    : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
              </span>
            </button>

            {/* Spreadsheet Edit Lock & Apps Script Status */}
            <div className="flex items-center gap-1.5 mr-0.5">
              <button
                type="button"
                disabled={!isAdmin}
                onClick={() => setSpreadsheetEditLocked(!isEditLocked)}
                title={
                  isAdmin
                    ? isEditLocked
                      ? 'Spreadsheet terkunci (Hanya-Baca). Klik untuk membuka mode edit.'
                      : 'Mode edit terbuka. Klik untuk mengunci spreadsheet.'
                    : `Status pengeditan: ${isEditLocked ? 'Terkunci' : 'Terbuka'} (Khusus Admin)`
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  isAdmin
                    ? isEditLocked
                      ? 'bg-[#E4872D]/10 dark:bg-[#E4872D]/15 text-[#9c5008] dark:text-[#E4872D] border-[#E4872D]/35 hover:bg-[#E4872D]/20 cursor-pointer'
                      : 'bg-[#43B178]/10 dark:bg-[#43B178]/15 text-[#1b6e43] dark:text-[#43B178] border-[#43B178]/35 hover:bg-[#43B178]/20 cursor-pointer'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-700 cursor-not-allowed opacity-80'
                }`}
              >
                {isEditLocked ? (
                  <Lock className={`w-3.5 h-3.5 shrink-0 ${isAdmin ? 'text-[#E4872D]' : 'text-slate-400 dark:text-slate-500'}`} />
                ) : (
                  <Unlock className={`w-3.5 h-3.5 shrink-0 ${isAdmin ? 'text-[#1b6e43] dark:text-[#43B178]' : 'text-slate-400 dark:text-slate-500'}`} />
                )}
                <span>{isEditLocked ? 'Terkunci' : 'Terbuka'}</span>
              </button>

              <button
                onClick={() => setIsDatabaseModalOpen(true)}
                title={
                  isSheetsLive
                    ? 'Terhubung ke Google Apps Script — Klik untuk konfigurasi & sinkronisasi'
                    : 'Status & Konfigurasi Google Apps Script'
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSheetsLive
                    ? 'bg-[#16AF97]/10 dark:bg-[#16AF97]/15 text-[#007376] dark:text-[#16AF97] border-[#16AF97]/30 hover:bg-[#16AF97]/20'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                <Database
                  className={`w-3.5 h-3.5 ${
                    isSheetsLive
                      ? 'text-[#007376] dark:text-[#16AF97]'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                />
                <span className="hidden xl:inline">
                  {isSheetsLive ? 'Online' : isSyncingDb ? 'Menghubungkan...' : 'Offline'}
                </span>
                <span
                  className={`w-2 h-2 rounded-full ${
                    isSyncingDb
                      ? 'bg-[#E4872D] animate-pulse'
                      : isSheetsLive
                      ? 'bg-[#43B178]'
                      : 'bg-slate-300 dark:bg-slate-600'
                  }`}
                />
              </button>
            </div>

            {/* User Account / Profile Dropdown (Show compact Sign-In CTA for Public Viewer) */}
            {currentUser && currentUser.role !== 'Viewer' ? (
              <div ref={userDropdownRef} className="relative min-w-0 shrink max-w-full">
                <button
                  onClick={() => setShowUserDropdown(prev => !prev)}
                  className="flex items-center gap-2 p-1.5 pr-2.5 w-full max-w-full min-w-0 overflow-hidden text-left rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/90 hover:border-[#06B3BC]/50 hover:bg-slate-100 dark:hover:bg-slate-700/80 transition-colors cursor-pointer"
                  title="Menu Profil & Manajemen Akun"
                >
                  <div className={`w-7 h-7 rounded-full text-white flex items-center justify-center text-xs font-semibold shrink-0 ${
                    currentUser.role === 'Admin' ? 'bg-[#007376]' :
                    currentUser.role === 'Auditor' ? 'bg-[#E4872D]' :
                    'bg-[#16AF97]'
                  }`}>
                    {currentUser.avatarInitials}
                  </div>
                  <div className="text-left min-w-0 flex-1 overflow-hidden">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-tight truncate max-w-[125px]">
                      {currentUser.name}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1 min-w-0 overflow-hidden">
                      <span className="font-semibold text-[#007376] dark:text-[#06B3BC] shrink-0">{currentUser.role}</span>
                      <span className="shrink-0">·</span>
                      <span className="truncate min-w-0 flex-1 max-w-[90px]">{currentUser.assignedSatker || currentUser.agency}</span>
                    </div>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                </button>

                {/* Desktop Dropdown Menu */}
                {showUserDropdown && (
                  <div 
                    className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-2 z-50 animate-in fade-in duration-100"
                    onMouseLeave={() => setShowUserDropdown(false)}
                  >
                    {/* User Profile Card */}
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60">
                      <div className="flex items-center gap-2.5">
                        <div className={`w-9 h-9 rounded-full text-white flex items-center justify-center text-xs font-bold shrink-0 ${
                          currentUser.role === 'Admin' ? 'bg-[#007376]' :
                          currentUser.role === 'Auditor' ? 'bg-[#E4872D]' :
                          'bg-[#16AF97]'
                        }`}>
                          {currentUser.avatarInitials}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {currentUser.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                            NIP: {currentUser.nip}
                          </div>
                          <div className="text-[10px] text-[#007376] dark:text-[#06B3BC] font-semibold mt-0.5">
                            {currentUser.agency}
                          </div>
                        </div>
                      </div>

                      {currentUser.assignedSatker && (
                        <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-700 text-[11px] flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                          <Building2 className="w-3.5 h-3.5 text-[#007376] dark:text-[#16AF97] shrink-0" />
                          <span>Unit Ditugaskan: <strong>{currentUser.assignedSatker}</strong></span>
                        </div>
                      )}
                    </div>

                    {/* Manage Users Link & Apps Script Config */}
                    <div className="px-2 py-1.5 border-b border-slate-100 dark:border-slate-800 space-y-0.5">
                      <button
                        onClick={() => {
                          setActiveTab('users');
                          setShowUserDropdown(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#007376]/8 dark:hover:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 font-medium flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <Users className="w-4 h-4 text-[#007376] dark:text-[#06B3BC]" />
                        <span>Manajemen Akun</span>
                      </button>
                      <button
                        onClick={() => {
                          setIsDatabaseModalOpen(true);
                          setShowUserDropdown(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#007376]/8 dark:hover:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 font-medium flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <Database className="w-4 h-4 text-[#16AF97]" />
                          <span>Apps Script &amp; Config</span>
                        </span>
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isSheetsLive ? 'bg-[#43B178]' : 'bg-slate-300 dark:bg-slate-600'
                          }`}
                        />
                      </button>
                    </div>

                    {/* Logout Button */}
                    <div className="pt-1 px-2">
                      <button
                        onClick={handleLogout}
                        className="w-full text-left px-3 py-2 rounded-lg text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Keluar dari Akun (Logout)</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={handleOpenLogin}
                title="Masuk dengan Username atau Email Satker / Admin"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#007376] hover:bg-[#005d60] dark:bg-[#007376] dark:hover:bg-[#06B3BC] dark:hover:text-slate-950 rounded-lg shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Masuk</span>
              </button>
            )}
          </div>

          {/* Zone 3 (Tablet & Mobile < 1024px): Hamburger Menu Trigger & Compact Popover */}
          <div ref={mobileMenuRef} className="relative flex lg:hidden items-center shrink-0">
            <button
              type="button"
              onClick={() => setShowMobileMenu(prev => !prev)}
              aria-expanded={showMobileMenu}
              aria-haspopup="menu"
              aria-controls="mobile-header-popover"
              aria-label={showMobileMenu ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              title="Menu Navigasi & Akun"
              className={`inline-flex items-center justify-center w-11 h-11 rounded-xl border transition-all duration-150 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#007376] dark:focus-visible:ring-[#06B3BC] ${
                showMobileMenu
                  ? 'bg-[#007376]/8 dark:bg-[#06B3BC]/12 border-[#007376] dark:border-[#06B3BC] text-[#007376] dark:text-[#06B3BC] shadow-xs'
                  : 'bg-slate-50/90 dark:bg-slate-800/90 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#007376]/60 dark:hover:border-[#06B3BC]/70 hover:bg-white dark:hover:bg-slate-800 hover:text-[#007376] dark:hover:text-[#06B3BC]'
              }`}
            >
              {showMobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            {showMobileMenu && (
              <div
                id="mobile-header-popover"
                role="menu"
                aria-label="Menu Navigasi MonGRC"
                className="absolute right-0 top-full mt-2 w-72 sm:w-80 max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-5rem)] overflow-y-auto bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 z-50 transition-all duration-150"
              >
                {/* Section 1: Navigation Tabs */}
                <div className="p-2 space-y-0.5">
                  <div className="px-3 py-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                    Navigasi Utama
                  </div>
                  {navItems.map((item) => {
                    const isActive = activeTab === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        role="menuitem"
                        onClick={() => handleSelectTab(item.key)}
                        className={`w-full min-h-[44px] px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#007376]/10 dark:bg-[#06B3BC]/15 text-[#007376] dark:text-[#06B3BC] font-semibold'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 font-medium'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          {item.icon}
                          <span>{item.label}</span>
                        </span>
                        {isActive && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {/* Section 2: Workspace Controls & Status */}
                <div className="p-2 space-y-1">
                  <div className="px-3 py-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                    Tampilan &amp; Pengaturan
                  </div>

                  {/* Theme Switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={theme === 'dark'}
                    onClick={toggleTheme}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg hover:bg-slate-100/80 dark:hover:bg-slate-800/80 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      {theme === 'dark' ? (
                        <Moon className="w-4 h-4 text-[#06B3BC]" />
                      ) : (
                        <Sun className="w-4 h-4 text-[#E4872D]" />
                      )}
                      <span>{theme === 'dark' ? 'Mode Gelap Aktif' : 'Mode Terang Aktif'}</span>
                    </span>
                    <span className="inline-flex items-center gap-0.5 p-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0">
                      <span
                        className={`p-1 rounded-sm ${
                          theme === 'light' ? 'bg-white text-[#E4872D] shadow-xs' : 'text-slate-400'
                        }`}
                      >
                        <Sun className="w-3 h-3" />
                      </span>
                      <span
                        className={`p-1 rounded-sm ${
                          theme === 'dark' ? 'bg-slate-900 text-[#06B3BC] shadow-xs' : 'text-slate-400'
                        }`}
                      >
                        <Moon className="w-3 h-3" />
                      </span>
                    </span>
                  </button>

                  {/* Spreadsheet Edit Lock */}
                  <button
                    type="button"
                    disabled={!isAdmin}
                    onClick={() => setSpreadsheetEditLocked(!isEditLocked)}
                    title={
                      isAdmin
                        ? isEditLocked
                          ? 'Spreadsheet terkunci (Hanya-Baca). Klik untuk membuka mode edit.'
                          : 'Mode edit terbuka. Klik untuk mengunci spreadsheet.'
                        : `Status pengeditan: ${isEditLocked ? 'Terkunci' : 'Terbuka'} (Khusus Admin)`
                    }
                    className={`w-full min-h-[44px] px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between gap-2 transition-colors ${
                      isAdmin
                        ? 'hover:bg-slate-100/80 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200 cursor-pointer'
                        : 'text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-85'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {isEditLocked ? (
                        <Lock className={`w-4 h-4 shrink-0 ${isAdmin ? 'text-[#E4872D]' : 'text-slate-400 dark:text-slate-500'}`} />
                      ) : (
                        <Unlock className={`w-4 h-4 shrink-0 ${isAdmin ? 'text-[#1b6e43] dark:text-[#43B178]' : 'text-slate-400 dark:text-slate-500'}`} />
                      )}
                      <span>Edit Spreadsheet</span>
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        isAdmin
                          ? isEditLocked
                            ? 'text-[#9c5008] dark:text-[#E4872D]'
                            : 'text-[#1b6e43] dark:text-[#43B178]'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {isEditLocked ? 'Terkunci' : 'Terbuka'}
                    </span>
                  </button>

                  {/* Apps Script Status & Modal Trigger */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileMenu(false);
                      setIsDatabaseModalOpen(true);
                    }}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg hover:bg-slate-100/80 dark:hover:bg-slate-800/80 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Database
                        className={`w-4 h-4 shrink-0 ${
                          isSheetsLive ? 'text-[#007376] dark:text-[#16AF97]' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      />
                      <span>Apps Script &amp; Config</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      <span>
                        {isSheetsLive ? 'Online' : isSyncingDb ? 'Menghubungkan...' : 'Offline'}
                      </span>
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isSyncingDb
                            ? 'bg-[#E4872D] animate-pulse'
                            : isSheetsLive
                            ? 'bg-[#43B178]'
                            : 'bg-slate-300 dark:bg-slate-600'
                        }`}
                      />
                    </span>
                  </button>
                </div>

                {/* Section 3: Account / Login */}
                <div className="p-2.5">
                  {currentUser && currentUser.role !== 'Viewer' ? (
                    <div className="space-y-2">
                      <div className="px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-800">
                        <div className="flex items-center gap-2.5">
                          <div className={`w-8 h-8 rounded-full text-white flex items-center justify-center text-xs font-bold shrink-0 ${
                            currentUser.role === 'Admin' ? 'bg-[#007376]' :
                            currentUser.role === 'Auditor' ? 'bg-[#E4872D]' :
                            'bg-[#16AF97]'
                          }`}>
                            {currentUser.avatarInitials}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                              {currentUser.name}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              <span className="font-semibold text-[#007376] dark:text-[#06B3BC]">{currentUser.role}</span>
                              <span aria-hidden="true"> · </span>
                              <span>{currentUser.assignedSatker || currentUser.agency}</span>
                            </div>
                          </div>
                        </div>
                        <div className="mt-1.5 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/70 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          NIP: {currentUser.nip}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full min-h-[44px] px-3 py-2 rounded-lg text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold flex items-center justify-center gap-2 border border-rose-200/70 dark:border-rose-900/50 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Keluar dari Akun (Logout)</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleOpenLogin}
                      className="w-full min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-[#007376] hover:bg-[#005d60] dark:bg-[#007376] dark:hover:bg-[#06B3BC] dark:hover:text-slate-950 rounded-lg shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>Masuk</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
