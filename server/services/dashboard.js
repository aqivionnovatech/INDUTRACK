import { findStudentById } from "../repositories/students.js";
import {
  getFacilitySummary,
  getRecentActivity,
  getReportStats,
  getReportsByStatus,
  getUnreadNotificationCount,
} from "../repositories/dashboard.js";

export function getStudentDashboard(studentId) {
  const profile = findStudentById(studentId);
  if (!profile) return null;

  const reportStats = getReportStats(studentId);

  return {
    profile,
    stats: {
      ...reportStats,
      unreadNotifications: getUnreadNotificationCount(studentId),
    },
    inProgress: getReportsByStatus(studentId, "diproses", 3),
    completed: getReportsByStatus(studentId, "selesai", 3),
    recentActivity: getRecentActivity(studentId, 6),
    facilities: getFacilitySummary(),
    generatedAt: new Date().toISOString(),
  };
}
