export function apiNotFound(req, res) {
  res.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: "Endpoint tidak ditemukan.",
    },
  });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({
      error: {
        code: "INVALID_JSON",
        message: "Body permintaan bukan JSON yang valid.",
      },
    });
  }

  if (error?.type === "entity.too.large") {
    return res.status(413).json({
      error: {
        code: "PAYLOAD_TOO_LARGE",
        message: "Data yang dikirim terlalu besar.",
      },
    });
  }

  if (error?.name === "MulterError") {
    const isTooLarge = error.code === "LIMIT_FILE_SIZE";

    return res.status(isTooLarge ? 413 : 400).json({
      error: {
        code: isTooLarge ? "PHOTO_TOO_LARGE" : "INVALID_UPLOAD",
        message: isTooLarge
          ? "Ukuran foto maksimal 5 MB."
          : "Berkas foto tidak dapat diproses. Unggah satu foto saja.",
      },
    });
  }

  console.error("[indutrack] Unhandled error:", error);

  return res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "Terjadi kesalahan pada server. Silakan coba lagi.",
    },
  });
}
