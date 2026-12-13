import { Router } from "express";
import { requireStudent } from "../middleware/auth.js";
import { getStudentDashboard } from "../services/dashboard.js";

const router = Router();

router.get("/dashboard", requireStudent, (req, res) => {
  const dashboard = getStudentDashboard(req.session.studentId);

  if (!dashboard) {
    req.session = null;
    return res.status(401).json({
      error: {
        code: "UNAUTHENTICATED",
        message: "Akun siswa tidak ditemukan. Silakan masuk kembali.",
      },
    });
  }

  return res.json({ data: dashboard });
});

export default router;
