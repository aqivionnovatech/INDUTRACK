import app from "./app.js";
import { config } from "./config.js";
import { db } from "./db.js";

const server = app.listen(config.port, () => {
  console.log(
    `[indutrack] Student Panel berjalan di http://localhost:${config.port}`,
  );
  console.log(`[indutrack] Database: ${config.dbPath}`);
});

function shutdown(signal) {
  console.log(`\n[indutrack] Menerima ${signal}, menutup server...`);

  server.close(() => {
    try {
      db.close();
    } catch (error) {
      console.error("[indutrack] Gagal menutup database:", error);
    }

    process.exit(0);
  });

  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
