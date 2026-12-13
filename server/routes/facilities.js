import { Router } from "express";
import { requireStudent } from "../middleware/auth.js";
import {
  findFacilityById,
  listFacilities,
  listFacilityCategories,
  listStudentReportsForFacility,
} from "../repositories/facilities.js";

const router = Router();

const CONDITIONS = new Set(["baik", "perlu_perbaikan", "rusak"]);

function readQuery(value, maxLength = 80) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

router.get("/", requireStudent, (req, res) => {
  const q = readQuery(req.query.q);
  const category = readQuery(req.query.category, 60);
  const conditionInput = readQuery(req.query.condition, 30);
  const condition = CONDITIONS.has(conditionInput) ? conditionInput : "";

  const facilities = listFacilities({ q, condition, category });

  return res.json({
    data: {
      facilities,
      total: facilities.length,
      categories: listFacilityCategories(),
      filters: { q, condition, category },
    },
  });
});

router.get("/:id", requireStudent, (req, res) => {
  const facilityId = Number.parseInt(req.params.id, 10);

  if (!Number.isInteger(facilityId) || facilityId <= 0) {
    return res.status(400).json({
      error: {
        code: "INVALID_FACILITY_ID",
        message: "ID fasilitas tidak valid.",
      },
    });
  }

  const facility = findFacilityById(facilityId);

  if (!facility) {
    return res.status(404).json({
      error: {
        code: "FACILITY_NOT_FOUND",
        message: "Fasilitas tidak ditemukan.",
      },
    });
  }

  const reports = listStudentReportsForFacility(
    req.session.studentId,
    facilityId,
    5,
  );

  return res.json({ data: { facility, reports } });
});

export default router;
