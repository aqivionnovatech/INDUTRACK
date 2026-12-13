import { api } from "./api.js";
import {
  escapeHtml,
  formatDateLong,
  greetingForHour,
  openModal,
  setNotificationBadge,
  statusBadge,
  statusLabel,
  timeAgo,
} from "./ui.js";

const elements = {
  skeleton: document.querySelector("#dashboardSkeleton"),
  error: document.querySelector("#dashboardError"),
  errorText: document.querySelector("#dashboardErrorText"),
  content: document.querySelector("#dashboardContent"),
  stats: document.querySelector("#statsGrid"),
  inProgress: document.querySelector("#inProgressList"),
  completed: document.querySelector("#completedList"),
  activity: document.querySelector("#activityList"),
  facilities: document.querySelector("#facilitySummary"),
  facilityTotal: document.querySelector("#facilityTotal"),
  greetingTitle: document.querySelector("#greetingTitle"),
  greetingSubtitle: document.querySelector("#greetingSubtitle"),
  todayEyebrow: document.querySelector("#todayEyebrow"),
  retry: document.querySelector("#retryDashboard"),
  notificationDot: document.querySelector("#notificationDot"),
};

let lastDashboard = null;

const STAT_CARDS = [
  {
    key: "total",
    label: "Total laporan",
    meta: "Dari akunmu",
    icon: "i-file",
    variant: "is-total",
  },
  {
    key: "menunggu",
    label: "Menunggu",
    meta: "Belum diverifikasi",
    icon: "i-clock",
    variant: "is-warning",
  },
  {
    key: "diproses",
    label: "Diproses",
    meta: "Sedang ditangani",
    icon: "i-wrench",
    variant: "is-info",
  },
  {
    key: "selesai",
    label: "Selesai",
    meta: "Sudah diperbaiki",
    icon: "i-check-circle",
    variant: "is-success",
  },
  {
    key: "ditolak",
    label: "Ditolak",
    meta: "Tidak diproses",
    icon: "i-alert",
    variant: "is-danger",
  },
];

function emptyState(icon, title, message) {
  return `
    <div class="empty-state">
      <svg class="icon" aria-hidden="true"><use href="#${icon}" /></svg>
      <strong>${escapeHtml(title)}</strong>
      <p>${escapeHtml(message)}</p>
    </div>
  `;
}

function renderGreeting(data) {
  const firstName = data.profile.fullName.split(/\s+/)[0] ?? "Siswa";
  const hour = new Date().getHours();
  const { stats } = data;

  elements.greetingTitle.textContent = `${greetingForHour(hour)}, ${firstName}`;
  elements.todayEyebrow.textContent = formatDateLong(new Date());

  if (stats.total === 0) {
    elements.greetingSubtitle.textContent =
      "Belum ada laporan dari akunmu. Pantau kondisi sarana sekolah dan laporkan kerusakan yang kamu temukan.";
    return;
  }

  if (stats.menunggu === 0 && stats.diproses === 0) {
    elements.greetingSubtitle.textContent =
      "Semua laporanmu sudah selesai ditangani. Terima kasih sudah menjaga sarana sekolah.";
    return;
  }

  const parts = [];
  if (stats.menunggu > 0) parts.push(`${stats.menunggu} menunggu verifikasi`);
  if (stats.diproses > 0) parts.push(`${stats.diproses} sedang ditangani`);

  elements.greetingSubtitle.textContent = `Ada ${parts.join(" dan ")} dari ${stats.total} laporanmu.`;
}

function renderStats(stats) {
  elements.stats.innerHTML = STAT_CARDS.map((card) => {
    const value = Number(stats[card.key] ?? 0);
    return `
      <article class="stat-card ${card.variant}">
        <div class="stat-top">
          <span class="stat-icon">
            <svg class="icon" aria-hidden="true"><use href="#${card.icon}" /></svg>
          </span>
          <span class="stat-label">${card.label}</span>
        </div>
        <div class="stat-value">${value}</div>
        <p class="stat-meta">${card.meta}</p>
      </article>
    `;
  }).join("");

  setNotificationBadge(stats.unreadNotifications ?? 0);
}

function reportItem(report, { completed = false } = {}) {
  return `
    <article class="report-item">
      <span class="report-icon${completed ? " is-success" : ""}">
        <svg class="icon" aria-hidden="true"><use href="#${completed ? "i-check-circle" : "i-wrench"}" /></svg>
      </span>
      <div class="report-body">
        <p class="report-title">${escapeHtml(report.title)}</p>
        <div class="report-meta">
          <span>
            <svg class="icon" aria-hidden="true"><use href="#i-map-pin" /></svg>
            ${escapeHtml(report.facilityName)}
          </span>
          <span>
            <svg class="icon" aria-hidden="true"><use href="#i-clock" /></svg>
            ${timeAgo(report.updatedAt)}
          </span>
        </div>
      </div>
      ${statusBadge(report.status)}
    </article>
  `;
}

function renderReports(data) {
  elements.inProgress.innerHTML = data.inProgress.length
    ? data.inProgress.map((report) => reportItem(report)).join("")
    : emptyState(
        "i-check-circle",
        "Tidak ada laporan yang diproses",
        "Saat ini tidak ada laporanmu yang sedang ditangani teknisi.",
      );

  elements.completed.innerHTML = data.completed.length
    ? data.completed.map((report) => reportItem(report, { completed: true })).join("")
    : emptyState(
        "i-file",
        "Belum ada perbaikan selesai",
        "Laporan yang sudah selesai akan muncul di sini.",
      );
}

