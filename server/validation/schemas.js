import { z } from "zod";

export const loginSchema = z.object({
  nis: z
    .string()
    .trim()
    .min(5, "NIS minimal 5 karakter.")
    .max(30, "NIS maksimal 30 karakter.")
    .regex(/^[A-Za-z0-9._-]+$/, "Format NIS tidak valid."),
  password: z
    .string()
    .min(8, "Password minimal 8 karakter.")
    .max(72, "Password maksimal 72 karakter."),
});

export const changePasswordSchema = z.object({
  currentPassword: z
    .string()
    .min(1, "Password saat ini wajib diisi.")
    .max(72, "Password maksimal 72 karakter."),
  newPassword: z
    .string()
    .min(8, "Password baru minimal 8 karakter.")
    .max(72, "Password maksimal 72 karakter."),
});

export const createReportSchema = z.object({
  facilityId: z.coerce
    .number()
    .int("Fasilitas tidak valid.")
    .positive("Fasilitas wajib dipilih."),
  title: z
    .string()
    .trim()
    .min(5, "Judul minimal 5 karakter.")
    .max(120, "Judul maksimal 120 karakter."),
  description: z
    .string()
    .trim()
    .min(10, "Deskripsi minimal 10 karakter.")
    .max(1500, "Deskripsi maksimal 1500 karakter."),
});

export function formatValidationIssues(error) {
  return error.issues.map((issue) => ({
    field: issue.path.join(".") || "body",
    message: issue.message,
  }));
}
