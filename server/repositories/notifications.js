import { db } from "../db.js";

export function listNotifications(studentId, limit = 50) {
  return db
    .prepare(
      `SELECT
         n.id,
         n.type,
         n.title,
         n.message,
         n.is_read AS isRead,
         n.created_at AS createdAt,
         n.report_id AS reportId,
         r.report_no AS reportNo,
         r.status AS reportStatus
       FROM notifications n
       LEFT JOIN reports r ON r.id = n.report_id
       WHERE n.student_id = ?
       ORDER BY n.created_at DESC
       LIMIT ?`,
    )
    .all(studentId, limit)
    .map((row) => ({ ...row, isRead: Number(row.isRead) > 0 }));
}

export function markNotificationRead(notificationId, studentId) {
  const result = db
    .prepare(
      `UPDATE notifications
       SET is_read = 1
       WHERE id = ? AND student_id = ? AND is_read = 0`,
    )
    .run(notificationId, studentId);

  return Number(result.changes) > 0;
}

export function markAllNotificationsRead(studentId) {
  const result = db
    .prepare(
      `UPDATE notifications
       SET is_read = 1
       WHERE student_id = ? AND is_read = 0`,
    )
    .run(studentId);

  return Number(result.changes);
}
