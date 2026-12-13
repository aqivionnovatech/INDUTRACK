import { api } from "./api.js";
import {
  escapeHtml,
  formatDate,
  openModal,
  showToast,
  statusBadge,
  statusLabel,
  timeAgo,
} from "./ui.js";

const elements = {
  view: document.querySelector("#historyView"),
  search: document.querySelector("#historySearch"),
  status: document.querySelector("#historyStatus"),
  resultCount: document.querySelector("#historyResultCount"),
  skeleton: document.querySelector("#historySkeleton"),
  error: document.querySelector("#historyError"),
  errorText: document.querySelector("#historyErrorText"),
  retry: document.querySelector("#retryHistory"),
  empty: document.querySelector("#historyEmpty"),
  emptyText: document.querySelector("#historyEmptyText"),
  list: document.querySelector("#historyList"),
};

const filters = { q: "", status: "" };

let loadToken = 0;
let searchTimer = null;

function hasActiveFilters() {
  return Boolean(filters.q || filters.status);
}

function setLoading() {
  elements.skeleton.hidden = false;
  elements.error.hidden = true;
  elements.empty.hidden = true;
  elements.list.hidden = true;
  elements.resultCount.textContent = "Memuat riwayat...";
}

function showError(message) {
  elements.skeleton.hidden = true;
  elements.empty.hidden = true;
  elements.list.hidden = true;
  elements.errorText.textContent = message;
  elements.error.hidden = false;
}

function reportRow(report) {
  return `
    <article class="report-item history-item">
      <span class="report-icon${report.status === "selesai" ? " is-success" : ""}">
        <svg class="icon" aria-hidden="true"><use href="#${report.status === "selesai" ? "i-check-circle" : report.status === "ditolak" ? "i-alert" : "i-file"}" /></svg>
      </span>
      <div class="report-body">
        <p class="report-title">${escapeHtml(report.title)}</p>
        <div class="report-meta">
          <span>${escapeHtml(report.reportNo)}</span>
          <span>
            <svg class="icon" aria-hidden="true"><use href="#i-map-pin" /></svg>
            ${escapeHtml(report.facilityName)}
          </span>
          <span>
            <svg class="icon" aria-hidden="true"><use href="#i-clock" /></svg>
            ${formatDate(report.createdAt)}
          </span>
        </div>
      </div>
      <div class="history-actions">
        ${statusBadge(report.status)}
        <button type="button" class="text-btn" data-report-detail="${report.id}">
          Detail
          <svg class="icon" aria-hidden="true"><use href="#i-arrow-right" /></svg>
        </button>
      </div>
    </article>
  `;
}

function renderHistory(data) {
  elements.skeleton.hidden = true;
  elements.error.hidden = true;

  const total = Number(data.total ?? 0);
  elements.resultCount.textContent =
    total === 0
      ? "Tidak ada laporan yang cocok"
      : `${total} laporan ditemukan`;

  if (total === 0) {
    elements.list.hidden = true;
    elements.list.innerHTML = "";
    elements.emptyText.textContent = hasActiveFilters()
      ? "Tidak ada laporan yang cocok dengan pencarian atau filter status."
      : "Kamu belum pernah mengirim laporan. Kerusakan yang kamu temukan bisa dilaporkan dari menu Fasilitas.";
    elements.empty.hidden = false;
    return;
  }

  elements.empty.hidden = true;
  elements.list.innerHTML = data.reports.map(reportRow).join("");
  elements.list.hidden = false;
}

export async function loadHistory() {
  const token = ++loadToken;
  setLoading();

  try {
    const data = await api.reports(filters);
    if (token !== loadToken) return;
    renderHistory(data);
  } catch (error) {
    if (token !== loadToken) return;

    if (error.status === 401) {
      window.dispatchEvent(new CustomEvent("indutrack:unauthorized"));
      return;
    }

    showError(error.message);
  }
}

function timelineItem(log) {
  const status = log.toStatus ?? "menunggu";

  return `
    <div class="timeline-item">
      <span class="timeline-dot is-${escapeHtml(status)}" aria-hidden="true"></span>
      <div class="timeline-body">
        <div class="timeline-title">
          <span class="badge badge-${escapeHtml(status)}">${escapeHtml(statusLabel(status))}</span>
          <span>${timeAgo(log.createdAt)}</span>
        </div>
        <p class="timeline-note">${escapeHtml(log.note || "Status laporan diperbarui.")}</p>
        <div class="timeline-meta">
          <span>${escapeHtml(log.changedBy)}</span>
        </div>
      </div>
    </div>
  `;
}

export async function openReportDetail(reportId) {
  try {
    const data = await api.report(reportId);
    const report = data.report;

    const photo = report.photoUrl
      ? `<img class="detail-photo" src="${escapeHtml(report.photoUrl)}" alt="Foto bukti laporan ${escapeHtml(report.reportNo)}" />`
      : `<p class="card-note">Laporan ini tidak menyertakan foto bukti.</p>`;

    const rejection = report.rejectionReason
      ? `<div class="detail-alert">
           <strong>Alasan penolakan</strong>
           <p>${escapeHtml(report.rejectionReason)}</p>
         </div>`
      : "";

    const logs = report.logs?.length
      ? report.logs.map(timelineItem).join("")
      : `<p class="card-note">Belum ada catatan status.</p>`;

    openModal({
      eyebrow: escapeHtml(report.reportNo),
      title: report.title,
      body: `
        <div class="facility-detail-list">
          <div class="facility-detail-row"><span>Status</span><strong>${statusBadge(report.status)}</strong></div>
          <div class="facility-detail-row"><span>Fasilitas</span><strong>${escapeHtml(report.facilityName)}</strong></div>
          <div class="facility-detail-row"><span>Lokasi</span><strong>${escapeHtml(report.facilityLocation)}</strong></div>
          <div class="facility-detail-row"><span>Kategori</span><strong>${escapeHtml(report.category)}</strong></div>
          <div class="facility-detail-row"><span>Dikirim</span><strong>${formatDate(report.createdAt)}</strong></div>
          <div class="facility-detail-row"><span>Diperbarui</span><strong>${timeAgo(report.updatedAt)}</strong></div>
        </div>
        ${rejection}
        <p class="facility-detail-desc">${escapeHtml(report.description)}</p>
        ${photo}
        <div class="detail-section-title">Perjalanan status</div>
        <div class="timeline">${logs}</div>
      `,
      actions: [{ label: "Tutup", className: "btn btn-secondary", autofocus: true }],
    });
  } catch (error) {
    if (error.status === 401) {
      window.dispatchEvent(new CustomEvent("indutrack:unauthorized"));
      return;
    }

    showToast(error.message, "danger");
  }
}

export function initHistory() {
  if (!elements.view) return;

  elements.search.addEventListener("input", () => {
    filters.q = elements.search.value.trim();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => void loadHistory(), 260);
  });

  elements.status.addEventListener("change", () => {
    filters.status = elements.status.value;
    void loadHistory();
  });

  elements.retry.addEventListener("click", () => void loadHistory());

  elements.list.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target.closest("[data-report-detail]") : null;
    if (!target) return;
    void openReportDetail(target.dataset.reportDetail);
  });
}
