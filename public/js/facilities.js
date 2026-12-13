import { api } from "./api.js";
import {
  escapeHtml,
  openModal,
  showToast,
  statusBadge,
  timeAgo,
} from "./ui.js";

const CONDITION_LABELS = {
  baik: "Baik",
  perlu_perbaikan: "Perlu perbaikan",
  rusak: "Rusak",
};

const elements = {
  view: document.querySelector("#facilitiesView"),
  search: document.querySelector("#facilitySearch"),
  condition: document.querySelector("#facilityCondition"),
  category: document.querySelector("#facilityCategory"),
  resultCount: document.querySelector("#facilityResultCount"),
  reset: document.querySelector("#resetFacilityFilters"),
  emptyReset: document.querySelector("#emptyResetFacilities"),
  skeleton: document.querySelector("#facilitiesSkeleton"),
  error: document.querySelector("#facilitiesError"),
  errorText: document.querySelector("#facilitiesErrorText"),
  retry: document.querySelector("#retryFacilities"),
  empty: document.querySelector("#facilitiesEmpty"),
  grid: document.querySelector("#facilitiesGrid"),
};

const filters = {
  q: "",
  condition: "",
  category: "",
};

let loadToken = 0;
let searchTimer = null;

function conditionBadge(condition) {
  const label = CONDITION_LABELS[condition] ?? condition;
  return `<span class="condition-badge is-${escapeHtml(condition)}">${escapeHtml(label)}</span>`;
}

function facilityCard(facility) {
  const activeReports = Number(facility.activeReports ?? 0);

  return `
    <article class="facility-card">
      <div class="facility-card-head">
        ${conditionBadge(facility.condition)}
        <span class="facility-code">${escapeHtml(facility.code)}</span>
      </div>
      <h2 title="${escapeHtml(facility.name)}">${escapeHtml(facility.name)}</h2>
      <p class="facility-location">
        <svg class="icon" aria-hidden="true"><use href="#i-map-pin" /></svg>
        ${escapeHtml(facility.location)}
      </p>
      <p class="facility-desc">${escapeHtml(facility.description || "Belum ada deskripsi kondisi.")}</p>
      <div class="facility-card-foot">
        <span class="category-chip">${escapeHtml(facility.category)}</span>
        <span class="active-reports${activeReports > 0 ? " has-active" : ""}">
          ${activeReports > 0 ? `${activeReports} laporan aktif` : "Tidak ada laporan aktif"}
        </span>
      </div>
      <div class="facility-actions">
        <button type="button" class="btn btn-secondary" data-facility-detail="${facility.id}">Lihat detail</button>
        <button type="button" class="btn btn-primary" data-facility-report="${facility.id}">Laporkan</button>
      </div>
    </article>
  `;
}

function updateCategories(categories) {
  if (!elements.category) return;

  const selected = filters.category;
  elements.category.innerHTML = `
    <option value="">Semua kategori</option>
    ${categories
      .map(
        (category) =>
          `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`,
      )
      .join("")}
  `;

  elements.category.value = categories.includes(selected) ? selected : "";
  filters.category = elements.category.value;
}

function hasActiveFilters() {
  return Boolean(filters.q || filters.condition || filters.category);
}

function setLoading(isLoading) {
  if (!elements.skeleton) return;
  elements.skeleton.hidden = !isLoading;
  if (isLoading) {
    elements.grid.hidden = true;
    elements.empty.hidden = true;
    elements.error.hidden = true;
    elements.resultCount.textContent = "Memuat fasilitas...";
  }
}

function showError(message) {
  elements.skeleton.hidden = true;
  elements.grid.hidden = true;
  elements.empty.hidden = true;
  elements.errorText.textContent = message;
  elements.error.hidden = false;
}

function renderFacilities(data) {
  elements.skeleton.hidden = true;
  elements.error.hidden = true;
  updateCategories(data.categories ?? []);

  const total = Number(data.total ?? 0);
  elements.resultCount.textContent =
    total === 0 ? "Tidak ada fasilitas yang cocok" : `${total} fasilitas ditemukan`;
  elements.reset.hidden = !hasActiveFilters();

  if (total === 0) {
    elements.grid.hidden = true;
    elements.grid.innerHTML = "";
    elements.empty.hidden = false;
    return;
  }

  elements.empty.hidden = true;
  elements.grid.innerHTML = data.facilities.map(facilityCard).join("");
  elements.grid.hidden = false;
}

