/**
 * MonGRC (Monitoring Governance, Risk, and Compliance) Type Definitions
 * Kementerian Kesehatan RI - Ditjen Pencegahan dan Pengendalian Penyakit (P2)
 */

export type SatkerCategory =
  | 'Balai Besar'
  | 'Balai Kelas I'
  | 'Balai Kelas II'
  | 'Loka'
  | 'Pusat'
  | 'Direktorat';

export interface SatkerMaster {
  kodeSatker: number;
  unitKerja: string;
  satker: string;
  category: SatkerCategory;
}

export interface SatkerData {
  no: number;
  unitKerja: string;
  satker: string;
  category: SatkerCategory;
  year?: string;
  evaluationPeriod?: string;
  sheetRowNumber?: number;
  // Raw Indicators (null indicates unevaluated/blank cell)
  ski: number | null;     // Sasaran Kinerja Instansi (0 - 100)
  spip: number | null;    // Sistem Pengendalian Intern Pemerintah (0 - 5.0)
  mri: number | null;     // Manajemen Risiko Indeks (0 - 5.0)
  iepk: number | null;    // Indeks Efektivitas Pencegahan Korupsi (0 - 5.0)
  spipt: number | null;   // SPIP Terintegrasi (0 - 5.0)
  wbkRb: number | null;   // Wilayah Bebas dari Korupsi / RB (0 - 100)
  sakip: number | null;   // Sistem Akuntabilitas Kinerja Instansi Pemerintah (0 - 100)
  nka: number | null;     // Nilai Kinerja Anggaran (0 - 100)
  ikpa: number | null;    // Indikator Kinerja Pelaksanaan Anggaran (0 - 100)
  ipAsn: number | null;   // Indeks Profesionalitas ASN (0 - 100)
  arsip: number | null;   // Pengawasan Kearsipan (0 - 100)
  pekppp: number | null;  // Evaluasi Pelayanan Publik (0 - 5.0)
  // Normalized 100-scale Scores (P-scores, null when raw indicator is null)
  pSki: number | null;
  pSpip: number | null;
  pMri: number | null;
  pIepk: number | null;
  pWbkRb: number | null;
  pSakip: number | null;
  pNka: number | null;
  pIkpa: number | null;
  pIpAsn: number | null;
  pArsip: number | null;
  pPekppp: number | null;
  average: number | null; // Composite GRC score across evaluated P-scores
  notes?: string;
  lastUpdatedBy?: string;
  lastUpdatedAt?: string;
}

export interface IndicatorMeta {
  key: keyof Pick<
    SatkerData,
    'ski' | 'spip' | 'mri' | 'iepk' | 'spipt' | 'wbkRb' | 'sakip' | 'nka' | 'ikpa' | 'ipAsn' | 'arsip' | 'pekppp'
  >;
  pKey:
    | keyof Pick<
        SatkerData,
        'pSki' | 'pSpip' | 'pMri' | 'pIepk' | 'pWbkRb' | 'pSakip' | 'pNka' | 'pIkpa' | 'pIpAsn' | 'pArsip' | 'pPekppp'
      >
    | null;
  label: string;
  fullName: string;
  scale: '5-scale' | '100-scale';
  threshold: number;
  unit: string;
  description: string;
  weightCategory: 'Governance' | 'Risk' | 'Compliance' | 'Financial & Operational';
}

export type UserRole = 'Admin' | 'Auditor' | 'Satker PIC' | 'Viewer';

export interface UserProfile {
  id: string;
  uid?: string;
  username: string;
  email: string;
  nip: string;
  name: string;
  role: UserRole;
  agency: string;
  assignedSatker?: string;
  assignedSatkerNo?: number;
  avatarInitials: string;
  status: 'active' | 'inactive';
  password?: string;
  lastLogin?: string;
  createdAt: string;
}

export interface SummaryThresholdResult {
  indicatorKey: string;
  label: string;
  threshold: number;
  tercapaiCount: number;
  tidakTercapaiCount: number;
  totalEvaluated: number;
  achievementRate: number;
}

export interface AppConfiguration {
  spreadsheetEditLocked: boolean;
  evaluationYear?: string;
  evaluationPeriod: string;
  appTitle: string;
  dataSheetName?: string;
  satkerSheetName?: string;
  usersSheetName?: string;
  configSheetName?: string;
  updatedBy?: string;
  updatedAt?: string;
}

