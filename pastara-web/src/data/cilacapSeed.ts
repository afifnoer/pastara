import { DEFAULT_CATEGORIES } from '@/config/categories';
import { DEFAULT_DISTRICTS, DEFAULT_VILLAGES } from '@/config/regions';
import type {
  AppNotification,
  AuditLog,
  Category,
  District,
  OpdUnit,
  Report,
  TicketStatus,
  User,
  Village,
} from '@/types/pastara';

export interface PastaraStoreData {
  users: User[];
  passwords: Record<string, string>;
  units: OpdUnit[];
  categories: Category[];
  districts: District[];
  villages: Village[];
  reports: Report[];
  auditLogs: AuditLog[];
  notifications: AppNotification[];
}

export const DEMO_ACCOUNTS_INFO = [
  { role: 'Warga Pelapor', email: 'warga@cilacap.demo', password: 'Pastara2027', unit: 'Masyarakat' },
  { role: 'Admin Unit (DPUPR)', email: 'admin.dpupr@cilacap.demo', password: 'Pastara2027', unit: 'DPUPR Kab. Cilacap' },
  { role: 'Admin Unit (Dishub)', email: 'admin.dishub@cilacap.demo', password: 'Pastara2027', unit: 'Dishub Kab. Cilacap' },
  { role: 'Admin Kec. Majenang', email: 'admin.kec.majenang@cilacap.demo', password: 'Pastara2027', unit: 'Pemerintah Kecamatan Majenang' },
  { role: 'Petugas Lapangan (Dishub)', email: 'petugas.dishub@cilacap.demo', password: 'Pastara2027', unit: 'Dishub Kab. Cilacap' },
  { role: 'Petugas Lapangan (DPUPR)', email: 'petugas.dpupr@cilacap.demo', password: 'Pastara2027', unit: 'DPUPR Kab. Cilacap' },
  { role: 'Inspektorat (Auditor)', email: 'inspektorat@cilacap.demo', password: 'Pastara2027', unit: 'Inspektorat Daerah' },
  { role: 'Super Admin', email: 'superadmin@cilacap.demo', password: 'Pastara2027', unit: 'Pengelola Sistem' },
] as const;

