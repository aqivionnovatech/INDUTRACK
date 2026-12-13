import { db } from "../db.js";

const REPORT_COLUMNS = `
  r.id,
  r.report_no AS reportNo,
  r.title,
  r.category,
  r.description,
  r.photo_path AS photoPath,
  r.status,
  r.rejection_reason AS rejectionReason,
  r.created_at AS createdAt,
  r.updated_at AS updatedAt,
  f.id AS facilityId,
  f.name AS facilityName,
  f.location AS facilityLocation,
  f.category AS facilityCategory,
  f.condition AS facilityCondition
`;

function nextReportNumber(year) {
  const prefix = `RPT-${year}-`;
  const row = db
    .prepare(
      `SELECT report_no AS reportNo
       FROM reports
       WHERE report_no LIKE ?
       ORDER BY report_no DESC
       LIMIT 1`,
    )
    .get(`${prefix}%`);

  let sequence = 1;
  if (row?.reportNo) {
    const parsed = Number.parseInt(row.reportNo.slice(prefix.length), 10);
    if (Number.isFinite(parsed) && parsed > 0) sequence = parsed + 1;
  }

  return `${prefix}${String(sequence).padStart(4, "0")}`;
}

export function createReport({
  studentId,
  facilityId,
  category,
  title,
  description,
  photoPath,
  changedBy = "Siswa",
}) {
  const now = new Date().toISOString();
  const year = new Date(now).getFullYear();

  db.exec("BEGIN IMMEDIATE");

  try {
    const reportNo = nextReportNumber(year);

    const result = db
      .prepare(
        `INSERT INTO reports
           (report_no, student_id, facility_id, title, category, description,
            photo_path, status, rejection_reason, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'menunggu', NULL, ?, ?)`,
      )
      .run(
        reportNo,
        studentId,
        facilityId,
        title,
        category,
        description,
        photoPath,
        now,
        now,
      );

    const reportId = Number(result.lastInsertRowid);

    db.prepare(
      `INSERT INTO report_status_logs
         (report_id, from_status, to_status, note, changed_by, created_at)
       VALUES (?, NULL, 'menunggu', ?, ?, ?)`,
    ).run(
      reportId,
      "Laporan diterima sistem dan menunggu verifikasi.",
      changedBy,
      now,
    );

    db.exec("COMMIT");
    return findReportByIdForStudent(reportId, studentId);
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function findReportByIdForStudent(reportId, studentId) {
  const row = db
    .prepare(
      `SELECT ${REPORT_COLUMNS}
       FROM reports r
       JOIN facilities f ON f.id = r.facility_id
       WHERE r.id = ? AND r.student_id = ?`,
    )
    .get(reportId, studentId);

  return row ? { ...row } : null;
}

export function listReportsForStudent(
  studentId,
  { status = "", q = "", limit = 50, offset = 0 } = {},
) {
  const clauses = ["r.student_id = ?"];
  const params = [studentId];

  if (status) {
    clauses.push("r.status = ?");
    params.push(status);
  }

  if (q) {
    clauses.push("(r.title LIKE ? OR r.report_no LIKE ? OR f.name LIKE ?)");
    const like = `%${q}%`;
    params.push(like, like, like);
  }

  const where = `WHERE ${clauses.join(" AND ")}`;

  const total = Number(
    db
      .prepare(
        `SELECT COUNT(*) AS total
         FROM reports r
         JOIN facilities f ON f.id = r.facility_id
         ${where}`,
      )
      .get(...params)?.total ?? 0,
  );

  const reports = db
    .prepare(
      `SELECT ${REPORT_COLUMNS}
       FROM reports r
       JOIN facilities f ON f.id = r.facility_id
       ${where}
       ORDER BY r.created_at DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...params, limit, offset)
    .map((row) => ({ ...row }));

  return { reports, total };
}

export function findReportDetailForStudent(reportId, studentId) {
  const report = findReportByIdForStudent(reportId, studentId);
  if (!report) return null;

  const logs = db
    .prepare(
      `SELECT id,
              from_status AS fromStatus,
              to_status AS toStatus,
              note,
              changed_by AS changedBy,
              created_at AS createdAt
       FROM report_status_logs
       WHERE report_id = ?
       ORDER BY created_at ASC`,
    )
    .all(reportId)
    .map((row) => ({ ...row }));

  return { ...report, logs };
}

export function findReportPhoto(reportId, studentId) {
  const row = db
    .prepare(
      `SELECT id, photo_path AS photoPath
       FROM reports
       WHERE id = ? AND student_id = ?`,
    )
    .get(reportId, studentId);

  return row ? { ...row } : null;
}
