import { api } from "./api.js";
import { openReportDetail } from "./history.js";
import {
  escapeHtml,
  setNotificationBadge,
  showToast,
  timeAgo,
} from "./ui.js";

const elements = {
  view: document.querySelector("#notificationsView"),
  summary: document.querySelector("#notificationSummary"),
  markAll: document.querySelector("#markAllRead"),
  skeleton: document.querySelector("#notificationsSkeleton"),
  error: document.querySelector("#notificationsError"),
  errorText: document.querySelector("#notificationsErrorText"),
  retry: document.querySelector("#retryNotifications"),
  empty: document.querySelector("#notificationsEmpty"),
  list: document.querySelector("#notificationsList"),
};

let notifications = [];

function iconFor(item) {
  if (item.type === "completed" || item.reportStatus === "selesai") return "i-check-circle";
  if (item.type === "rejected" || item.reportStatus === "ditolak") return "i-alert";
  return "i-wrench";
}

function notificationRow(item) {
  const isUnread = !item.isRead;
  const reportAction = item.reportId
    ? `<button type="button" class="text-btn" data-report-detail="${item.reportId}">
         Lihat laporan
         <svg class="icon" aria-hidden="true"><use href="#i-arrow-right" /></svg>
       </button>`
    : "";

  const readAction = isUnread
    ? `<button type="button" class="text-btn" data-notif-read="${item.id}">Tandai dibaca</button>`
    : "";

  return `
    <article class="notif-item${isUnread ? " is-unread" : ""}">
      <span class="notif-icon${item.type === "rejected" ? " is-danger" : item.type === "completed" ? " is-success" : ""}">
        <svg class="icon" aria-hidden="true"><use href="#${iconFor(item)}" /></svg>
      </span>
      <div class="notif-body">
        <p class="notif-title">
          ${escapeHtml(item.title)}
          ${isUnread ? '<span class="unread-dot" aria-label="Belum dibaca"></span>' : ""}
        </p>
        <p class="notif-message">${escapeHtml(item.message)}</p>
        <div class="notif-meta">
          <span>${timeAgo(item.createdAt)}</span>
          ${item.reportNo ? `<span>${escapeHtml(item.reportNo)}</span>` : ""}
        </div>
        <div class="notif-actions">${reportAction}${readAction}</div>
      </div>
    </article>
  `;
}

function renderNotifications(data) {
  notifications = data.notifications ?? [];

  elements.skeleton.hidden = true;
  elements.error.hidden = true;

  const unread = Number(data.unread ?? 0);
  setNotificationBadge(unread);
  elements.markAll.hidden = unread === 0;

  elements.summary.textContent =
    notifications.length === 0
      ? "Belum ada notifikasi"
      : unread > 0
        ? `${unread} dari ${notifications.length} notifikasi belum dibaca`
        : `Semua ${notifications.length} notifikasi sudah dibaca`;

  if (notifications.length === 0) {
    elements.list.hidden = true;
    elements.list.innerHTML = "";
    elements.empty.hidden = false;
    return;
  }

  elements.empty.hidden = true;
  elements.list.innerHTML = notifications.map(notificationRow).join("");
  elements.list.hidden = false;
}

function showError(message) {
  elements.skeleton.hidden = true;
  elements.list.hidden = true;
  elements.empty.hidden = true;
  elements.errorText.textContent = message;
  elements.error.hidden = false;
}

export async function loadNotifications() {
  elements.skeleton.hidden = false;
  elements.error.hidden = true;
  elements.empty.hidden = true;
  elements.list.hidden = true;
  elements.summary.textContent = "Memuat notifikasi...";

  try {
    const data = await api.notifications();
    renderNotifications(data);
  } catch (error) {
    if (error.status === 401) {
      window.dispatchEvent(new CustomEvent("indutrack:unauthorized"));
      return;
    }

    showError(error.message);
  }
}

async function markAllRead() {
  try {
    await api.markAllNotificationsRead();
    notifications = notifications.map((item) => ({ ...item, isRead: true }));
    renderNotifications({ notifications, unread: 0 });
    showToast("Semua notifikasi ditandai dibaca.", "success");
  } catch (error) {
    if (error.status === 401) {
      window.dispatchEvent(new CustomEvent("indutrack:unauthorized"));
      return;
    }

    showToast(error.message, "danger");
  }
}

async function markRead(notificationId) {
  try {
    const data = await api.markNotificationRead(notificationId);
    notifications = notifications.map((item) =>
      String(item.id) === String(notificationId) ? { ...item, isRead: true } : item,
    );
    renderNotifications({ notifications, unread: data.unread ?? 0 });
  } catch (error) {
    if (error.status === 401) {
      window.dispatchEvent(new CustomEvent("indutrack:unauthorized"));
      return;
    }

    showToast(error.message, "danger");
  }
}

export function initNotifications() {
  if (!elements.view) return;

  elements.retry.addEventListener("click", () => void loadNotifications());
  elements.markAll.addEventListener("click", () => void markAllRead());

  elements.list.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const readButton = target.closest("[data-notif-read]");
    if (readButton) {
      void markRead(readButton.dataset.notifRead);
      return;
    }

    const detailButton = target.closest("[data-report-detail]");
    if (detailButton) {
      void openReportDetail(detailButton.dataset.reportDetail);
    }
  });
}
