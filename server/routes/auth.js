import { Router } from "express";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import { requireAuth, requireStudent } from "../middleware/auth.js";
import {
  findStudentByNis,
  findStudentById,
  updateStudentPassword,
} from "../repositories/students.js";
import {
  changePasswordSchema,
  formatValidationIssues,
  loginSchema,
} from "../validation/schemas.js";

const router = Router();

const DUMMY_HASH = bcrypt.hashSync("indutrack-dummy-password", 12);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    error: {
      code: "TOO_MANY_ATTEMPTS",
      message: "Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit.",
    },
  },
});

router.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Data login belum lengkap atau tidak valid.",
          details: formatValidationIssues(parsed.error),
        },
      });
    }

    const { nis, password } = parsed.data;
    const student = findStudentByNis(nis);

    const passwordMatches = await bcrypt.compare(
      password,
      student?.passwordHash ?? DUMMY_HASH,
    );

    if (!student || !passwordMatches) {
      return res.status(401).json({
        error: {
          code: "INVALID_CREDENTIALS",
          message: "NIS atau password tidak sesuai.",
        },
      });
    }

    req.session.studentId = student.id;
    req.session.role = "student";
    req.session.authenticatedAt = new Date().toISOString();

    return res.json({
      data: {
        student: {
          id: student.id,
          nis: student.nis,
          fullName: student.fullName,
          className: student.className,
          major: student.major,
          createdAt: student.createdAt,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/logout", (req, res) => {
  req.session = null;
  res.status(204).end();
});

router.post("/password", requireStudent, async (req, res, next) => {
  try {
    const parsed = changePasswordSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Data password belum lengkap atau tidak valid.",
          details: formatValidationIssues(parsed.error),
        },
      });
    }

    const student = findStudentById(req.session.studentId);
    if (!student) {
      req.session = null;
      return res.status(401).json({
        error: {
          code: "UNAUTHENTICATED",
          message: "Akun siswa tidak ditemukan. Silakan masuk kembali.",
        },
      });
    }

    const { currentPassword, newPassword } = parsed.data;
    const withHash = findStudentByNis(student.nis);
    const matches = await bcrypt.compare(
      currentPassword,
      withHash?.passwordHash ?? DUMMY_HASH,
    );

    if (!matches) {
      return res.status(400).json({
        error: {
          code: "INVALID_CURRENT_PASSWORD",
          message: "Password saat ini tidak sesuai.",
        },
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        error: {
          code: "SAME_PASSWORD",
          message: "Password baru harus berbeda dari password saat ini.",
        },
      });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    updateStudentPassword(student.id, passwordHash);

    return res.json({ data: { updated: true } });
  } catch (error) {
    return next(error);
  }
});

router.get("/me", requireAuth, (req, res) => {
  if (req.session.role !== "student") {
    req.session = null;
    return res.status(401).json({
      error: {
        code: "UNAUTHENTICATED",
        message: "Sesi tidak valid. Silakan masuk kembali.",
      },
    });
  }

  const student = findStudentById(req.session.studentId);

  if (!student) {
    req.session = null;
    return res.status(401).json({
      error: {
        code: "UNAUTHENTICATED",
        message: "Akun siswa tidak ditemukan. Silakan masuk kembali.",
      },
    });
  }

  return res.json({ data: { student } });
});

export default router;