function renderActivity(data) {
  if (data.recentActivity.length === 0) {
    elements.activity.innerHTML = emptyState(
      "i-activity",
      "Belum ada aktivitas",
      "Perubahan status laporanmu akan tercatat di sini.",
    );
    return;
  }

  elements.activity.innerHTML = data.recentActivity
    .map((item) => {
      const status = statusLabel(item.toStatus);
      const safeStatus = item.toStatus ?? "menunggu";
      const note = item.note ? ` - ${escapeHtml(item.note)}` : "";

      return `
        <div class="timeline-item">
          <span class="timeline-dot is-${escapeHtml(safeStatus)}" aria-hidden="true"></span>
          <div class="timeline-body">
            <div class="timeline-title">
              <span class="badge badge-${escapeHtml(safeStatus)}">${escapeHtml(status)}</span>
              <span>${escapeHtml(item.reportNo)}</span>
            </div>
            <p class="timeline-note">${escapeHtml(item.title)}${note}</p>
            <div class="timeline-meta">
              <span>${escapeHtml(item.facilityName)}</span>
              <span>${timeAgo(item.createdAt)}</span>
            </div>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderFacilities(facilities) {
  const total = Number(facilities.total ?? 0);
  elements.facilityTotal.textContent = `${total} fasilitas`;

  if (total === 0) {
    elements.facilities.innerHTML = emptyState(
      "i-building",
      "Data fasilitas belum tersedia",
      "Admin sekolah belum menambahkan data fasilitas.",
    );
    return;
  }

  const rows = [
    { key: "baik", label: "Baik", className: "is-baik" },
    { key: "perluPerbaikan", label: "Perlu perbaikan", className: "is-perlu" },
    { key: "rusak", label: "Rusak", className: "is-rusak" },
  ];

  elements.facilities.innerHTML = `
    <div class="facility-hero">
      <strong>${total}</strong>
      <span>fasilitas terdata di sekolah</span>
    </div>
    ${rows
      .map((row) => {
        const count = Number(facilities[row.key] ?? 0);
        const percent = total > 0 ? Math.round((count / total) * 100) : 0;

        return `
          <div class="facility-row ${row.className}">
            <div class="facility-row-head">
              <span><i aria-hidden="true"></i>${row.label}</span>
              <strong>${count} &middot; ${percent}%</strong>
            </div>
            <div class="facility-bar">
              <span style="width: ${percent}%"></span>
            </div>
          </div>
        `;
      })
      .join("")}
  `;
}

function renderDashboard(data) {
  lastDashboard = data;
  renderGreeting(data);
  renderStats(data.stats);
  renderReports(data);
  renderActivity(data);
  renderFacilities(data.facilities);
}

function showSkeleton() {
  elements.skeleton.hidden = false;
  elements.error.hidden = true;
  elements.content.hidden = true;
}

function showError(message) {
  elements.skeleton.hidden = true;
  elements.content.hidden = true;
  elements.errorText.textContent = message;
  elements.error.hidden = false;
}

function showContent() {
  elements.skeleton.hidden = true;
  elements.error.hidden = true;
  elements.content.hidden = false;
}

export async function loadDashboard() {
  showSkeleton();

  try {
    const data = await api.dashboard();
    renderDashboard(data);
    showContent();
  } catch (error) {
    if (error.status === 401) {
      window.dispatchEvent(new CustomEvent("indutrack:unauthorized"));
      return;
    }

    showError(error.message);
  }
}

function notificationItem(item) {
  const safeStatus = item.toStatus ?? "menunggu";
  const icon = safeStatus === "selesai" ? "i-check-circle" : safeStatus === "ditolak" ? "i-alert" : "i-wrench";

  return `
    <article class="report-item">
      <span class="report-icon${safeStatus === "selesai" ? " is-success" : ""}">
        <svg class="icon" aria-hidden="true"><use href="#${icon}" /></svg>
      </span>
      <div class="report-body">
        <p class="report-title">${escapeHtml(item.title)}</p>
        <div class="report-meta">
          <span>${escapeHtml(item.reportNo)}</span>
          <span>${timeAgo(item.createdAt)}</span>
        </div>
      </div>
      ${statusBadge(safeStatus)}
    </article>
  `;
}

export function openNotifications() {
  if (!lastDashboard) {
    openModal({
      eyebrow: "Pusat notifikasi",
      title: "Notifikasi",
      body: "<p>Data notifikasi belum siap. Muat ulang dashboard lalu coba lagi.</p>",
      actions: [{ label: "Tutup", className: "btn btn-secondary", autofocus: true }],
    });
    return;
  }

  const unread = Number(lastDashboard.stats.unreadNotifications ?? 0);
  const updates = lastDashboard.recentActivity.filter((item) =>
    ["diproses", "selesai", "ditolak"].includes(item.toStatus),
  );

  const preview = updates.length
    ? `<div class="notification-preview">${updates.map(notificationItem).join("")}</div>`
    : emptyState(
        "i-bell",
        "Belum ada notifikasi",
        "Pemberitahuan perubahan status laporan akan muncul di sini.",
      );

  const summary =
    unread > 0
      ? `Ada <strong>${unread}</strong> notifikasi yang belum dibaca.`
      : "Semua notifikasi sudah dibaca.";

  openModal({
    eyebrow: "Pusat notifikasi",
    title: "Notifikasi",
    body: `
      <p>${summary}</p>
      ${preview}
      <p class="card-note">Pratinjau ini diambil dari aktivitas laporanmu. Pusat notifikasi lengkap tersedia pada tahap berikutnya.</p>
    `,
    actions: [{ label: "Tutup", className: "btn btn-secondary", autofocus: true }],
  });
}

if (elements.retry) {
  elements.retry.addEventListener("click", () => {
    void loadDashboard();
  });
}
