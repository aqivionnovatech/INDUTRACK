import { db } from "../db.js";

const STATUSES = ["menunggu", "diproses", "selesai", "ditolak"];

function toCount(value) {
  return Number(value ?? 0);
}

export function getReportStats(studentId) {
  const rows = db
    .prepare(
      `SELECT status, COUNT(*) AS total
       FROM reports
       WHERE student_id = ?
       GROUP BY status`,
    )
    .all(studentId);

  const counts = Object.fromEntries(STATUSES.map((status) => [status, 0]));
  for (const row of rows) {
    if (row.status in counts) {
      counts[row.status] = toCount(row.total);
    }
  }

  return {
    total: Object.values(counts).reduce((sum, value) => sum + value, 0),
    ...counts,
  };
}

export function getReportsByStatus(studentId, status, limit = 3) {
  return db
    .prepare(
      `SELECT
         r.id,
         r.report_no AS reportNo,
         r.title,
         r.category,
         r.status,
         r.created_at AS createdAt,
         r.updated_at AS updatedAt,
         f.name AS facilityName,
         f.location AS facilityLocation
       FROM reports r
       JOIN facilities f ON f.id = r.facility_id
       WHERE r.student_id = ? AND r.status = ?
       ORDER BY r.updated_at DESC
       LIMIT ?`,
    )
    .all(studentId, status, limit)
    .map((row) => ({ ...row }));
}

export function getRecentActivity(studentId, limit = 6) {
  return db
    .prepare(
      `SELECT
         l.id,
         l.from_status AS fromStatus,
         l.to_status AS toStatus,
         l.note,
         l.created_at AS createdAt,
         r.report_no AS reportNo,
         r.title,
         f.name AS facilityName
       FROM report_status_logs l
       JOIN reports r ON r.id = l.report_id
       JOIN facilities f ON f.id = r.facility_id
       WHERE r.student_id = ?
       ORDER BY l.created_at DESC
       LIMIT ?`,
    )
    .all(studentId, limit)
    .map((row) => ({ ...row }));
}

export function getFacilitySummary() {
  const rows = db
    .prepare(
      `SELECT condition, COUNT(*) AS total
       FROM facilities
       GROUP BY condition`,
    )
    .all();

  const summary = {
    total: 0,
    baik: 0,
    perluPerbaikan: 0,
    rusak: 0,
  };

  for (const row of rows) {
    const count = toCount(row.total);
    summary.total += count;

    if (row.condition === "baik") summary.baik = count;
    if (row.condition === "perlu_perbaikan") summary.perluPerbaikan = count;
    if (row.condition === "rusak") summary.rusak = count;
  }

  return summary;
}

export function getUnreadNotificationCount(studentId) {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS total
       FROM notifications
       WHERE student_id = ? AND is_read = 0`,
    )
    .get(studentId);

  return toCount(row?.total);
}