export function hashSecretToken(token: string): string {
  // Deterministic lightweight client hash for mock verification; Laravel uses SHA-256/bcrypt on backend
  const clean = token.trim().toUpperCase();
  let h = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    h ^= clean.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv1a_${(h >>> 0).toString(16)}`;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

function isoOffset(msFromNow: number): string {
  return new Date(Date.now() + msFromNow).toISOString();
}

export function createInitialSeed(): PastaraStoreData {
  const kecamatanUnits: OpdUnit[] = DEFAULT_DISTRICTS.map((d) => {
    const slug = d.id.replace(/^kec-/, '');
    const code = `KEC_${slug.replace(/-/g, '_').toUpperCase()}`;
    return {
      id: d.opdUnitId ?? `unit-kec-${slug}`,
      code,
      name: `Pemerintah Kecamatan ${d.name}`,
      level: 'KECAMATAN' as const,
      isActive: true,
    };
  });

  const units: OpdUnit[] = [
    { id: 'unit-dpupr', code: 'DPUPR', name: 'DPUPR Kab. Cilacap', level: 'OPD', isActive: true },
    { id: 'unit-dishub', code: 'DISHUB', name: 'Dishub Kab. Cilacap', level: 'OPD', isActive: true },
    { id: 'unit-dlh', code: 'DLH', name: 'DLH Kab. Cilacap', level: 'OPD', isActive: true },
    { id: 'unit-disdikbud', code: 'DISDIKBUD', name: 'Disdikbud Kab. Cilacap', level: 'OPD', isActive: true },
    { id: 'unit-inspektorat', code: 'INSP_UNIT', name: 'Inspektorat (Unit Penanganan)', level: 'INSPEKTORAT', isActive: true },
    ...kecamatanUnits,
  ];

  const users: User[] = [
    { id: 'usr-warga-1', name: 'Budi Santoso', email: 'warga@cilacap.demo', phone: '081228451234', role: 'WARGA', opdUnitId: null, isActive: true, createdAt: isoOffset(-30 * DAY) },
    { id: 'usr-warga-2', name: 'Siti Rahayu', email: 'warga2@cilacap.demo', phone: '085640119876', role: 'WARGA', opdUnitId: null, isActive: true, createdAt: isoOffset(-25 * DAY) },
    { id: 'usr-admin-dpupr', name: 'Hendra Wijaya', email: 'admin.dpupr@cilacap.demo', phone: '081327001122', role: 'ADMIN_UNIT', opdUnitId: 'unit-dpupr', isActive: true, createdAt: isoOffset(-60 * DAY) },
    { id: 'usr-admin-dishub', name: 'Rina Kusuma', email: 'admin.dishub@cilacap.demo', phone: '081327003344', role: 'ADMIN_UNIT', opdUnitId: 'unit-dishub', isActive: true, createdAt: isoOffset(-60 * DAY) },
    { id: 'usr-admin-dlh', name: 'Agus Prasetyo', email: 'admin.dlh@cilacap.demo', phone: '081327005566', role: 'ADMIN_UNIT', opdUnitId: 'unit-dlh', isActive: true, createdAt: isoOffset(-60 * DAY) },
    { id: 'usr-admin-disdikbud', name: 'Dewi Lestari', email: 'admin.disdikbud@cilacap.demo', phone: '081327007788', role: 'ADMIN_UNIT', opdUnitId: 'unit-disdikbud', isActive: true, createdAt: isoOffset(-60 * DAY) },
    { id: 'usr-admin-kec-majenang', name: 'Slamet Riyadi', email: 'admin.kec.majenang@cilacap.demo', phone: '081327009900', role: 'ADMIN_UNIT', opdUnitId: 'unit-kec-majenang', isActive: true, createdAt: isoOffset(-60 * DAY) },
    { id: 'usr-petugas-dpupr', name: 'Tim URC Jalan Barat', email: 'petugas.dpupr@cilacap.demo', phone: '082136110011', role: 'PETUGAS', opdUnitId: 'unit-dpupr', isActive: true, createdAt: isoOffset(-60 * DAY) },
    { id: 'usr-petugas-dpupr-2', name: 'Tim Pemeliharaan Drainase', email: 'petugas.drainase@cilacap.demo', phone: '082136110022', role: 'PETUGAS', opdUnitId: 'unit-dpupr', isActive: true, createdAt: isoOffset(-60 * DAY) },
    { id: 'usr-petugas-dishub', name: 'Tim Teknis PJU Cilacap', email: 'petugas.dishub@cilacap.demo', phone: '082136110033', role: 'PETUGAS', opdUnitId: 'unit-dishub', isActive: true, createdAt: isoOffset(-60 * DAY) },
    { id: 'usr-petugas-dlh', name: 'Tim Armada Kebersihan', email: 'petugas.dlh@cilacap.demo', phone: '082136110044', role: 'PETUGAS', opdUnitId: 'unit-dlh', isActive: true, createdAt: isoOffset(-60 * DAY) },
    { id: 'usr-petugas-kec-majenang', name: 'Satgas Sarpras Kec. Majenang', email: 'petugas.kec.majenang@cilacap.demo', phone: '082136110055', role: 'PETUGAS', opdUnitId: 'unit-kec-majenang', isActive: true, createdAt: isoOffset(-60 * DAY) },
    { id: 'usr-inspektorat', name: 'Drs. Bambang Suryono', email: 'inspektorat@cilacap.demo', phone: '08112600999', role: 'INSPEKTORAT', opdUnitId: null, isActive: true, createdAt: isoOffset(-90 * DAY) },
    { id: 'usr-superadmin', name: 'Administrator Pastara', email: 'superadmin@cilacap.demo', phone: '08112600001', role: 'SUPER_ADMIN', opdUnitId: null, isActive: true, createdAt: isoOffset(-90 * DAY) },
  ];

  const passwords: Record<string, string> = {};
  for (const u of users) {
    passwords[u.email] = 'Pastara2027';
  }

  const auditLogs: AuditLog[] = [];
  const notifications: AppNotification[] = [];

  const featuredReports: Report[] = [
    // 1. SC-01 / Active Citizen Escrow Sign-Off (Before-After PJU Night Street)
    {
      id: 'rep-pju-20491',
      ticketCode: 'PST-PJU20491',
      reporterId: 'usr-warga-1',
      reporterName: 'Budi Santoso',
      isSecret: false,
      categoryId: 'cat-02',
      issueType: 'POINT',
      slaHours: 24,
      duplicateRadiusMeters: 200,
      geotagToleranceMeters: 100,
      opdUnitId: 'unit-dishub',
      assignedOfficerId: 'usr-petugas-dishub',
      resolutionTrack: 'OPERATIONAL',
      status: 'PENDING_CITIZEN_SIGN_OFF',
      currentCycle: 1,
      title: 'Lampu Jalan Padam 3 Titik di Jl. Gatot Subroto',
      descriptionSanitized:
        'Tiga tiang penerangan jalan umum di sisi timur Jl. Gatot Subroto padam total sejak tiga malam terakhir. Kondisi sangat gelap dan membahayakan pengendara motor serta pelajar saat subuh.',
      districtId: 'kec-cilacap-tengah',
      villageId: 'kel-sidanegara',
      latitude: -7.7168,
      longitude: 109.0156,
      addressHint: 'Jl. Gatot Subroto dekat perempatan Sidanegara',
      upvoteCount: 19,
      upvoterIds: ['usr-warga-2'],
      watcherIds: ['usr-warga-2'],
      slaStartedAt: isoOffset(-18 * HOUR),
      slaCycleStartedAt: isoOffset(-18 * HOUR),
      slaPausedAt: isoOffset(-6 * HOUR),
      slaDeadlineAt: isoOffset(6 * HOUR),
      slaStoppedAt: null,
      signoffDeadlineAt: isoOffset(66 * HOUR),
      isSlaOverdue: false,
      isMilestoneOverdue: false,
      geotagWarning: false,
      isLate: false,
      officerLastNote:
        'Modul LED 90W dan MCB panel tiang #14 Jl. Gatot Subroto telah diganti. Uji nyala pukul 19:15 WIB seluruh titik menyala normal.',
      photos: [
        {
          id: 'ph-20491-b1',
          reportId: 'rep-pju-20491',
          type: 'BEFORE',
          cycle: 1,
          sequence: 1,
          url: '/images/pju-cilacap.jpg',
          capturedLat: -7.7168,
          capturedLng: 109.0156,
          uploadedAt: isoOffset(-20 * HOUR),
        },
        {
          id: 'ph-20491-a1',
          reportId: 'rep-pju-20491',
          type: 'AFTER',
          cycle: 1,
          sequence: 1,
          url: '/images/pju-after.jpg',
          capturedLat: -7.7165,
          capturedLng: 109.0158,
          distanceMeters: 42,
          exifTimestamp: isoOffset(-6.2 * HOUR),
          geotagWarning: false,
          uploadedAt: isoOffset(-6 * HOUR),
        },
      ],
      disputes: [],
      rating: null,
      createdAt: isoOffset(-20 * HOUR),
      updatedAt: isoOffset(-6 * HOUR),
    },
    // 2. SC-03 / Real Cilacap Audit Case: Desa Sadabumi Jalur 2 APBD 2027
    {
      id: 'rep-sd-851313',
      ticketCode: 'PST-SD851313',
      reporterId: 'usr-warga-2',
      reporterName: 'Siti Rahayu',
      isSecret: false,
      categoryId: 'cat-01',
      issueType: 'LINEAR',
      slaHours: 72,
      duplicateRadiusMeters: 750,
      geotagToleranceMeters: 500,
      opdUnitId: 'unit-dpupr',
      assignedOfficerId: null,
      resolutionTrack: 'APBD',
      status: 'BUDGET_SCHEDULED',
      currentCycle: 1,
      title: 'Kerusakan Aspal Ruas Cigombong – Desa Sadabumi',
      descriptionSanitized:
        'Sepanjang 1,4 km ruas jalan desa menuju perkebunan pinus tidak lagi beraspal, hanya menyisakan bebatuan lepas dan lubang dalam berlumpur saat hujan. Membutuhkan peningkatan struktur penuh pada APBD 2027.',
      districtId: 'kec-majenang',
      villageId: 'des-sadabumi',
      latitude: -7.2912,
      longitude: 108.7584,
      addressHint: 'Ruas Jl. Sadabumi – Ujungbarang, Kec. Majenang',
      upvoteCount: 47,
      upvoterIds: ['usr-warga-1'],
      watcherIds: ['usr-warga-1'],
      slaStartedAt: null,
      slaCycleStartedAt: null,
      slaPausedAt: null,
      slaDeadlineAt: null,
      slaStoppedAt: null,
      signoffDeadlineAt: null,
      isSlaOverdue: false,
      isMilestoneOverdue: false,
      geotagWarning: false,
      isLate: false,
      budgetSchedule: {
        fiscalYear: 2027,
        proposalRefNumber: 'RKA-DPUPR-2027/084',
        targetQuarter: 'Q2',
        estimatedBudget: 1850000000,
        documentProofName: 'Surat_Usulan_RKA_Sadabumi_2027.pdf',
        documentProofUrl: '#dokumen-rka-sadabumi',
        documentDeadlineAt: isoOffset(4 * DAY),
        notes:
          'Peningkatan struktur jalan sepanjang 1,4 km diusulkan pada RKA APBD 2027 dengan jadwal lelang Q1 dan pelaksanaan fisik Q2.',
        scheduledAt: isoOffset(-5 * DAY),
        milestones: [
          {
            id: 'ms-sd-1',
            note: 'Dokumen usulan RKA-DPUPR-2027/084 terunggah dan telah masuk pembahasan KUA-PPAS.',
            documentName: 'Surat_Usulan_RKA_Sadabumi_2027.pdf',
            quarterLabel: 'Q4 2026',
            createdAt: isoOffset(-3 * DAY),
            actorLabel: 'Admin Unit · DPUPR Kab. Cilacap',
          },
        ],
      },
      photos: [
        {
          id: 'ph-851313-b1',
          reportId: 'rep-sd-851313',
          type: 'BEFORE',
          cycle: 1,
          sequence: 1,
          url: '/images/road-sadabumi.jpg',
          capturedLat: -7.2912,
          capturedLng: 108.7584,
          uploadedAt: isoOffset(-7 * DAY),
        },
      ],
      disputes: [],
      rating: null,
      createdAt: isoOffset(-7 * DAY),
      updatedAt: isoOffset(-3 * DAY),
    },
    // 3. SC-05 / Real Cilacap Audit Case: Purwodadi School Secret Mode + Token Sign-Off
    {
      id: 'rep-prd-17943',
      ticketCode: 'PST-PRD17943',
      reporterId: 'usr-warga-1',
      reporterName: 'Budi Santoso',
      isSecret: true,
      secretTokenHash: hashSecretToken('TKN-PRW7-9431'),
      demoPlainToken: 'TKN-PRW7-9431',
      categoryId: 'cat-06',
      issueType: 'POINT',
      slaHours: 72,
      duplicateRadiusMeters: 200,
      geotagToleranceMeters: 100,
      opdUnitId: 'unit-disdikbud',
      assignedOfficerId: 'usr-petugas-kec-majenang',
      resolutionTrack: 'OPERATIONAL',
      status: 'PENDING_CITIZEN_SIGN_OFF',
      currentCycle: 1,
      title: 'Pengamanan Lingkungan & Perlindungan Siswa SD Negeri Purwodadi',
      descriptionSanitized:
        'Mohon tindak lanjut pengawasan keamanan jam istirahat sekolah serta perbaikan pagar sisi utara SD Purwodadi agar insiden pelemparan batu ke arah siswa tidak terulang. Identitas pelapor dilindungi.',
      districtId: 'kec-patimuan',
      villageId: 'des-purwodadi',
      latitude: -7.5862,
      longitude: 108.7715,
      addressHint: 'Kompleks SDN Purwodadi, Kec. Patimuan',
      upvoteCount: 0,
      upvoterIds: [],
      watcherIds: [],
      slaStartedAt: isoOffset(-36 * HOUR),
      slaCycleStartedAt: isoOffset(-36 * HOUR),
      slaPausedAt: isoOffset(-5 * HOUR),
      slaDeadlineAt: isoOffset(36 * HOUR),
      slaStoppedAt: null,
      signoffDeadlineAt: isoOffset(67 * HOUR),
      isSlaOverdue: false,
      isMilestoneOverdue: false,
      geotagWarning: false,
      isLate: false,
      officerLastNote:
        'Mediasi wali murid, penugasan piket guru jam istirahat, dan penutupan celah pagar utara telah dilaksanakan bersama komite sekolah.',
      photos: [
        {
          id: 'ph-17943-b1',
          reportId: 'rep-prd-17943',
          type: 'BEFORE',
          cycle: 1,
          sequence: 1,
          url: '/images/road-sadabumi.jpg',
          uploadedAt: isoOffset(-42 * HOUR),
        },
        {
          id: 'ph-17943-a1',
          reportId: 'rep-prd-17943',
          type: 'AFTER',
          cycle: 1,
          sequence: 1,
          url: '/images/drain-after.jpg',
          distanceMeters: 28,
          geotagWarning: false,
          uploadedAt: isoOffset(-5 * HOUR),
        },
      ],
      disputes: [],
      rating: null,
      createdAt: isoOffset(-42 * HOUR),
      updatedAt: isoOffset(-5 * HOUR),
    },
    // 4. SC-04 / Active Dispute with Geotag Warning 850m (Inspektorat 3-Photo Tribunal)
    {
      id: 'rep-drn-44821',
      ticketCode: 'PST-DRN44821',
      reporterId: 'usr-warga-1',
      reporterName: 'Budi Santoso',
      isSecret: false,
      categoryId: 'cat-04',
      issueType: 'LINEAR',
      slaHours: 72,
      duplicateRadiusMeters: 750,
      geotagToleranceMeters: 500,
      opdUnitId: 'unit-dpupr',
      assignedOfficerId: 'usr-petugas-dpupr-2',
      resolutionTrack: 'OPERATIONAL',
      status: 'DISPUTED',
      currentCycle: 1,
      title: 'Saluran Drainase Tersumbat Depan Pasar Sidareja',
      descriptionSanitized:
        'Endapan lumpur dan sampah menyumbat gorong-gorong sisi selatan pasar sehingga air kotor meluap ke bahu jalan setiap hujan deras.',
      districtId: 'kec-sidareja',
      villageId: 'des-sidareja',
      latitude: -7.4842,
      longitude: 108.7924,
      addressHint: 'Jl. Raya Pasar Sidareja sisi selatan',
      upvoteCount: 31,
      upvoterIds: ['usr-warga-2'],
      watcherIds: ['usr-warga-2'],
      slaStartedAt: isoOffset(-64 * HOUR),
      slaCycleStartedAt: isoOffset(-64 * HOUR),
      slaPausedAt: isoOffset(-18 * HOUR),
      slaDeadlineAt: isoOffset(8 * HOUR),
      slaStoppedAt: null,
      signoffDeadlineAt: null,
      isSlaOverdue: false,
      isMilestoneOverdue: false,
      geotagWarning: true,
      isLate: false,
      officerLastNote: 'Pengerukan sedimen saluran selesai dilakukan oleh tim lapangan.',
      photos: [
        {
          id: 'ph-44821-b1',
          reportId: 'rep-drn-44821',
          type: 'BEFORE',
          cycle: 1,
          sequence: 1,
          url: '/images/drain-sidareja.jpg',
          capturedLat: -7.4842,
          capturedLng: 108.7924,
          uploadedAt: isoOffset(-68 * HOUR),
        },
        {
          id: 'ph-44821-a1',
          reportId: 'rep-drn-44821',
          type: 'AFTER',
          cycle: 1,
          sequence: 1,
          url: '/images/pju-night-alt.jpg',
          capturedLat: -7.4912,
          capturedLng: 108.7959,
          distanceMeters: 850,
          exifTimestamp: isoOffset(-19 * HOUR),
          geotagWarning: true,
          uploadedAt: isoOffset(-18 * HOUR),
        },
        {
          id: 'ph-44821-d1',
          reportId: 'rep-drn-44821',
          type: 'DISPUTE',
          cycle: 1,
          sequence: 1,
          url: '/images/drain-sidareja.jpg',
          capturedLat: -7.4843,
          capturedLng: 108.7925,
          uploadedAt: isoOffset(-12 * HOUR),
        },
      ],
      disputes: [
        {
          id: 'dsp-44821-1',
          reportId: 'rep-drn-44821',
          cycle: 1,
          citizenReason:
            'Foto yang diunggah petugas diambil di lokasi berbeda sejauh 850 meter. Saluran tepat di depan Pasar Sidareja masih penuh lumpur dan meluap saat hujan sore tadi.',
          raisedAt: isoOffset(-12 * HOUR),
          decision: 'PENDING',
        },
      ],
      rating: null,
      createdAt: isoOffset(-68 * HOUR),
      updatedAt: isoOffset(-12 * HOUR),
    },
    // 5. SC-06 / Overdue SLA (DLH)
    {
      id: 'rep-dlh-99102',
      ticketCode: 'PST-DLH99102',
      reporterId: 'usr-warga-2',
      reporterName: 'Siti Rahayu',
      isSecret: false,
      categoryId: 'cat-03',
      issueType: 'POINT',
      slaHours: 48,
      duplicateRadiusMeters: 200,
      geotagToleranceMeters: 100,
      opdUnitId: 'unit-dlh',
      assignedOfficerId: 'usr-petugas-dlh',
      resolutionTrack: 'OPERATIONAL',
      status: 'IN_PROGRESS',
      currentCycle: 1,
      title: 'Tumpukan Sampah Liar Tepi Jalan Raya Tritih Lor',
      descriptionSanitized:
        'Tumpukan sampah rumah tangga sepanjang 8 meter menumpuk di bahu jalan dekat jembatan Tritih Lor dan menimbulkan bau menyengat.',
      districtId: 'kec-jeruklegi',
      villageId: 'des-tritih-lor',
      latitude: -7.6148,
      longitude: 109.0192,
      addressHint: 'Jl. Raya Tritih Lor dekat jembatan',
      upvoteCount: 15,
      upvoterIds: ['usr-warga-1'],
      watcherIds: ['usr-warga-1'],
      slaStartedAt: isoOffset(-57 * HOUR),
      slaCycleStartedAt: isoOffset(-57 * HOUR),
      slaPausedAt: null,
      slaDeadlineAt: isoOffset(-9 * HOUR),
      slaStoppedAt: null,
      signoffDeadlineAt: null,
      isSlaOverdue: true,
      isMilestoneOverdue: false,
      geotagWarning: false,
      isLate: true,
      photos: [
        {
          id: 'ph-99102-b1',
          reportId: 'rep-dlh-99102',
          type: 'BEFORE',
          cycle: 1,
          sequence: 1,
          url: '/images/drain-sidareja.jpg',
          uploadedAt: isoOffset(-60 * HOUR),
        },
      ],
      disputes: [],
      rating: null,
      createdAt: isoOffset(-60 * HOUR),
      updatedAt: isoOffset(-9 * HOUR),
    },
    // 6. Admin DPUPR Inbox Ticket (ROUTED_TO_UNIT)
    {
      id: 'rep-inb-88210',
      ticketCode: 'PST-INB88210',
      reporterId: 'usr-warga-1',
      reporterName: 'Budi Santoso',
      isSecret: false,
      categoryId: 'cat-01',
      issueType: 'LINEAR',
      slaHours: 72,
      duplicateRadiusMeters: 750,
      geotagToleranceMeters: 500,
      opdUnitId: 'unit-dpupr',
      assignedOfficerId: null,
      resolutionTrack: null,
      status: 'ROUTED_TO_UNIT',
      currentCycle: 1,
      title: 'Jalan Berlubang Dalam Jalur Utama Kroya – Sampang',
      descriptionSanitized:
        'Lubang berdiameter 1,2 meter dengan kedalaman 15 cm tepat di jalur tengah arah Sampang, sudah menyebabkan dua pengendara motor terjatuh saat malam.',
      districtId: 'kec-kroya',
      villageId: 'des-kroya',
      latitude: -7.6328,
      longitude: 109.2471,
      addressHint: 'Jl. Jend. Sudirman Kroya arah Sampang',
      upvoteCount: 22,
      upvoterIds: ['usr-warga-2'],
      watcherIds: ['usr-warga-2'],
      slaStartedAt: null,
      slaCycleStartedAt: null,
      slaPausedAt: null,
      slaDeadlineAt: null,
      slaStoppedAt: null,
      signoffDeadlineAt: null,
      isSlaOverdue: false,
      isMilestoneOverdue: false,
      geotagWarning: false,
      isLate: false,
      photos: [
        {
          id: 'ph-88210-b1',
          reportId: 'rep-inb-88210',
          type: 'BEFORE',
          cycle: 1,
          sequence: 1,
          url: '/images/road-sadabumi.jpg',
          uploadedAt: isoOffset(-4 * HOUR),
        },
      ],
      disputes: [],
      rating: null,
      createdAt: isoOffset(-4 * HOUR),
      updatedAt: isoOffset(-4 * HOUR),
    },
    // 7. Admin Kecamatan Majenang Inbox Ticket (CAT-05 ready for Reroute or Assign)
    {
      id: 'rep-des-55012',
      ticketCode: 'PST-DES55012',
      reporterId: 'usr-warga-2',
      reporterName: 'Siti Rahayu',
      isSecret: false,
      categoryId: 'cat-05',
      issueType: 'POINT',
      slaHours: 72,
      duplicateRadiusMeters: 200,
      geotagToleranceMeters: 100,
      opdUnitId: 'unit-kec-majenang',
      assignedOfficerId: null,
      resolutionTrack: null,
      status: 'ROUTED_TO_UNIT',
      currentCycle: 1,
      title: 'Paving Gang Melati Ambles & Selokan RT 03 Mampet',
      descriptionSanitized:
        'Paving blok di mulut Gang Melati ambles sepanjang 3 meter dan penutup got pecah sehingga menyulitkan warga lansia lewat.',
      districtId: 'kec-majenang',
      villageId: 'des-sadabumi',
      latitude: -7.2955,
      longitude: 108.7611,
      addressHint: 'Gang Melati RT 03 RW 02, Desa Sadabumi',
      upvoteCount: 9,
      upvoterIds: [],
      watcherIds: [],
      slaStartedAt: null,
      slaCycleStartedAt: null,
      slaPausedAt: null,
      slaDeadlineAt: null,
      slaStoppedAt: null,
      signoffDeadlineAt: null,
      isSlaOverdue: false,
      isMilestoneOverdue: false,
      geotagWarning: false,
      isLate: false,
      photos: [
        {
          id: 'ph-55012-b1',
          reportId: 'rep-des-55012',
          type: 'BEFORE',
          cycle: 1,
          sequence: 1,
          url: '/images/drain-sidareja.jpg',
          uploadedAt: isoOffset(-6 * HOUR),
        },
      ],
      disputes: [],
      rating: null,
      createdAt: isoOffset(-6 * HOUR),
      updatedAt: isoOffset(-6 * HOUR),
    },
    // 8. Petugas Dishub Active Task (Yellow SLA zone 78%)
    {
      id: 'rep-pju-88412',
      ticketCode: 'PST-PJU88412',
      reporterId: 'usr-warga-2',
      reporterName: 'Siti Rahayu',
      isSecret: false,
      categoryId: 'cat-02',
      issueType: 'POINT',
      slaHours: 24,
      duplicateRadiusMeters: 200,
      geotagToleranceMeters: 100,
      opdUnitId: 'unit-dishub',
      assignedOfficerId: 'usr-petugas-dishub',
      resolutionTrack: 'OPERATIONAL',
      status: 'IN_PROGRESS',
      currentCycle: 1,
      title: 'Tiang Lampu PJU Miring Dekat Pertigaan Gumilir',
      descriptionSanitized:
        'Tiang lampu penerangan di sisi barat pertigaan Gumilir miring sekitar 20 derajat pasca hujan angin dan kabel menjuntai rendah.',
      districtId: 'kec-cilacap-utara',
      villageId: 'kel-gumilir',
      latitude: -7.6841,
      longitude: 109.0352,
      addressHint: 'Pertigaan Jl. Tentara Pelajar, Gumilir',
      upvoteCount: 14,
      upvoterIds: ['usr-warga-1'],
      watcherIds: ['usr-warga-1'],
      slaStartedAt: isoOffset(-19 * HOUR),
      slaCycleStartedAt: isoOffset(-19 * HOUR),
      slaPausedAt: null,
      slaDeadlineAt: isoOffset(5 * HOUR),
      slaStoppedAt: null,
      signoffDeadlineAt: null,
      isSlaOverdue: false,
      isMilestoneOverdue: false,
      geotagWarning: false,
      isLate: false,
      photos: [
        {
          id: 'ph-88412-b1',
          reportId: 'rep-pju-88412',
          type: 'BEFORE',
          cycle: 1,
          sequence: 1,
          url: '/images/pju-night-alt.jpg',
          uploadedAt: isoOffset(-21 * HOUR),
        },
      ],
      disputes: [],
      rating: null,
      createdAt: isoOffset(-21 * HOUR),
      updatedAt: isoOffset(-19 * HOUR),
    },
    // 9. Petugas Dishub Reopened by Audit Task (Cycle 2, isLate = true)
    {
      id: 'rep-rbu-33104',
      ticketCode: 'PST-RBU33104',
      reporterId: 'usr-warga-1',
      reporterName: 'Budi Santoso',
      isSecret: false,
      categoryId: 'cat-02',
      issueType: 'POINT',
      slaHours: 24,
      duplicateRadiusMeters: 200,
      geotagToleranceMeters: 100,
      opdUnitId: 'unit-dishub',
      assignedOfficerId: 'usr-petugas-dishub',
      resolutionTrack: 'OPERATIONAL',
      status: 'REOPENED_BY_AUDIT',
      currentCycle: 2,
      title: 'Rambu Larangan Parkir Roboh di Jl. Ahmad Yani',
      descriptionSanitized:
        'Tiang rambu lalu lintas roboh ke bahu trotoar depan pertokoan Jl. Ahmad Yani. Diperintahkan pemasangan ulang permanen oleh Inspektorat.',
      districtId: 'kec-cilacap-selatan',
      villageId: 'kel-sidakaya',
      latitude: -7.7372,
      longitude: 109.0081,
      addressHint: 'Jl. Ahmad Yani, Kel. Sidakaya',
      upvoteCount: 11,
      upvoterIds: [],
      watcherIds: [],
      slaStartedAt: isoOffset(-40 * HOUR),
      slaCycleStartedAt: isoOffset(-5 * HOUR),
      slaPausedAt: null,
      slaDeadlineAt: isoOffset(19 * HOUR),
      slaStoppedAt: null,
      signoffDeadlineAt: null,
      isSlaOverdue: false,
      isMilestoneOverdue: false,
      geotagWarning: false,
      isLate: true,
      photos: [
        {
          id: 'ph-33104-b1',
          reportId: 'rep-rbu-33104',
          type: 'BEFORE',
          cycle: 1,
          sequence: 1,
          url: '/images/pju-cilacap.jpg',
          uploadedAt: isoOffset(-44 * HOUR),
        },
        {
          id: 'ph-33104-a1',
          reportId: 'rep-rbu-33104',
          type: 'AFTER',
          cycle: 1,
          sequence: 1,
          url: '/images/pju-cilacap.jpg',
          distanceMeters: 18,
          geotagWarning: false,
          uploadedAt: isoOffset(-26 * HOUR),
        },
      ],
      disputes: [
        {
          id: 'dsp-33104-1',
          reportId: 'rep-rbu-33104',
          cycle: 1,
          citizenReason: 'Rambu hanya disandarkan ke pagar, belum dicor kembali sehingga miring lagi.',
          raisedAt: isoOffset(-20 * HOUR),
          decision: 'REOPENED',
          auditorId: 'usr-inspektorat',
          auditorLabel: 'Auditor · Inspektorat Daerah',
          auditNotes: 'Pemasangan belum permanen. Wajib dicor ulang dalam 24 jam.',
          reopenHours: 24,
          resolvedAt: isoOffset(-5 * HOUR),
        },
      ],
      rating: null,
      createdAt: isoOffset(-44 * HOUR),
      updatedAt: isoOffset(-5 * HOUR),
    },
    // 10. Milestone APBD Overdue (Inspektorat Milestone Tab)
    {
      id: 'rep-apb-71204',
      ticketCode: 'PST-APB71204',
      reporterId: 'usr-warga-2',
      reporterName: 'Siti Rahayu',
      isSecret: false,
      categoryId: 'cat-04',
      issueType: 'LINEAR',
      slaHours: 72,
      duplicateRadiusMeters: 750,
      geotagToleranceMeters: 500,
      opdUnitId: 'unit-dpupr',
      assignedOfficerId: null,
      resolutionTrack: 'APBD',
      status: 'BUDGET_SCHEDULED',
      currentCycle: 1,
      title: 'Rehabilitasi Tanggul Saluran Primer Desa Sidamulya',
      descriptionSanitized:
        'Tanggul saluran primer sepanjang 60 meter retak pasca banjir Wanareja dan membutuhkan pembangunan dinding penahan beton.',
      districtId: 'kec-wanareja',
      villageId: 'des-sidamulya',
      latitude: -7.3268,
      longitude: 108.6782,
      addressHint: 'Saluran Primer Dusun Sidamulya, Kec. Wanareja',
      upvoteCount: 38,
      upvoterIds: ['usr-warga-1'],
      watcherIds: ['usr-warga-1'],
      slaStartedAt: null,
      slaCycleStartedAt: null,
      slaPausedAt: null,
      slaDeadlineAt: null,
      slaStoppedAt: null,
      signoffDeadlineAt: null,
      isSlaOverdue: false,
      isMilestoneOverdue: true,
      geotagWarning: false,
      isLate: false,
      budgetSchedule: {
        fiscalYear: 2027,
        proposalRefNumber: 'RKA-DPUPR-2027/119',
        targetQuarter: 'Q1',
        estimatedBudget: 920000000,
        documentProofName: null,
        documentProofUrl: null,
        documentDeadlineAt: isoOffset(-2 * DAY),
        notes: 'Menunggu unggah dokumen bukti usulan RKA yang telah melewati batas 7 hari kerja.',
        scheduledAt: isoOffset(-14 * DAY),
        milestones: [],
      },
      photos: [
        {
          id: 'ph-71204-b1',
          reportId: 'rep-apb-71204',
          type: 'BEFORE',
          cycle: 1,
          sequence: 1,
          url: '/images/drain-sidareja.jpg',
          uploadedAt: isoOffset(-16 * DAY),
        },
      ],
      disputes: [],
      rating: null,
      createdAt: isoOffset(-16 * DAY),
      updatedAt: isoOffset(-2 * DAY),
    },
  ];

  // Generate 42 additional realistic Cilacap tickets (total 52 >= 50 per FR-049)
  const templates: Array<{
    catId: string;
    title: string;
    desc: string;
    photo: string;
    afterPhoto: string;
  }> = [
    {
      catId: 'cat-01',
      title: 'Tambal Lubang Aspal Jalur Antar Desa',
      desc: 'Permukaan aspal berlubang di tikungan utama dan tergenang air saat hujan, mengganggu kendaraan warga.',
      photo: '/images/road-sadabumi.jpg',
      afterPhoto: '/images/drain-after.jpg',
    },
    {
      catId: 'cat-02',
      title: 'Lampu Penerangan Jalan Umum Mati',
      desc: 'Lampu PJU di pinggir jalan utama padam sejak dua hari lalu sehingga simpang jalan gelap pada malam hari.',
      photo: '/images/pju-night-alt.jpg',
      afterPhoto: '/images/pju-after.jpg',
    },
    {
      catId: 'cat-03',
      title: 'Pohon Rawan Tumbang & Sampah Bahu Jalan',
      desc: 'Dahan pohon besar miring ke arah kabel jalan dan terdapat tumpukan sampah di bawahnya.',
      photo: '/images/drain-sidareja.jpg',
      afterPhoto: '/images/drain-after.jpg',
    },
    {
      catId: 'cat-04',
      title: 'Gorong-Gorong Tersumbat Sedimen Lumpur',
      desc: 'Saluran drainase pinggir jalan tersumbat endapan pasir sehingga air hujan meluap ke halaman warga.',
      photo: '/images/drain-sidareja.jpg',
      afterPhoto: '/images/drain-after.jpg',
    },
    {
      catId: 'cat-05',
      title: 'Perbaikan Penutup Selokan Gang Permukiman',
      desc: 'Pelat beton penutup got di dalam gang RT retak dan membahayakan pejalan kaki.',
      photo: '/images/road-sadabumi.jpg',
      afterPhoto: '/images/drain-after.jpg',
    },
    {
      catId: 'cat-06',
      title: 'Perbaikan Penerangan & Akses Sekolah Negeri',
      desc: 'Lampu selasar dan saluran air halaman sekolah negeri perlu perbaikan segera demi keselamatan siswa.',
      photo: '/images/pju-cilacap.jpg',
      afterPhoto: '/images/pju-after.jpg',
    },
    {
      catId: 'cat-07',
      title: 'Laporan Penundaan Layanan Loket Administrasi',
      desc: 'Pengurusan berkas layanan publik tertunda melebihi standar waktu tanpa kejelasan jadwal.',
      photo: '/images/drain-after.jpg',
      afterPhoto: '/images/drain-after.jpg',
    },
  ];

  const statusPool: TicketStatus[] = [
    'VERIFIED_CLOSED',
    'VERIFIED_CLOSED',
    'VERIFIED_CLOSED',
    'VERIFIED_CLOSED',
    'AUTO_VERIFIED_CLOSED',
    'AUTO_VERIFIED_CLOSED',
    'CLOSED_BY_AUDIT',
    'IN_PROGRESS',
    'IN_PROGRESS',
    'BUDGET_SCHEDULED',
    'ROUTED_TO_UNIT',
    'PENDING_CITIZEN_SIGN_OFF',
    'REJECTED',
  ];

  const generatedReports: Report[] = [];
  for (let i = 0; i < 42; i++) {
    const tpl = templates[i % templates.length];
    const cat = DEFAULT_CATEGORIES.find((c) => c.id === tpl.catId)!;
    const village = DEFAULT_VILLAGES[i % DEFAULT_VILLAGES.length];
    const district = DEFAULT_DISTRICTS.find((d) => d.id === village.districtId)!;
    const status = statusPool[i % statusPool.length];
    const isSecret = cat.code === 'CAT-07' && i % 2 === 0;
    const id = `rep-gen-${100 + i}`;
    const code = `PST-CL${String(104000 + i * 137).slice(0, 6)}`;
    const unitId =
      cat.code === 'CAT-05' ? (district.opdUnitId ?? 'unit-kec-majenang') : cat.defaultUnitId;
    const officerId =
      unitId === 'unit-dishub'
        ? 'usr-petugas-dishub'
        : unitId === 'unit-dlh'
          ? 'usr-petugas-dlh'
          : unitId.startsWith('unit-kec-')
            ? 'usr-petugas-kec-majenang'
            : 'usr-petugas-dpupr';

    const jitterLat = ((i % 7) - 3) * 0.0045;
    const jitterLng = ((i % 5) - 2) * 0.0045;
    const createdAgo = (4 + (i % 22)) * DAY;
    const isFinalResolved =
      status === 'VERIFIED_CLOSED' ||
      status === 'AUTO_VERIFIED_CLOSED' ||
      status === 'CLOSED_BY_AUDIT';
    const isLate = status === 'IN_PROGRESS' && i === 20;

    const photos: Report['photos'] = [
      {
        id: `ph-${id}-b1`,
        reportId: id,
        type: 'BEFORE',
        cycle: 1,
        sequence: 1,
        url: tpl.photo,
        uploadedAt: isoOffset(-createdAgo),
      },
    ];

    if (isFinalResolved || status === 'PENDING_CITIZEN_SIGN_OFF') {
      photos.push({
        id: `ph-${id}-a1`,
        reportId: id,
        type: 'AFTER',
        cycle: 1,
        sequence: 1,
        url: tpl.afterPhoto,
        distanceMeters: 25 + (i % 55),
        geotagWarning: false,
        uploadedAt: isoOffset(-(createdAgo - 16 * HOUR)),
      });
    }

    generatedReports.push({
      id,
      ticketCode: code,
      reporterId: i % 2 === 0 ? 'usr-warga-1' : 'usr-warga-2',
      reporterName: i % 2 === 0 ? 'Budi Santoso' : 'Siti Rahayu',
      isSecret,
      secretTokenHash: isSecret ? hashSecretToken(`TKN-SEC${i}-2027`) : null,
      categoryId: cat.id,
      issueType: cat.issueType,
      slaHours: cat.slaHours,
      duplicateRadiusMeters: cat.duplicateRadiusMeters,
      geotagToleranceMeters: cat.geotagToleranceMeters,
      opdUnitId: unitId,
      assignedOfficerId: status === 'ROUTED_TO_UNIT' || status === 'REJECTED' || status === 'BUDGET_SCHEDULED' ? null : officerId,
      resolutionTrack: status === 'BUDGET_SCHEDULED' ? 'APBD' : status === 'ROUTED_TO_UNIT' || status === 'REJECTED' ? null : 'OPERATIONAL',
      status,
      currentCycle: 1,
      title: `${tpl.title}, ${village.name}`,
      descriptionSanitized: `${tpl.desc} Lokasi berada di wilayah ${village.name}, Kecamatan ${district.name}.`,
      districtId: district.id,
      villageId: village.id,
      latitude: Number((district.lat + jitterLat).toFixed(5)),
      longitude: Number((district.lng + jitterLng).toFixed(5)),
      addressHint: `${village.name}, Kec. ${district.name}`,
      upvoteCount: isSecret ? 0 : 2 + ((i * 5) % 28),
      upvoterIds: [],
      watcherIds: [],
      slaStartedAt: status === 'IN_PROGRESS' || isFinalResolved || status === 'PENDING_CITIZEN_SIGN_OFF' ? isoOffset(-(createdAgo - 2 * HOUR)) : null,
      slaCycleStartedAt: status === 'IN_PROGRESS' || isFinalResolved || status === 'PENDING_CITIZEN_SIGN_OFF' ? isoOffset(-(createdAgo - 2 * HOUR)) : null,
      slaPausedAt: status === 'PENDING_CITIZEN_SIGN_OFF' ? isoOffset(-10 * HOUR) : null,
      slaDeadlineAt:
        status === 'IN_PROGRESS'
          ? isLate
            ? isoOffset(-6 * HOUR)
            : isoOffset(22 * HOUR)
          : isFinalResolved
            ? isoOffset(-(createdAgo - cat.slaHours * HOUR))
            : null,
      slaStoppedAt: isFinalResolved ? isoOffset(-(createdAgo - 20 * HOUR)) : null,
      signoffDeadlineAt: status === 'PENDING_CITIZEN_SIGN_OFF' ? isoOffset(52 * HOUR) : null,
      isSlaOverdue: isLate,
      isMilestoneOverdue: false,
      geotagWarning: false,
      isLate,
      rejectionReasonCode: status === 'REJECTED' ? 'OUT_OF_JURISDICTION' : null,
      rejectionNote:
        status === 'REJECTED'
          ? 'Jaringan gardu listrik merupakan kewenangan PLN dan berada di luar kewenangan Pemkab Cilacap.'
          : null,
      budgetSchedule:
        status === 'BUDGET_SCHEDULED'
          ? {
              fiscalYear: 2027,
              proposalRefNumber: `RKA-${cat.code}-2027/${200 + i}`,
              targetQuarter: (['Q1', 'Q2', 'Q3', 'Q4'] as const)[i % 4],
              estimatedBudget: 450000000,
              documentProofName: `Usulan_RKA_${code}.pdf`,
              documentDeadlineAt: isoOffset(3 * DAY),
              notes: 'Masuk daftar prioritas peningkatan infrastruktur tahun anggaran 2027.',
              scheduledAt: isoOffset(-(createdAgo - DAY)),
              milestones: [
                {
                  id: `ms-${id}-1`,
                  note: 'Survei teknis awal selesai dan dokumen usulan terverifikasi.',
                  quarterLabel: 'Q4 2026',
                  createdAt: isoOffset(-2 * DAY),
                  actorLabel: 'Admin Unit',
                },
              ],
            }
          : null,
      officerLastNote: isFinalResolved || status === 'PENDING_CITIZEN_SIGN_OFF' ? 'Perbaikan fisik di lapangan telah diselesaikan sesuai spesifikasi teknis.' : null,
      photos,
      disputes: [],
      rating:
        status === 'VERIFIED_CLOSED'
          ? {
              reportId: id,
              speedScore: 4 + (i % 2),
              physicalQualityScore: 4 + ((i + 1) % 2),
              comment: 'Penanganan cepat dan hasil perbaikan rapi.',
              createdAt: isoOffset(-(createdAgo - 22 * HOUR)),
            }
          : null,
      createdAt: isoOffset(-createdAgo),
      updatedAt: isoOffset(-(createdAgo - 20 * HOUR)),
    });
  }

  const reports = [...featuredReports, ...generatedReports];

  // Build consistent insert-only audit logs for all reports
  for (const r of reports) {
    const unit = units.find((u) => u.id === r.opdUnitId);
    const unitName = unit?.name ?? 'Unit Kerja';
    auditLogs.push({
      id: `aud-${r.id}-1`,
      reportId: r.id,
      ticketCode: r.ticketCode,
      actorId: r.reporterId,
      actorRole: 'WARGA',
      actorLabel: r.isSecret ? 'Pelapor Rahasia' : 'Warga Pelapor',
      actionType: 'SUBMITTED',
      fromStatus: null,
      toStatus: 'SUBMITTED',
      note: 'Laporan geospasial diterima beserta bukti foto awal.',
      createdAt: r.createdAt,
    });
    auditLogs.push({
      id: `aud-${r.id}-2`,
      reportId: r.id,
      ticketCode: r.ticketCode,
      actorId: null,
      actorRole: 'SYSTEM',
      actorLabel: 'Sistem Auto-Routing',
      actionType: 'ROUTED',
      fromStatus: 'SUBMITTED',
      toStatus: 'ROUTED_TO_UNIT',
      note: `Tiket diteruskan otomatis ke ${unitName} (SLA Jalur 1: ${r.slaHours} jam).`,
      createdAt: r.createdAt,
    });

    if (r.status === 'BUDGET_SCHEDULED' && r.budgetSchedule) {
      auditLogs.push({
        id: `aud-${r.id}-3`,
        reportId: r.id,
        ticketCode: r.ticketCode,
        actorId: null,
        actorRole: 'ADMIN_UNIT',
        actorLabel: `Admin Unit · ${unitName}`,
        actionType: 'BUDGET_SCHEDULED',
        fromStatus: 'ROUTED_TO_UNIT',
        toStatus: 'BUDGET_SCHEDULED',
        note: `Masuk jadwal anggaran ${r.budgetSchedule.fiscalYear} (${r.budgetSchedule.targetQuarter}), nomor dokumen ${r.budgetSchedule.proposalRefNumber}.`,
        createdAt: r.budgetSchedule.scheduledAt,
      });
    } else if (r.status === 'REJECTED') {
      auditLogs.push({
        id: `aud-${r.id}-3`,
        reportId: r.id,
        ticketCode: r.ticketCode,
        actorId: null,
        actorRole: 'ADMIN_UNIT',
        actorLabel: `Admin Unit · ${unitName}`,
        actionType: 'REJECTED',
        fromStatus: 'ROUTED_TO_UNIT',
        toStatus: 'REJECTED',
        note: r.rejectionNote ?? 'Laporan ditolak setelah verifikasi.',
        createdAt: r.updatedAt,
      });
    } else if (r.slaStartedAt) {
      auditLogs.push({
        id: `aud-${r.id}-3`,
        reportId: r.id,
        ticketCode: r.ticketCode,
        actorId: null,
        actorRole: 'ADMIN_UNIT',
        actorLabel: `Admin Unit · ${unitName}`,
        actionType: 'ASSIGNED',
        fromStatus: 'ROUTED_TO_UNIT',
        toStatus: 'IN_PROGRESS',
        note: `Petugas lapangan ditugaskan. Timer SLA ${r.slaHours} jam mulai berjalan.`,
        createdAt: r.slaStartedAt,
      });
    }

    const afterPhoto = r.photos.find((p) => p.type === 'AFTER');
    if (afterPhoto) {
      auditLogs.push({
        id: `aud-${r.id}-4`,
        reportId: r.id,
        ticketCode: r.ticketCode,
        actorId: r.assignedOfficerId,
        actorRole: 'PETUGAS',
        actorLabel: `Petugas Lapangan · ${unitName}`,
        actionType: 'EVIDENCE_SUBMITTED',
        fromStatus: 'IN_PROGRESS',
        toStatus: 'PENDING_CITIZEN_SIGN_OFF',
        note: `Foto bukti perbaikan diunggah.${afterPhoto.geotagWarning ? ` Peringatan geotag: jarak ${afterPhoto.distanceMeters} m.` : ''} SLA dijeda menunggu konfirmasi warga (72 jam).`,
        createdAt: afterPhoto.uploadedAt,
      });
    }

    if (r.status === 'VERIFIED_CLOSED') {
      auditLogs.push({
        id: `aud-${r.id}-5`,
        reportId: r.id,
        ticketCode: r.ticketCode,
        actorId: r.reporterId,
        actorRole: 'WARGA',
        actorLabel: r.isSecret ? 'Pelapor Rahasia' : 'Warga Pelapor',
        actionType: 'CITIZEN_APPROVED',
        fromStatus: 'PENDING_CITIZEN_SIGN_OFF',
        toStatus: 'VERIFIED_CLOSED',
        note: 'Pelapor menyetujui hasil perbaikan fisik. Tiket ditutup tuntas.',
        createdAt: r.updatedAt,
      });
    } else if (r.status === 'AUTO_VERIFIED_CLOSED') {
      auditLogs.push({
        id: `aud-${r.id}-5`,
        reportId: r.id,
        ticketCode: r.ticketCode,
        actorId: null,
        actorRole: 'SYSTEM',
        actorLabel: 'Sistem Pastara',
        actionType: 'AUTO_VERIFIED',
        fromStatus: 'PENDING_CITIZEN_SIGN_OFF',
        toStatus: 'AUTO_VERIFIED_CLOSED',
        note: 'Batas konfirmasi 72 jam berakhir tanpa sanggahan. Tiket ditutup otomatis.',
        createdAt: r.updatedAt,
      });
    } else if (r.status === 'DISPUTED' && r.disputes[0]) {
      auditLogs.push({
        id: `aud-${r.id}-5`,
        reportId: r.id,
        ticketCode: r.ticketCode,
        actorId: r.reporterId,
        actorRole: 'WARGA',
        actorLabel: 'Warga Pelapor',
        actionType: 'CITIZEN_REJECTED',
        fromStatus: 'PENDING_CITIZEN_SIGN_OFF',
        toStatus: 'DISPUTED',
        note: `Pelapor menolak klaim selesai: ${r.disputes[0].citizenReason}`,
        createdAt: r.disputes[0].raisedAt,
      });
    } else if (r.status === 'REOPENED_BY_AUDIT' && r.disputes[0]) {
      auditLogs.push({
        id: `aud-${r.id}-5`,
        reportId: r.id,
        ticketCode: r.ticketCode,
        actorId: 'usr-inspektorat',
        actorRole: 'INSPEKTORAT',
        actorLabel: 'Auditor · Inspektorat Daerah',
        actionType: 'AUDIT_REOPENED',
        fromStatus: 'DISPUTED',
        toStatus: 'REOPENED_BY_AUDIT',
        note: r.disputes[0].auditNotes ?? 'Diperintahkan pengerjaan ulang.',
        createdAt: r.disputes[0].resolvedAt ?? r.updatedAt,
      });
    } else if (r.status === 'CLOSED_BY_AUDIT') {
      auditLogs.push({
        id: `aud-${r.id}-5`,
        reportId: r.id,
        ticketCode: r.ticketCode,
        actorId: 'usr-inspektorat',
        actorRole: 'INSPEKTORAT',
        actorLabel: 'Auditor · Inspektorat Daerah',
        actionType: 'AUDIT_CLOSED',
        fromStatus: 'DISPUTED',
        toStatus: 'CLOSED_BY_AUDIT',
        note: 'Inspektorat memverifikasi klaim petugas sesuai fakta lapangan.',
        createdAt: r.updatedAt,
      });
    }
  }

  // Initial In-App Notifications (FR-043)
  notifications.push(
    {
      id: 'ntf-1',
      userId: 'usr-warga-1',
      reportId: 'rep-pju-20491',
      ticketCode: 'PST-PJU20491',
      title: 'Mohon konfirmasi penyelesaian',
      message: 'Petugas Dishub mengunggah bukti perbaikan lampu PJU Jl. Gatot Subroto. Sisa waktu konfirmasi 66 jam.',
      isRead: false,
      createdAt: isoOffset(-6 * HOUR),
    },
    {
      id: 'ntf-2',
      userId: 'usr-warga-1',
      reportId: 'rep-prd-17943',
      ticketCode: 'PST-PRD17943',
      title: 'Tiket rahasia siap dikonfirmasi',
      message: 'Disdikbud telah mengunggah bukti tindak lanjut pada laporan rahasia Anda.',
      isRead: false,
      createdAt: isoOffset(-5 * HOUR),
    },
    {
      id: 'ntf-3',
      userId: 'usr-admin-dpupr',
      reportId: 'rep-inb-88210',
      ticketCode: 'PST-INB88210',
      title: 'Laporan baru menunggu verifikasi',
      message: 'Jalan Berlubang Dalam Jalur Utama Kroya – Sampang masuk ke antrean DPUPR.',
      isRead: false,
      createdAt: isoOffset(-4 * HOUR),
    },
    {
      id: 'ntf-4',
      userId: 'usr-petugas-dishub',
      reportId: 'rep-pju-88412',
      ticketCode: 'PST-PJU88412',
      title: 'Peringatan SLA Zona Kuning',
      message: 'Tiket Tiang Lampu PJU Miring Gumilir telah melampaui 70% batas waktu.',
      isRead: false,
      createdAt: isoOffset(-2 * HOUR),
    },
    {
      id: 'ntf-5',
      userId: 'usr-inspektorat',
      reportId: 'rep-drn-44821',
      ticketCode: 'PST-DRN44821',
      title: 'Sengketa baru membutuhkan putusan audit',
      message: 'Warga menolak klaim perbaikan drainase Pasar Sidareja (peringatan geotag 850 m).',
      isRead: false,
      createdAt: isoOffset(-12 * HOUR),
    },
    {
      id: 'ntf-6',
      userId: 'usr-inspektorat',
      reportId: 'rep-dlh-99102',
      ticketCode: 'PST-DLH99102',
      title: 'Pelanggaran SLA Overdue',
      message: 'Tiket Sampah Liar Tritih Lor (DLH) melewati tenggat 48 jam.',
      isRead: false,
      createdAt: isoOffset(-9 * HOUR),
    },
  );

  return {
    users,
    passwords,
    units,
    categories: structuredClone(DEFAULT_CATEGORIES),
    districts: structuredClone(DEFAULT_DISTRICTS),
    villages: structuredClone(DEFAULT_VILLAGES),
    reports,
    auditLogs,
    notifications,
  };
}
