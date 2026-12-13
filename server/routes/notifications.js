import { Router } from "express";
import { requireStudent } from "../middleware/auth.js";
import { getUnreadNotificationCount } from "../repositories/dashboard.js";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../repositories/notifications.js";

const router = Router();

function parseId(value) {
  const id = Number.parseInt(value, 10);
  return Number.isInteger(id) && id > 0 ? id : null;
}

router.get("/", requireStudent, (req, res) => {
  const studentId = req.session.studentId;

  return res.json({
    data: {
      notifications: listNotifications(studentId),
      unread: getUnreadNotificationCount(studentId),
    },
  });
});

router.post("/read-all", requireStudent, (req, res) => {
  const studentId = req.session.studentId;
  const updated = markAllNotificationsRead(studentId);

  return res.json({ data: { updated, unread: 0 } });
});

router.post("/:id/read", requireStudent, (req, res) => {
  const notificationId = parseId(req.params.id);

  if (!notificationId) {
    return res.status(400).json({
      error: {
        code: "INVALID_NOTIFICATION_ID",
        message: "ID notifikasi tidak valid.",
      },
    });
  }

  const studentId = req.session.studentId;
  markNotificationRead(notificationId, studentId);

  return res.json({
    data: { unread: getUnreadNotificationCount(studentId) },
  });
});

export default router;
