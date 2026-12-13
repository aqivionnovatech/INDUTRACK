import { db } from "../db.js";

const PUBLIC_COLUMNS = `
  id,
  nis,
  full_name AS fullName,
  class_name AS className,
  major,
  created_at AS createdAt
`;

export function findStudentByNis(nis) {
  return (
    db
      .prepare(
        `SELECT ${PUBLIC_COLUMNS}, password_hash AS passwordHash
         FROM students
         WHERE nis = ?`,
      )
      .get(nis) ?? null
  );
}

export function findStudentById(id) {
  return (
    db
      .prepare(`SELECT ${PUBLIC_COLUMNS} FROM students WHERE id = ?`)
      .get(id) ?? null
  );
}

export function updateStudentPassword(id, passwordHash) {
  db.prepare(
    `UPDATE students
     SET password_hash = ?, updated_at = ?
     WHERE id = ?`,
  ).run(passwordHash, new Date().toISOString(), id);
}
