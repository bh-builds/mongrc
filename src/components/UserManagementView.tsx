import React, { useState, useMemo } from 'react';
import { useGRC } from '../context/GRCContext';
import { DEFAULT_USER_PASSWORD } from '../data/satkerUsers';
import { UserProfile, UserRole } from '../types/mongrc';
import { 
  Users, 
  UserPlus, 
  ShieldCheck, 
  Search, 
  Edit2, 
  Trash2, 
  CheckCircle2, 
  XCircle, 
  Lock, 
  Building2, 
  Mail, 
  X, 
  AlertTriangle,
  UserCheck
} from 'lucide-react';

import { APPS_SCRIPT_DO_POST_TEMPLATE } from '../services/googleSheetsService';

export const UserManagementView: React.FC = () => {
  const { 
    users, 
    currentUser, 
    uniqueSatkers, 
    addUser, 
    updateUser, 
    deleteUser, 
    toggleUserStatus,
    usersSheetUnsupported,
    setIsLoginModalOpen,
  } = useGRC();

  const [showCodeTemplate, setShowCodeTemplate] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);

  // Form fields
  const [formName, setFormName] = useState('');
  const [formUsername, setFormUsername] = useState('');
  const [formNip, setFormNip] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('Satker PIC');
  const [formAgency, setFormAgency] = useState('');
  const [formAssignedSatkerNo, setFormAssignedSatkerNo] = useState<number>(1);
  const [formPassword, setFormPassword] = useState('');
  const [formStatus, setFormStatus] = useState<'active' | 'inactive'>('active');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSavingUser, setIsSavingUser] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Delete confirm modal state
  const [deletingUser, setDeletingUser] = useState<UserProfile | null>(null);

  // Filtered users (pre-lowercased query)
  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      const matchSearch =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.nip.toLowerCase().includes(q) ||
        Boolean(u.assignedSatker && u.assignedSatker.toLowerCase().includes(q));

      const matchRole = roleFilter === 'ALL' || u.role === roleFilter;
      const matchStatus = statusFilter === 'ALL' || u.status === statusFilter;

      return matchSearch && matchRole && matchStatus;
    });
  }, [users, searchQuery, roleFilter, statusFilter]);

  // Single-pass user statistics
  const { adminCount, auditorCount, picCount, activeCount } = useMemo(() => {
    let admin = 0;
    let auditor = 0;
    let pic = 0;
    let active = 0;
    for (let i = 0; i < users.length; i++) {
      const u = users[i];
      if (u.role === 'Admin') admin++;
      else if (u.role === 'Auditor') auditor++;
      else if (u.role === 'Satker PIC') pic++;
      if (u.status === 'active') active++;
    }
    return {
      adminCount: admin,
      auditorCount: auditor,
      picCount: pic,
      activeCount: active,
    };
  }, [users]);

  const openAddModal = () => {
    setEditingUserId(null);
    setFormName('');
    setFormUsername('');
    setFormNip('');
    setFormEmail('');
    setFormRole('Satker PIC');
    setFormAgency('Balai Kekarantinaan Kesehatan');
    setFormAssignedSatkerNo(1);
    setFormPassword('');
    setFormStatus('active');
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (user: UserProfile) => {
    setEditingUserId(user.id);
    setFormName(user.name);
    setFormUsername(user.username);
    setFormNip(user.nip);
    setFormEmail(user.email);
    setFormRole(user.role);
    setFormAgency(user.agency);
    setFormAssignedSatkerNo(user.assignedSatkerNo || 1);
    setFormPassword(user.password || '');
    setFormStatus(user.status);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formName.trim() || !formUsername.trim() || !formNip.trim() || !formEmail.trim()) {
      setFormError('Nama lengkap, username, NIP, dan email wajib diisi.');
      return;
    }

    const assignedSatkerObj = uniqueSatkers.find(s => s.no === formAssignedSatkerNo);
    const assignedSatkerName = formRole === 'Satker PIC' ? assignedSatkerObj?.satker : undefined;

    // Generate avatar initials from name
    const initials = formName
      .split(' ')
      .filter(w => !w.includes('.') && !w.includes(','))
      .slice(0, 2)
      .map(w => w[0]?.toUpperCase())
      .join('') || 'PG';

    if (editingUserId) {
      // Direct update row on Users sheet (action: "updateUser")
      setIsSavingUser(true);
      try {
        const res = await updateUser(editingUserId, {
          name: formName.trim(),
          username: formUsername.trim(),
          nip: formNip.trim(),
          email: formEmail.trim(),
          role: formRole,
          agency: formAgency.trim() || (formRole === 'Admin' ? 'Setditjen P2 Kemenkes RI' : 'Balai Karantina Kesehatan'),
          assignedSatker: assignedSatkerName,
          assignedSatkerNo: formRole === 'Satker PIC' ? formAssignedSatkerNo : undefined,
          avatarInitials: initials,
          status: formStatus,
          password: formPassword.trim() || undefined,
        });

        if (!res.success) {
          setFormError(res.error || 'Gagal memperbarui pengguna.');
          return;
        }
      } finally {
        setIsSavingUser(false);
      }
    } else {
      // Create new row on Users sheet (action: "createUser")
      setIsSavingUser(true);
      try {
        const res = await addUser({
          name: formName.trim(),
          username: formUsername.trim(),
          nip: formNip.trim(),
          email: formEmail.trim(),
          role: formRole,
          agency: formAgency.trim() || (formRole === 'Admin' ? 'Setditjen P2 Kemenkes RI' : 'Balai Karantina Kesehatan'),
          assignedSatker: assignedSatkerName,
          assignedSatkerNo: formRole === 'Satker PIC' ? formAssignedSatkerNo : undefined,
          avatarInitials: initials,
          status: formStatus,
          password: formPassword.trim() || DEFAULT_USER_PASSWORD,
          provisionAuthLogin: true,
        });

        if (!res.success) {
          setFormError(res.error || 'Gagal menambahkan pengguna baru.');
          return;
        }
      } finally {
        setIsSavingUser(false);
      }
    }

    setIsModalOpen(false);
  };

  const handleConfirmDelete = async () => {
    if (!deletingUser) return;
    setActionError(null);
    const res = await deleteUser(deletingUser.id);
    if (!res.success) {
      setActionError(res.error || 'Gagal menghapus pengguna.');
    }
    setDeletingUser(null);
  };

  const isAdmin = currentUser?.role === 'Admin';

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <div className="pb-3 border-b border-slate-200/90 dark:border-slate-800">
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-50 tracking-tight">
            Manajemen Akun Pengguna
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Pengelolaan akun pengguna dan hak akses.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-8 text-center max-w-xl mx-auto space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#007376]/10 dark:bg-[#06B3BC]/15 text-[#007376] dark:text-[#06B3BC] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Akses Terbatas Khusus Administrator
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Demi perlindungan data pribadi (NIP &amp; Email dinas), daftar akun pengguna hanya dapat dilihat dan dikelola oleh Administrator yang sudah masuk ke sistem.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsLoginModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#007376] hover:bg-[#005d60] dark:bg-[#007376] dark:hover:bg-[#06B3BC] dark:hover:text-slate-950 rounded-lg transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Masuk sebagai Admin</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-200/90 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-50 tracking-tight flex items-center gap-2.5">
            <span>Manajemen Pengguna</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Pengelolaan akun dan hak akses
          </p>
        </div>

        {/* Primary Actions */}
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={openAddModal}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#007376] hover:bg-[#005d60] dark:bg-[#007376] dark:hover:bg-[#06B3BC] dark:hover:text-slate-950 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>Tambah Pengguna Baru</span>
            </button>
          </div>
        )}
      </div>

      {/* Warning if Apps Script code.gs does not yet route ?sheet=Users */}
      {usersSheetUnsupported && (
        <div className="p-3.5 bg-[#E4872D]/10 dark:bg-[#E4872D]/15 border border-[#E4872D]/30 rounded-xl text-xs text-[#8a4506] dark:text-amber-200 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-[#E4872D] shrink-0 mt-0.5" />
              <span>
                Endpoint Google Apps Script saat ini belum menangani parameter <code>?sheet=Users</code> / aksi <code>updateUser</code> &amp; <code>createUser</code> (masih merujuk sheet <code>Data</code>). Perubahan pengguna sementara tersimpan di browser lokal hingga <code>code.gs</code> diperbarui.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowCodeTemplate((prev) => !prev)}
              className="text-[11px] font-semibold underline shrink-0 cursor-pointer"
            >
              {showCodeTemplate ? 'Sembunyikan code.gs' : 'Lihat kode code.gs (Satker + Data + Users)'}
            </button>
          </div>

          {showCodeTemplate && (
            <div className="p-3 rounded-lg bg-slate-900 text-slate-100 border border-slate-700 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#16AF97]">
                  Template code.gs lengkap (Satker + Data + Users)
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(APPS_SCRIPT_DO_POST_TEMPLATE);
                      setCopiedCode(true);
                      setTimeout(() => setCopiedCode(false), 2000);
                    } catch {
                      // ignore
                    }
                  }}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer"
                >
                  {copiedCode ? 'Disalin!' : 'Salin code.gs'}
                </button>
              </div>
              <pre className="text-[10px] font-mono overflow-x-auto max-h-52 leading-relaxed text-slate-300">
                {APPS_SCRIPT_DO_POST_TEMPLATE}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* Inline action error */}
      {actionError && (
        <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 rounded-xl text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-rose-600 dark:text-rose-300 hover:underline shrink-0 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* KPI Overview Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
            <span>Total Pengguna</span>
            <div className="w-7 h-7 rounded-lg bg-[#06B3BC]/12 dark:bg-[#06B3BC]/15 flex items-center justify-center">
              <Users className="w-3.5 h-3.5 text-[#007376] dark:text-[#06B3BC]" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-slate-900 dark:text-slate-50 tabular-nums">
            {users.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {activeCount} Akun Aktif
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
            <span>Admin Setditjen</span>
            <div className="w-7 h-7 rounded-lg bg-[#007376]/10 dark:bg-[#06B3BC]/15 flex items-center justify-center">
              <ShieldCheck className="w-3.5 h-3.5 text-[#007376] dark:text-[#06B3BC]" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-[#007376] dark:text-[#06B3BC] tabular-nums">
            {adminCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Akses Penuh Otoritas
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
            <span>Auditor Itjen</span>
            <div className="w-7 h-7 rounded-lg bg-[#E4872D]/12 dark:bg-[#E4872D]/15 flex items-center justify-center">
              <UserCheck className="w-3.5 h-3.5 text-[#b35b0a] dark:text-[#E4872D]" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-[#b35b0a] dark:text-[#E4872D] tabular-nums">
            {auditorCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Hak Review &amp; Evaluasi
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
            <span>PIC Satuan Kerja</span>
            <div className="w-7 h-7 rounded-lg bg-[#43B178]/12 dark:bg-[#43B178]/15 flex items-center justify-center">
              <Building2 className="w-3.5 h-3.5 text-[#1f7a4c] dark:text-[#43B178]" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-[#1f7a4c] dark:text-[#43B178] tabular-nums">
            {picCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Operator Balai/Loka
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Cari nama, NIP, email, atau satker..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-[#007376] dark:focus:ring-[#06B3BC]"
          />
        </div>

        {/* Role and Status Filters */}
        <div className="flex flex-wrap items-center gap-2 text-xs w-full sm:w-auto">
          {/* Role Filter */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
            {['ALL', 'Admin', 'Auditor', 'Satker PIC'].map(role => (
              <button
                key={role}
                onClick={() => setRoleFilter(role)}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  roleFilter === role
                    ? 'bg-[#007376] dark:bg-[#06B3BC] text-white dark:text-slate-950 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#007376] dark:hover:text-[#06B3BC]'
                }`}
              >
                {role === 'ALL' ? 'Semua Peran' : role}
              </button>
            ))}
          </div>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-700 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-[#007376] dark:focus:ring-[#06B3BC]"
          >
            <option value="ALL">Semua Status</option>
            <option value="active">Aktif Saja</option>
            <option value="inactive">Nonaktif</option>
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse border-spacing-0 text-xs [&_th]:border [&_th]:border-slate-200/80 dark:[&_th]:border-slate-700/80 [&_td]:border [&_td]:border-slate-200/80 dark:[&_td]:border-slate-700/80">
            <thead className="bg-slate-50 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-1.5 px-2.5">Pengguna</th>
                <th className="py-1.5 px-2.5">NIP &amp; Akun Dinas</th>
                <th className="py-1.5 px-2.5">Peran (Role)</th>
                <th className="py-1.5 px-2.5">Satker Ditugaskan</th>
                <th className="py-1.5 px-2 text-center">Status Akun</th>
                <th className="py-1.5 px-2.5">Login Terakhir</th>
                {isAdmin && <th className="py-1.5 px-2 text-center">Tindakan</th>}
              </tr>
            </thead>
            <tbody>
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6} className="py-6 text-center text-slate-500 dark:text-slate-400">
                    Tidak ditemukan pengguna yang sesuai dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                filteredUsers.map(user => {
                  const isCurrent = currentUser?.id === user.id;

                  return (
                    <tr key={user.id} className="hover:bg-[#16AF97]/5 dark:hover:bg-slate-800/50 transition-colors">
                      {/* Name & Avatar */}
                      <td className="py-1.5 px-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 text-white ${
                            user.role === 'Admin' ? 'bg-[#007376]' :
                            user.role === 'Auditor' ? 'bg-[#E4872D]' :
                            'bg-[#16AF97]'
                          }`}>
                            {user.avatarInitials}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                              <span>{user.name}</span>
                              {isCurrent && (
                                <span className="text-[10px] text-[#007376] dark:text-[#06B3BC] font-bold">
                                  · Anda
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                              @{user.username}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* NIP & Email */}
                      <td className="py-1.5 px-2.5">
                        <div className="font-mono tabular-nums text-slate-800 dark:text-slate-200 font-semibold text-[11px]">
                          {user.nip}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <Mail className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0" />
                          <span>{user.email}</span>
                        </div>
                      </td>

                      {/* Role */}
                      <td className="py-1.5 px-2.5 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold ${
                          user.role === 'Admin'
                            ? 'text-[#007376] dark:text-[#06B3BC]'
                            : user.role === 'Auditor'
                            ? 'text-[#9e4f07] dark:text-[#E4872D]'
                            : 'text-[#1b6e43] dark:text-[#43B178]'
                        }`}>
                          {user.role === 'Admin' && <ShieldCheck className="w-3.5 h-3.5" />}
                          {user.role === 'Auditor' && <UserCheck className="w-3.5 h-3.5" />}
                          {user.role === 'Satker PIC' && <Building2 className="w-3.5 h-3.5" />}
                          <span>{user.role}</span>
                        </span>
                        <div className="hidden lg:block text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 max-w-[160px] truncate">
                          {user.agency}
                        </div>
                      </td>

                      {/* Assigned Satker */}
                      <td className="py-1.5 px-2.5">
                        {user.role === 'Satker PIC' && user.assignedSatker ? (
                          <div>
                            <div className="font-bold text-slate-900 dark:text-slate-100">
                              {user.assignedSatker}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              Unit Kerja{' '}
                              <span className="font-mono tabular-nums">#{user.assignedSatkerNo}</span>
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500 text-[11px]">
                            Semua Satuan Kerja (Pusat)
                          </span>
                        )}
                      </td>

                      {/* Status Toggle */}
                      <td className="py-1.5 px-2 text-center whitespace-nowrap">
                        <button
                          disabled={!isAdmin || isCurrent}
                          onClick={async () => {
                            setActionError(null);
                            const res = await toggleUserStatus(user.id);
                            if (!res.success && res.error) {
                              setActionError(res.error);
                            }
                          }}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer ${
                            user.status === 'active'
                              ? 'bg-[#43B178]/12 dark:bg-[#43B178]/15 text-[#1b6e43] dark:text-[#43B178] border border-[#43B178]/30 hover:bg-[#43B178]/20'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                          } disabled:cursor-not-allowed`}
                          title={isAdmin && !isCurrent ? 'Klik untuk mengubah status akun' : undefined}
                        >
                          {user.status === 'active' ? (
                            <>
                              <CheckCircle2 className="w-3 h-3 text-[#1f7a4c] dark:text-[#43B178]" />
                              <span>Aktif</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3 h-3 text-slate-400 dark:text-slate-500" />
                              <span>Nonaktif</span>
                            </>
                          )}
                        </button>
                      </td>

                      {/* Last Login */}
                      <td className="py-1.5 px-2.5 whitespace-nowrap font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                        {user.lastLogin || '-'}
                      </td>

                      {/* Actions */}
                      {isAdmin && (
                        <td className="py-1.5 px-2 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => openEditModal(user)}
                              title="Edit Pengguna"
                              className="p-1 text-slate-600 dark:text-slate-400 hover:text-[#007376] dark:hover:text-[#06B3BC] hover:bg-[#007376]/10 dark:hover:bg-[#06B3BC]/15 rounded-md transition-colors cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              disabled={isCurrent}
                              onClick={() => setDeletingUser(user)}
                              title={isCurrent ? 'Tidak dapat menghapus akun Anda sendiri' : 'Hapus Pengguna'}
                              className="p-1 text-slate-400 dark:text-slate-500 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-md transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL: Tambah / Edit Pengguna */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-xl w-full border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in duration-150">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/70 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-[#007376]/10 dark:bg-[#06B3BC]/15 text-[#007376] dark:text-[#06B3BC] rounded-lg">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
                    {editingUserId ? 'Edit Akun Pengguna' : 'Tambah Pengguna Baru'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Konfigurasikan profil pegawai, peran akses, dan penugasan satuan kerja.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveUser} className="p-6 overflow-y-auto space-y-4 custom-scrollbar text-xs flex-1">
              {formError && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/80 text-rose-800 dark:text-rose-300 rounded-lg flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Nama Lengkap */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Lengkap &amp; Gelar *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                  placeholder="Contoh: Dr. Rian Pratama, M.K.M."
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-[#007376] dark:focus:ring-[#06B3BC] focus:bg-white dark:focus:bg-slate-800"
                />
              </div>

              {/* Username & NIP grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Username *
                  </label>
                  <input
                    type="text"
                    required
                    value={formUsername}
                    onChange={e => setFormUsername(e.target.value)}
                    placeholder="Contoh: pic.batam"
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-[#007376] dark:focus:ring-[#06B3BC] focus:bg-white dark:focus:bg-slate-800 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    NIP (18 Digit) *
                  </label>
                  <input
                    type="text"
                    required
                    value={formNip}
                    onChange={e => setFormNip(e.target.value)}
                    placeholder="198611092010121004"
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-[#007376] dark:focus:ring-[#06B3BC] focus:bg-white dark:focus:bg-slate-800 font-mono tabular-nums"
                  />
                </div>
              </div>

              {/* Email & Kata Sandi */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Email Dinas *
                  </label>
                  <input
                    type="email"
                    required
                    value={formEmail}
                    onChange={e => setFormEmail(e.target.value)}
                    placeholder="nama@kemkes.go.id"
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-[#007376] dark:focus:ring-[#06B3BC] focus:bg-white dark:focus:bg-slate-800"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Kata Sandi (Password)
                  </label>
                  <input
                    type="text"
                    value={formPassword}
                    onChange={e => setFormPassword(e.target.value)}
                    placeholder={editingUserId ? 'Kosongkan jika tidak diubah' : `Default: ${DEFAULT_USER_PASSWORD}`}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-[#007376] dark:focus:ring-[#06B3BC] focus:bg-white dark:focus:bg-slate-800 font-mono"
                  />
                </div>
              </div>

              {/* Role & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Peran Hak Akses (Role) *
                  </label>
                  <select
                    value={formRole}
                    onChange={e => setFormRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#007376] dark:focus:ring-[#06B3BC] focus:bg-white dark:focus:bg-slate-800"
                  >
                    <option value="Admin">Admin (Otoritas Penuh Setditjen)</option>
                    <option value="Auditor">Auditor (Penilai &amp; Reviewer Itjen)</option>
                    <option value="Satker PIC">Satker PIC (Operator Balai / Loka)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Status Akun *
                  </label>
                  <select
                    value={formStatus}
                    onChange={e => setFormStatus(e.target.value as any)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-[#007376] dark:focus:ring-[#06B3BC] focus:bg-white dark:focus:bg-slate-800"
                  >
                    <option value="active">Aktif (Dapat Login)</option>
                    <option value="inactive">Nonaktif (Dibekukan)</option>
                  </select>
                </div>
              </div>

              {/* Satker Selection (Only visible if role is Satker PIC) */}
              {formRole === 'Satker PIC' && (
                <div className="p-3.5 bg-[#16AF97]/8 dark:bg-[#06B3BC]/10 border border-[#16AF97]/25 dark:border-[#06B3BC]/30 rounded-xl space-y-2">
                  <label className="block font-bold text-[#007376] dark:text-[#06B3BC]">
                    Penugasan Satuan Kerja Terkait *
                  </label>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Satker PIC hanya memiliki izin untuk memperbarui skor indikator pada satuan kerja yang dipilih di bawah ini.
                  </p>
                  <select
                    value={formAssignedSatkerNo}
                    onChange={e => setFormAssignedSatkerNo(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-[#007376]/30 dark:border-slate-700 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#007376] dark:focus:ring-[#06B3BC] font-semibold text-slate-900 dark:text-slate-100"
                  >
                    {uniqueSatkers.map(s => (
                      <option key={s.no} value={s.no}>
                        #{s.no} - {s.satker} ({s.unitKerja})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Instansi / Unit Kerja */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Instansi Dinas
                </label>
                <input
                  type="text"
                  value={formAgency}
                  onChange={e => setFormAgency(e.target.value)}
                  placeholder={formRole === 'Admin' ? 'Setditjen P2 Kemenkes RI' : 'Balai Kekarantinaan Kesehatan Kelas I ...'}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-[#007376] dark:focus:ring-[#06B3BC] focus:bg-white dark:focus:bg-slate-800"
                />
              </div>

              {/* Modal Footer */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingUser}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#007376] hover:bg-[#005d60] dark:bg-[#007376] dark:hover:bg-[#06B3BC] dark:hover:text-slate-950 rounded-lg transition-colors shadow-xs disabled:opacity-60 cursor-pointer"
                >
                  {isSavingUser
                    ? 'Menyimpan ke Spreadsheet...'
                    : editingUserId
                    ? 'Simpan Perubahan'
                    : 'Daftarkan Pengguna'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Konfirmasi Hapus Pengguna */}
      {deletingUser && (
        <div className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400 mb-3">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
                Hapus Akun Pengguna?
              </h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-4 leading-relaxed">
              Apakah Anda yakin ingin menghapus akun <strong>{deletingUser.name}</strong> (@{deletingUser.username})?
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                onClick={() => setDeletingUser(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors shadow-xs cursor-pointer"
              >
                Ya, Hapus Akun
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
