const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function requireSameOrigin(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.get("origin");
  if (!origin) return next();

  try {
    const originHost = new URL(origin).host;
    if (originHost === req.get("host")) return next();
  } catch {
    // Origin tidak valid
  }

  return res.status(403).json({
    error: {
      code: "INVALID_ORIGIN",
      message: "Permintaan ditolak karena origin tidak sesuai.",
    },
  });
}