export async function loadFacilities() {
  const token = ++loadToken;
  setLoading(true);

  try {
    const data = await api.facilities(filters);
    if (token !== loadToken) return;
    renderFacilities(data);
  } catch (error) {
    if (token !== loadToken) return;

    if (error.status === 401) {
      window.dispatchEvent(new CustomEvent("indutrack:unauthorized"));
      return;
    }

    showError(error.message);
  }
}

function reportFromFacility(facilityId) {
  location.hash = `#/reports/new?facility=${encodeURIComponent(facilityId)}`;
}

async function openFacilityDetail(facilityId) {
  try {
    const data = await api.facility(facilityId);
    const { facility, reports } = data;

    const reportItems = reports.length
      ? reports
          .map(
            (report) => `
              <div class="detail-report">
                <div>
                  <strong>${escapeHtml(report.title)}</strong>
                  <span>${escapeHtml(report.reportNo)} &middot; ${timeAgo(report.createdAt)}</span>
                </div>
                ${statusBadge(report.status)}
              </div>
            `,
          )
          .join("")
      : `<p class="card-note">Kamu belum pernah melaporkan fasilitas ini.</p>`;

    openModal({
      eyebrow: "Detail fasilitas",
      title: facility.name,
      body: `
        <div class="facility-detail-list">
          <div class="facility-detail-row"><span>Kode</span><strong>${escapeHtml(facility.code)}</strong></div>
          <div class="facility-detail-row"><span>Kategori</span><strong>${escapeHtml(facility.category)}</strong></div>
          <div class="facility-detail-row"><span>Lokasi</span><strong>${escapeHtml(facility.location)}</strong></div>
          <div class="facility-detail-row"><span>Kondisi</span><strong>${conditionBadge(facility.condition)}</strong></div>
          <div class="facility-detail-row"><span>Laporan aktif</span><strong>${facility.activeReports}</strong></div>
          <div class="facility-detail-row"><span>Terakhir diperbarui</span><strong>${timeAgo(facility.updatedAt)}</strong></div>
        </div>
        <p class="facility-detail-desc">${escapeHtml(facility.description || "Belum ada deskripsi kondisi.")}</p>
        <div class="detail-section-title">Laporanmu di fasilitas ini</div>
        <div class="detail-report-list">${reportItems}</div>
      `,
      actions: [
        { label: "Tutup", className: "btn btn-secondary", autofocus: true },
        {
          label: "Laporkan kerusakan",
          className: "btn btn-primary",
          onClick: () => {
            reportFromFacility(facility.id);
            return true;
          },
        },
      ],
    });
  } catch (error) {
    if (error.status === 401) {
      window.dispatchEvent(new CustomEvent("indutrack:unauthorized"));
      return;
    }

    showToast(error.message, "danger");
  }
}

function applyFiltersFromControls() {
  filters.q = elements.search.value.trim();
  filters.condition = elements.condition.value;
  filters.category = elements.category.value;
}

function resetFilters() {
  filters.q = "";
  filters.condition = "";
  filters.category = "";
  elements.search.value = "";
  elements.condition.value = "";
  elements.category.value = "";
  void loadFacilities();
}

export function initFacilities() {
  if (!elements.view) return;

  elements.search.addEventListener("input", () => {
    filters.q = elements.search.value.trim();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => void loadFacilities(), 260);
  });

  elements.condition.addEventListener("change", () => {
    applyFiltersFromControls();
    void loadFacilities();
  });

  elements.category.addEventListener("change", () => {
    applyFiltersFromControls();
    void loadFacilities();
  });

  elements.reset.addEventListener("click", resetFilters);
  elements.emptyReset.addEventListener("click", resetFilters);
  elements.retry.addEventListener("click", () => void loadFacilities());

  elements.grid.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const detailButton = target.closest("[data-facility-detail]");
    if (detailButton) {
      void openFacilityDetail(detailButton.dataset.facilityDetail);
      return;
    }

    const reportButton = target.closest("[data-facility-report]");
    if (reportButton) {
      reportFromFacility(reportButton.dataset.facilityReport);
    }
  });
}
