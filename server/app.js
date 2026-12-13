import path from "node:path";
import express from "express";
import helmet from "helmet";
import cookieSession from "cookie-session";
import { config } from "./config.js";
import authRoutes from "./routes/auth.js";
import dashboardRoutes from "./routes/dashboard.js";
import facilitiesRoutes from "./routes/facilities.js";
import reportsRoutes from "./routes/reports.js";
import notificationsRoutes from "./routes/notifications.js";
import { requireSameOrigin } from "./middleware/security.js";
import { apiNotFound, errorHandler } from "./middleware/errors.js";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", config.trustProxy ? 1 : false);

app.use(
  helmet({
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: "same-origin" },
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        imgSrc: ["'self'", "data:", "blob:"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: config.isProduction ? [] : null,
      },
    },
  }),
);

app.use(express.json({ limit: "100kb" }));

app.use(
  cookieSession({
    name: config.session.name,
    keys: [config.session.secret],
    maxAge: config.session.maxAge,
    httpOnly: true,
    sameSite: "lax",
    secure: config.session.secure,
    path: "/",
  }),
);

app.use(requireSameOrigin);

app.use("/api", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

app.get("/api/health", (req, res) => {
  res.json({
    data: {
      status: "ok",
      service: "indutrack-student-api",
      time: new Date().toISOString(),
    },
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/facilities", facilitiesRoutes);
app.use("/api/reports", reportsRoutes);
app.use("/api/notifications", notificationsRoutes);
app.use("/api", dashboardRoutes);
app.use("/api", apiNotFound);

app.use(
  express.static(config.publicDir, {
    index: "index.html",
    extensions: ["html"],
    maxAge: config.isProduction ? "1h" : 0,
    setHeaders(res, filePath) {
      if (
        filePath.endsWith("index.html") ||
        filePath.endsWith("sw.js")
      ) {
        res.setHeader("Cache-Control", "no-cache");
      }
    },
  }),
);

app.use(
  "/legacy",
  express.static(config.legacyDir, {
    index: "index.html",
    extensions: ["html"],
    maxAge: config.isProduction ? "1h" : 0,
    setHeaders(res, filePath) {
      if (
        filePath.endsWith("index.html") ||
        filePath.endsWith("sw.js")
      ) {
        res.setHeader("Cache-Control", "no-cache");
      }
    },
  }),
);

app.use((req, res, next) => {
  const isPageRequest =
    req.method === "GET" &&
    !req.path.startsWith("/api") &&
    !req.path.startsWith("/legacy") &&
    req.accepts("html");

  if (!isPageRequest) return next();

  return res.sendFile(path.join(config.publicDir, "index.html"));
});

app.use((req, res) => {
  res.status(404).type("text/plain").send("Halaman tidak ditemukan.");
});

app.use(errorHandler);

export default app;
