import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Router } from "express";
import multer from "multer";
import { config } from "../config.js";
import { requireStudent } from "../middleware/auth.js";
import { findFacilityById } from "../repositories/facilities.js";
import {
  createReport,
  findReportDetailForStudent,
  findReportPhoto,
  listReportsForStudent,
} from "../repositories/reports.js";
import { detectImageType } from "../validation/image.js";
import {
  createReportSchema,
  formatValidationIssues,
} from "../validation/schemas.js";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.uploads.maxBytes,
    files: 1,
    fields: 10,
    fieldSize: 16 * 1024,
  },
});

function serializeReport(report) {
  const { photoPath, ...rest } = report;
  return {
    ...rest,
    photoUrl: photoPath ? `/api/reports/${report.id}/photo` : null,
  };
}

router.post("/", requireStudent, upload.single("photo"), async (req, res, next) => {
  try {
    const parsed = createReportSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Data laporan belum lengkap atau tidak valid.",
          details: formatValidationIssues(parsed.error),
        },
      });
    }

    if (!req.file) {
      return res.status(400).json({
        error: {
          code: "PHOTO_REQUIRED",
          message: "Foto bukti kerusakan wajib diunggah.",
        },
      });
    }

    const imageType = detectImageType(req.file.buffer);

    if (!imageType) {
      return res.status(415).json({
        error: {
          code: "INVALID_PHOTO_TYPE",
          message: "Foto harus berupa JPG, PNG, atau WEBP yang valid.",
        },
      });
    }

    const facility = findFacilityById(parsed.data.facilityId);

    if (!facility) {
      return res.status(404).json({
        error: {
          code: "FACILITY_NOT_FOUND",
          message: "Fasilitas yang dipilih tidak ditemukan.",
        },
      });
    }

    fs.mkdirSync(config.uploadsDir, { recursive: true });

    const fileName = `report-${Date.now()}-${crypto
      .randomBytes(8)
      .toString("hex")}.${imageType.extension}`;
    const filePath = path.join(config.uploadsDir, fileName);

    await fs.promises.writeFile(filePath, req.file.buffer, { flag: "wx" });

    let report;

    try {
      report = createReport({
        studentId: req.session.studentId,
        facilityId: facility.id,
        category: facility.category,
        title: parsed.data.title,
        description: parsed.data.description,
        photoPath: fileName,
      });
    } catch (error) {
      await fs.promises.unlink(filePath).catch(() => {});
      throw error;
    }

    return res.status(201).json({
      data: {
        report: serializeReport(report),
      },
    });
  } catch (error) {
    return next(error);
  }
});

const REPORT_STATUSES = new Set(["menunggu", "diproses", "selesai", "ditolak"]);

router.get("/", requireStudent, (req, res) => {
  const statusInput = typeof req.query.status === "string" ? req.query.status.trim() : "";
  const status = REPORT_STATUSES.has(statusInput) ? statusInput : "";
  const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";

  const { reports, total } = listReportsForStudent(req.session.studentId, {
    status,
    q,
  });

  return res.json({
    data: {
      reports: reports.map(serializeReport),
      total,
      filters: { status, q },
    },
  });
});

router.get("/:id", requireStudent, (req, res) => {
  const reportId = Number.parseInt(req.params.id, 10);

  if (!Number.isInteger(reportId) || reportId <= 0) {
    return res.status(400).json({
      error: {
        code: "INVALID_REPORT_ID",
        message: "ID laporan tidak valid.",
      },
    });
  }

  const report = findReportDetailForStudent(reportId, req.session.studentId);

  if (!report) {
    return res.status(404).json({
      error: {
        code: "REPORT_NOT_FOUND",
        message: "Laporan tidak ditemukan.",
      },
    });
  }

  return res.json({ data: { report: serializeReport(report) } });
});

router.get("/:id/photo", requireStudent, (req, res, next) => {
  const reportId = Number.parseInt(req.params.id, 10);

  if (!Number.isInteger(reportId) || reportId <= 0) {
    return res.status(400).json({
      error: {
        code: "INVALID_REPORT_ID",
        message: "ID laporan tidak valid.",
      },
    });
  }

  const report = findReportPhoto(reportId, req.session.studentId);

  if (!report?.photoPath) {
    return res.status(404).json({
      error: {
        code: "PHOTO_NOT_FOUND",
        message: "Foto laporan tidak ditemukan.",
      },
    });
  }

  const filePath = path.join(config.uploadsDir, path.basename(report.photoPath));

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({
      error: {
        code: "PHOTO_NOT_FOUND",
        message: "File foto laporan tidak ditemukan.",
      },
    });
  }

  res.setHeader("Cache-Control", "private, max-age=3600");
  return res.sendFile(filePath, (error) => {
    if (error && !res.headersSent) next(error);
  });
});

export default router;
