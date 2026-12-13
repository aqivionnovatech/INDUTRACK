import bcrypt from "bcryptjs";
import { db } from "../server/db.js";

const args = process.argv.slice(2);

function flag(name) {
  return args.includes(`--${name}`);
}

function option(name, fallback) {
  const prefix = `--${name}=`;
  const found = args.find((arg) => arg.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

const reset = flag("reset");
const studentInput = {
  nis: option("nis", "12345678"),
  fullName: option("name", "Aisyah Putri Ramadhani"),
  className: option("class", "XI"),
  major: option("major", "Rekayasa Perangkat Lunak"),
  password: option("password", "Siswa#2026"),
};

if (studentInput.password.length < 8) {
  console.error("Password seed minimal 8 karakter.");
  process.exit(1);
}

const now = Date.now();
const iso = (daysAgo = 0, hoursAgo = 0) =>
  new Date(now - daysAgo * 86_400_000 - hoursAgo * 3_600_000).toISOString();

const facilities = [
  {
    code: "FAS-001",
    name: "Proyektor Ruang 10",
    location: "Gedung A - Ruang 10",
    category: "Elektronik",
    condition: "perlu_perbaikan",
    description: "Proyektor menyala, tetapi gambar tampak redup dan berkedip.",
  },
  {
    code: "FAS-002",
    name: "AC Lab Komputer 2",
    location: "Gedung B - Laboratorium Komputer",
    category: "Elektronik",
    condition: "rusak",
    description: "AC tidak mengeluarkan udara dingin sejak minggu lalu.",
  },
  {
    code: "FAS-003",
    name: "Kran Air Toilet Lantai 1",
    location: "Gedung Utama - Toilet Lantai 1",
    category: "Sanitasi",
    condition: "baik",
    description: "Kran sudah diganti dan berfungsi normal.",
  },
  {
    code: "FAS-004",
    name: "Kursi Perpustakaan",
    location: "Gedung C - Perpustakaan",
    category: "Furnitur",
    condition: "perlu_perbaikan",
    description: "Dua kursi memiliki kaki yang goyang.",
  },
  {
    code: "FAS-005",
    name: "Rak Buku Perpustakaan",
    location: "Gedung C - Perpustakaan",
    category: "Furnitur",
    condition: "baik",
    description: "Rak buku dalam kondisi rapi dan kokoh.",
  },
  {
    code: "FAS-006",
    name: "Ring Basket Lapangan",
    location: "Area Lapangan",
    category: "Olahraga",
    condition: "baik",
    description: "Jaring ring sudah diganti.",
  },
  {
    code: "FAS-007",
    name: "Lampu Ruang Kelas 7A",
    location: "Gedung A - Ruang 7A",
    category: "Elektronik",
    condition: "perlu_perbaikan",
    description: "Sebagian lampu tidak menyala saat pagi.",
  },
  {
    code: "FAS-008",
    name: "Meja Lab Biologi 4",
    location: "Gedung B - Laboratorium Biologi",
    category: "Furnitur",
    condition: "rusak",
    description: "Permukaan meja retak dan mudah bergeser.",
  },
  {
    code: "FAS-009",
    name: "Pintu Ruang Guru",
    location: "Gedung Utama - Ruang Guru",
    category: "Bangunan",
    condition: "baik",
    description: "Pintu dan kunci berfungsi dengan baik.",
  },
];

const reports = [
  {
    reportNo: "RPT-2026-0001",
    facilityCode: "FAS-001",
    title: "Proyektor kelas tidak menampilkan gambar dengan jelas",
    category: "Elektronik",
    description:
      "Saat kegiatan belajar, proyektor menyala tetapi gambar sangat redup dan berkedip. Materi presentasi sulit dibaca siswa.",
    status: "diproses",
    createdAt: iso(3),
    updatedAt: iso(1),
    logs: [
      {
        from: null,
        to: "menunggu",
        note: "Laporan diterima sistem.",
        by: "Sistem",
        at: iso(3),
      },
      {
        from: "menunggu",
        to: "diproses",
        note: "Laporan diverifikasi dan diteruskan ke teknisi.",
        by: "Teknisi Sarpras",
        at: iso(1),
      },
    ],
    notifications: [
      {
        type: "status",
        title: "Laporan sedang diproses",
        message:
          "Laporan RPT-2026-0001 telah diverifikasi dan sedang ditangani teknisi.",
        isRead: 0,
        createdAt: iso(1),
      },
    ],
  },
  {
    reportNo: "RPT-2026-0002",
    facilityCode: "FAS-003",
    title: "Kran air toilet bocor terus menerus",
    category: "Sanitasi",
    description:
      "Kran air tidak dapat ditutup rapat sehingga air terus mengalir dan membuat lantai basah.",
    status: "selesai",
    createdAt: iso(8),
    updatedAt: iso(5),
    logs: [
      {
        from: null,
        to: "menunggu",
        note: "Laporan diterima sistem.",
        by: "Sistem",
        at: iso(8),
      },
      {
        from: "menunggu",
        to: "diproses",
        note: "Teknisi dijadwalkan melakukan perbaikan.",
        by: "Teknisi Sarpras",
        at: iso(7),
      },
      {
        from: "diproses",
        to: "selesai",
        note: "Kran sudah diganti dan diuji. Kondisi normal.",
        by: "Teknisi Sarpras",
        at: iso(5),
      },
    ],
    notifications: [
      {
        type: "completed",
        title: "Laporan selesai ditangani",
        message:
          "Perbaikan untuk laporan RPT-2026-0002 telah selesai. Terima kasih atas laporannya.",
        isRead: 0,
        createdAt: iso(5),
      },
    ],
  },
  {
    reportNo: "RPT-2026-0003",
    facilityCode: "FAS-004",
    title: "Kursi perpustakaan goyang dan berisiko patah",
    category: "Furnitur",
    description:
      "Dua kursi di area baca memiliki kaki yang goyang. Siswa khawatir kursi patah saat digunakan.",
    status: "menunggu",
    createdAt: iso(0, 5),
    updatedAt: iso(0, 5),
    logs: [
      {
        from: null,
        to: "menunggu",
        note: "Laporan diterima sistem dan menunggu verifikasi.",
        by: "Sistem",
        at: iso(0, 5),
      },
    ],
    notifications: [],
  },
  {
    reportNo: "RPT-2026-0004",
    facilityCode: "FAS-002",
    title: "AC laboratorium komputer tidak dingin",
    category: "Elektronik",
    description:
      "AC di Lab Komputer 2 tidak mengeluarkan udara dingin sehingga ruangan panas saat praktik.",
    status: "ditolak",
    rejectionReason:
      "Laporan duplikat dengan laporan RPT-2025-0198 yang masih dalam proses perbaikan.",
    createdAt: iso(12),
    updatedAt: iso(11),
    logs: [
      {
        from: null,
        to: "menunggu",
        note: "Laporan diterima sistem.",
        by: "Sistem",
        at: iso(12),
      },
      {
        from: "menunggu",
        to: "ditolak",
        note: "Laporan duplikat dengan laporan RPT-2025-0198.",
        by: "Teknisi Sarpras",
        at: iso(11),
      },
    ],
    notifications: [
      {
        type: "rejected",
        title: "Laporan ditolak",
        message:
          "Laporan RPT-2026-0004 ditolak karena duplikat. Silakan pantau laporan sebelumnya.",
        isRead: 1,
        createdAt: iso(11),
      },
    ],
  },
  {
    reportNo: "RPT-2026-0005",
    facilityCode: "FAS-006",
    title: "Jaring ring basket sobek",
    category: "Olahraga",
    description:
      "Jaring ring basket di lapangan utama sobek sehingga bola sering tersangkut.",
    status: "selesai",
    createdAt: iso(22),
    updatedAt: iso(18),
    logs: [
      {
        from: null,
        to: "menunggu",
        note: "Laporan diterima sistem.",
        by: "Sistem",
        at: iso(22),
      },
      {
        from: "menunggu",
        to: "diproses",
        note: "Penggantian jaring dijadwalkan.",
        by: "Teknisi Sarpras",
        at: iso(20),
      },
      {
        from: "diproses",
        to: "selesai",
        note: "Jaring ring sudah diganti.",
        by: "Teknisi Sarpras",
        at: iso(18),
      },
    ],
    notifications: [
      {
        type: "completed",
        title: "Laporan selesai ditangani",
        message:
          "Perbaikan untuk laporan RPT-2026-0005 telah selesai. Terima kasih atas laporannya.",
        isRead: 1,
        createdAt: iso(18),
      },
    ],
  },
];

const insertStudent = db.prepare(
  `INSERT INTO students (nis, full_name, class_name, major, password_hash, created_at, updated_at)
   VALUES (?, ?, ?, ?, ?, ?, ?)
   ON CONFLICT(nis) DO NOTHING`,
);

const findStudent = db.prepare(`SELECT * FROM students WHERE nis = ?`);

const insertFacility = db.prepare(
  `INSERT INTO facilities (code, name, location, category, condition, description, created_at, updated_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?)
   ON CONFLICT(code) DO NOTHING`,
);

const findFacility = db.prepare(`SELECT * FROM facilities WHERE code = ?`);

const findReport = db.prepare(`SELECT * FROM reports WHERE report_no = ?`);

const insertReport = db.prepare(
  `INSERT INTO reports
     (report_no, student_id, facility_id, title, category, description, photo_path,
      status, rejection_reason, created_at, updated_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
);

const insertLog = db.prepare(
  `INSERT INTO report_status_logs (report_id, from_status, to_status, note, changed_by, created_at)
   VALUES (?, ?, ?, ?, ?, ?)`,
);

const countNotifications = db.prepare(
  `SELECT COUNT(*) AS total FROM notifications WHERE report_id = ? AND type = ?`,
);

const insertNotification = db.prepare(
  `INSERT INTO notifications (student_id, report_id, type, title, message, is_read, created_at)
   VALUES (?, ?, ?, ?, ?, ?, ?)`,
);

function clearAll() {
  db.exec(`
    DELETE FROM notifications;
    DELETE FROM report_status_logs;
    DELETE FROM reports;
    DELETE FROM facilities;
    DELETE FROM students;
    DELETE FROM sqlite_sequence;
  `);
}

async function run() {
  const passwordHash = await bcrypt.hash(studentInput.password, 12);

  db.exec("BEGIN");
  try {
    if (reset) clearAll();

    insertStudent.run(
      studentInput.nis,
      studentInput.fullName,
      studentInput.className,
      studentInput.major,
      passwordHash,
      iso(60),
      iso(0),
    );

    const student = findStudent.get(studentInput.nis);
    if (!student) throw new Error("Gagal membuat akun siswa seed.");

    for (const facility of facilities) {
      insertFacility.run(
        facility.code,
        facility.name,
        facility.location,
        facility.category,
        facility.condition,
        facility.description,
        iso(90),
        iso(0),
      );
    }

    for (const report of reports) {
      if (findReport.get(report.reportNo)) continue;

      const facility = findFacility.get(report.facilityCode);
      if (!facility) {
        throw new Error(`Fasilitas ${report.facilityCode} tidak ditemukan.`);
      }

      const result = insertReport.run(
        report.reportNo,
        student.id,
        facility.id,
        report.title,
        report.category,
        report.description,
        null,
        report.status,
        report.rejectionReason ?? null,
        report.createdAt,
        report.updatedAt,
      );

      const reportId = Number(result.lastInsertRowid);

      for (const log of report.logs) {
        insertLog.run(
          reportId,
          log.from,
          log.to,
          log.note,
          log.by,
          log.at,
        );
      }

      for (const notification of report.notifications) {
        const existing = countNotifications.get(reportId, notification.type);
        if (Number(existing?.total ?? 0) > 0) continue;

        insertNotification.run(
          student.id,
          reportId,
          notification.type,
          notification.title,
          notification.message,
          notification.isRead,
          notification.createdAt,
        );
      }
    }

    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  const counts = {
    students: db.prepare("SELECT COUNT(*) AS total FROM students").get().total,
    facilities: db.prepare("SELECT COUNT(*) AS total FROM facilities").get()
      .total,
    reports: db.prepare("SELECT COUNT(*) AS total FROM reports").get().total,
    notifications: db
      .prepare("SELECT COUNT(*) AS total FROM notifications")
      .get().total,
  };

  console.log("\nSeed InduTrack selesai.");
  console.log(`  Siswa       : ${counts.students}`);
  console.log(`  Fasilitas   : ${counts.facilities}`);
  console.log(`  Laporan     : ${counts.reports}`);
  console.log(`  Notifikasi  : ${counts.notifications}`);
  console.log("\nAkun uji:");
  console.log(`  NIS         : ${studentInput.nis}`);
  console.log(`  Password    : ${studentInput.password}`);
  console.log(`  Nama        : ${studentInput.fullName}`);
  console.log(`  Kelas/Jurusan: ${studentInput.className} / ${studentInput.major}`);
  console.log("\nJalankan: npm start");
}

run().catch((error) => {
  console.error("Seed gagal:", error);
  process.exit(1);
});
