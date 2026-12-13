PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS students (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nis           TEXT NOT NULL UNIQUE,
  full_name     TEXT NOT NULL,
  class_name    TEXT NOT NULL DEFAULT '',
  major         TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS facilities (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  code        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  location    TEXT NOT NULL,
  category    TEXT NOT NULL,
  condition   TEXT NOT NULL CHECK (condition IN ('baik', 'perlu_perbaikan', 'rusak')),
  description TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reports (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  report_no        TEXT NOT NULL UNIQUE,
  student_id       INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  facility_id      INTEGER NOT NULL REFERENCES facilities(id),
  title            TEXT NOT NULL,
  category         TEXT NOT NULL,
  description      TEXT NOT NULL,
  photo_path       TEXT,
  status           TEXT NOT NULL DEFAULT 'menunggu'
                     CHECK (status IN ('menunggu', 'diproses', 'selesai', 'ditolak')),
  rejection_reason TEXT,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reports_student_created
  ON reports (student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reports_status
  ON reports (status);

CREATE TABLE IF NOT EXISTS report_status_logs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  report_id   INTEGER NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  from_status TEXT CHECK (from_status IN ('menunggu', 'diproses', 'selesai', 'ditolak')),
  to_status   TEXT NOT NULL CHECK (to_status IN ('menunggu', 'diproses', 'selesai', 'ditolak')),
  note        TEXT,
  changed_by  TEXT NOT NULL,
  created_at  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_status_logs_report_created
  ON report_status_logs (report_id, created_at);

CREATE TABLE IF NOT EXISTS notifications (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  report_id  INTEGER REFERENCES reports(id) ON DELETE CASCADE,
  type       TEXT NOT NULL,
  title      TEXT NOT NULL,
  message    TEXT NOT NULL,
  is_read    INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notifications_student_read_created
  ON notifications (student_id, is_read, created_at DESC);
