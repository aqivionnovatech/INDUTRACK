import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const ROOT_DIR = path.resolve(__dirname, "..");
export const PUBLIC_DIR = path.join(ROOT_DIR, "public");
export const LEGACY_DIR = path.join(ROOT_DIR, "legacy");
export const DATA_DIR = path.join(ROOT_DIR, "data");
export const UPLOADS_DIR = path.join(ROOT_DIR, "uploads");

const envFile = path.join(ROOT_DIR, ".env");
if (fs.existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const isProduction = process.env.NODE_ENV === "production";

function resolveFromRoot(value, fallback) {
  const target = value?.trim() || fallback;
  return path.isAbsolute(target) ? target : path.join(ROOT_DIR, target);
}

function loadSessionSecret() {
  const fromEnv = process.env.COOKIE_SECRET?.trim();

  if (fromEnv) {
    if (fromEnv.length < 32) {
      throw new Error("COOKIE_SECRET harus minimal 32 karakter.");
    }
    return fromEnv;
  }

  if (isProduction) {
    throw new Error(
      "COOKIE_SECRET wajib diisi di production. Salin .env.example menjadi .env.",
    );
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const secretFile = path.join(DATA_DIR, ".session-secret");

  if (fs.existsSync(secretFile)) {
    return fs.readFileSync(secretFile, "utf8").trim();
  }

  const secret = crypto.randomBytes(48).toString("hex");
  fs.writeFileSync(secretFile, secret, { mode: 0o600 });
  return secret;
}

export const config = Object.freeze({
  rootDir: ROOT_DIR,
  publicDir: PUBLIC_DIR,
  legacyDir: LEGACY_DIR,
  dataDir: DATA_DIR,
  uploadsDir: UPLOADS_DIR,
  dbPath: resolveFromRoot(process.env.DB_PATH, "data/indutrack.db"),
  isProduction,
  port: Number.parseInt(process.env.PORT || "3000", 10),
  trustProxy: process.env.TRUST_PROXY === "1",
  uploads: Object.freeze({
    maxBytes: 5 * 1024 * 1024,
    allowedMimeTypes: Object.freeze(["image/jpeg", "image/png", "image/webp"]),
  }),
  session: Object.freeze({
    name: "indutrack.sid",
    secret: loadSessionSecret(),
    maxAge: 8 * 60 * 60 * 1000,
    secure: isProduction,
  }),
});
