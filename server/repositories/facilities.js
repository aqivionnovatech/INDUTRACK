import { db } from "../db.js";

const FACILITY_COLUMNS = `
  f.id,
  f.code,
  f.name,
  f.location,
  f.category,
  f.condition,
  f.description,
  f.created_at AS createdAt,
  f.updated_at AS updatedAt,
  (
    SELECT COUNT(*)
    FROM reports r
    WHERE r.facility_id = f.id
      AND r.status IN ('menunggu', 'diproses')
  ) AS activeReports
`;

const CONDITIONS = new Set(["baik", "perlu_perbaikan", "rusak"]);

function escapeLike(value) {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

export function listFacilities({ q = "", condition = "", category = "" } = {}) {
  const clauses = [];
  const params = [];

  if (q) {
    const needle = `%${escapeLike(q)}%`;
    clauses.push(
      "(f.name LIKE ? ESCAPE '\\' OR f.location LIKE ? ESCAPE '\\' OR f.code LIKE ? ESCAPE '\\' OR f.category LIKE ? ESCAPE '\\')",
    );
    params.push(needle, needle, needle, needle);
  }

  if (CONDITIONS.has(condition)) {
    clauses.push("f.condition = ?");
    params.push(condition);
  }

  if (category) {
    clauses.push("f.category = ?");
    params.push(category);
  }

  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";

  return db
    .prepare(
      `SELECT ${FACILITY_COLUMNS}
       FROM facilities f
       ${where}
       ORDER BY
         CASE f.condition
           WHEN 'rusak' THEN 0
           WHEN 'perlu_perbaikan' THEN 1
           ELSE 2
         END,
         f.name COLLATE NOCASE ASC`,
    )
    .all(...params)
    .map((row) => ({ ...row, activeReports: Number(row.activeReports ?? 0) }));
}

export function findFacilityById(id) {
  const row = db
    .prepare(`SELECT ${FACILITY_COLUMNS} FROM facilities f WHERE f.id = ?`)
    .get(id);

  if (!row) return null;
  return { ...row, activeReports: Number(row.activeReports ?? 0) };
}

export function listFacilityCategories() {
  return db
    .prepare(
      `SELECT DISTINCT category
       FROM facilities
       WHERE category <> ''
       ORDER BY category COLLATE NOCASE ASC`,
    )
    .all()
    .map((row) => row.category);
}

export function listStudentReportsForFacility(studentId, facilityId, limit = 5) {
  return db
    .prepare(
      `SELECT
         r.id,
         r.report_no AS reportNo,
         r.title,
         r.status,
         r.created_at AS createdAt,
         r.updated_at AS updatedAt
       FROM reports r
       WHERE r.student_id = ? AND r.facility_id = ?
       ORDER BY r.created_at DESC
       LIMIT ?`,
    )
    .all(studentId, facilityId, limit)
    .map((row) => ({ ...row }));
}
