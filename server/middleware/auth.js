export function requireAuth(req, res, next) {
  if (!req.session?.studentId) {
    return res.status(401).json({
      error: {
        code: "UNAUTHENTICATED",
        message: "Sesi tidak ditemukan. Silakan masuk kembali.",
      },
    });
  }

  return next();
}

export function requireStudent(req, res, next) {
  if (!req.session?.studentId) {
    return res.status(401).json({
      error: {
        code: "UNAUTHENTICATED",
        message: "Sesi tidak ditemukan. Silakan masuk kembali.",
      },
    });
  }

  if (req.session.role !== "student") {
    return res.status(403).json({
      error: {
        code: "FORBIDDEN",
        message: "Akses ini hanya tersedia untuk siswa.",
      },
    });
  }

  return next();
}
