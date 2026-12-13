import { api } from "./api.js";
import {
  escapeHtml,
  openModal,
  setButtonLoading,
  showToast,
  statusBadge,
} from "./ui.js";

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const elements = {
  form: document.querySelector("#reportForm"),
  facility: document.querySelector("#reportFacility"),
  title: document.querySelector("#reportSubject"),
  titleCount: document.querySelector("#reportSubjectCount"),
  description: document.querySelector("#reportDescription"),
  descriptionCount: document.querySelector("#reportDescriptionCount"),
  photo: document.querySelector("#reportPhoto"),
  dropzone: document.querySelector("#photoDropzone"),
  photoEmpty: document.querySelector("#photoEmpty"),
  photoPreviewWrap: document.querySelector("#photoPreviewWrap"),
  photoPreview: document.querySelector("#photoPreview"),
  photoFileName: document.querySelector("#photoFileName"),
  choosePhoto: document.querySelector("#choosePhoto"),
  removePhoto: document.querySelector("#removePhoto"),
  alert: document.querySelector("#reportAlert"),
  alertText: document.querySelector("#reportAlertText"),
  submit: document.querySelector("#reportSubmit"),
};

const fieldErrors = {
  facilityId: document.querySelector("#reportFacilityError"),
  title: document.querySelector("#reportSubjectError"),
  description: document.querySelector("#reportDescriptionError"),
  photo: document.querySelector("#reportPhotoError"),
};

const fieldElements = {
  facilityId: elements.facility,
  title: elements.title,
  description: elements.description,
  photo: elements.photo,
};

let selectedFile = null;
let previewUrl = null;
let facilityLoadToken = 0;

function setFieldError(field, message) {
  const errorElement = fieldErrors[field];
  const inputElement = fieldElements[field];
  if (!errorElement || !inputElement) return;

  const wrapper = inputElement.closest(".field");
  wrapper?.classList.toggle("has-error", Boolean(message));
  errorElement.textContent = message ?? "";
  errorElement.hidden = !message;
}

function clearFieldError(field) {
  setFieldError(field, "");
}

function clearAllErrors() {
  for (const field of Object.keys(fieldErrors)) clearFieldError(field);
  hideAlert();
}

function showAlert(message) {
  if (!elements.alert || !elements.alertText) return;
  elements.alertText.textContent = message;
  elements.alert.hidden = false;
}

function hideAlert() {
  if (elements.alert) elements.alert.hidden = true;
}

function updateCounts() {
  elements.titleCount.textContent = `${elements.title.value.length}/120`;
  elements.descriptionCount.textContent = `${elements.description.value.length}/1500`;
}

function revokePreview() {
  if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
    previewUrl = null;
  }
}

function clearPhoto({ keepInput = false } = {}) {
  revokePreview();
  selectedFile = null;
  if (!keepInput) elements.photo.value = "";

  elements.photoPreview.removeAttribute("src");
  elements.photoPreviewWrap.hidden = true;
  elements.photoEmpty.hidden = false;
  elements.dropzone.classList.remove("has-file");
  clearFieldError("photo");
}

function setPhoto(file) {
  const clientError = validatePhotoFile(file);

  if (clientError) {
    clearPhoto();
    setFieldError("photo", clientError);
    return;
  }

  revokePreview();
  selectedFile = file;
  previewUrl = URL.createObjectURL(file);

  elements.photoPreview.src = previewUrl;
  elements.photoPreviewWrap.hidden = false;
  elements.photoEmpty.hidden = true;
  elements.photoFileName.textContent = file.name;
  elements.dropzone.classList.add("has-file");
  clearFieldError("photo");
}

function validatePhotoFile(file) {
  if (!file) return "Foto bukti kerusakan wajib diunggah.";
  if (file.size === 0) return "File foto kosong. Pilih foto lain.";
  if (!ALLOWED_PHOTO_TYPES.has(file.type)) {
    return "Format foto harus JPG, PNG, atau WEBP.";
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return "Ukuran foto maksimal 5 MB.";
  }
  return "";
}

async function loadFacilityOptions(selectedId) {
  const token = ++facilityLoadToken;
  elements.facility.disabled = true;
  elements.facility.innerHTML =
    '<option value="">Memuat daftar fasilitas...</option>';

  try {
    const data = await api.facilities();
    if (token !== facilityLoadToken) return;

    const options = data.facilities
      .map(
        (facility) =>
          `<option value="${facility.id}">${escapeHtml(facility.name)} &middot; ${escapeHtml(facility.location)} (${escapeHtml(facility.code)})</option>`,
      )
      .join("");

    elements.facility.innerHTML = `
      <option value="">Pilih fasilitas</option>
      ${options}
    `;
    elements.facility.disabled = false;

    if (selectedId && data.facilities.some((facility) => String(facility.id) === String(selectedId))) {
      elements.facility.value = String(selectedId);
    }
  } catch (error) {
    if (token !== facilityLoadToken) return;

    if (error.status === 401) {
      window.dispatchEvent(new CustomEvent("indutrack:unauthorized"));
      return;
    }

    elements.facility.innerHTML =
      '<option value="">Daftar fasilitas gagal dimuat</option>';
    elements.facility.disabled = false;
    showAlert("Daftar fasilitas gagal dimuat. Kembali ke halaman fasilitas lalu coba lagi.");
    showToast(error.message, "danger");
  }
}

function resetForm() {
  elements.form.reset();
  selectedFile = null;
  revokePreview();
  elements.photo.value = "";
  elements.photoPreview.removeAttribute("src");
  elements.photoPreviewWrap.hidden = true;
  elements.photoEmpty.hidden = false;
  elements.dropzone.classList.remove("has-file");
  updateCounts();
  clearAllErrors();
}

function validateForm() {
  clearAllErrors();
  let firstInvalid = null;

  const facilityId = elements.facility.value;
  const title = elements.title.value.trim();
  const description = elements.description.value.trim();

  if (!facilityId) {
    setFieldError("facilityId", "Pilih fasilitas yang mengalami kerusakan.");
    firstInvalid ??= elements.facility;
  }

  if (title.length < 5) {
    setFieldError("title", "Judul minimal 5 karakter.");
    firstInvalid ??= elements.title;
  }

  if (description.length < 10) {
    setFieldError("description", "Deskripsi minimal 10 karakter.");
    firstInvalid ??= elements.description;
  }

  const photoError = validatePhotoFile(selectedFile ?? elements.photo.files[0]);
  if (photoError) {
    setFieldError("photo", photoError);
    firstInvalid ??= elements.choosePhoto;
  }

  if (firstInvalid) {
    firstInvalid.focus();
    return null;
  }

  return {
    facilityId,
    title,
    description,
    photo: selectedFile ?? elements.photo.files[0],
  };
}

function handleServerError(error) {
  if (Array.isArray(error.details)) {
    for (const detail of error.details) {
      if (detail.field in fieldErrors) setFieldError(detail.field, detail.message);
    }
  }

  if (["PHOTO_REQUIRED", "INVALID_PHOTO_TYPE", "PHOTO_TOO_LARGE"].includes(error.code)) {
    setFieldError("photo", error.message);
  }

  showAlert(error.message);
}

function showSuccess(report) {
  openModal({
    eyebrow: "Laporan terkirim",
    title: "Laporan berhasil dibuat",
    body: `
      <p class="modal-copy">Laporanmu sudah masuk ke antrean verifikasi teknisi sarana prasarana.</p>
      <div class="facility-detail-list">
        <div class="facility-detail-row"><span>Nomor laporan</span><strong>${escapeHtml(report.reportNo)}</strong></div>
        <div class="facility-detail-row"><span>Fasilitas</span><strong>${escapeHtml(report.facilityName)}</strong></div>
        <div class="facility-detail-row"><span>Status</span><strong>${statusBadge(report.status)}</strong></div>
      </div>
      <p class="facility-detail-desc">Pantau perubahan status laporan pada dashboard. Kamu akan melihat catatan teknisi saat laporan diproses.</p>
    `,
    actions: [
      {
        label: "Kembali ke dashboard",
        className: "btn btn-secondary",
        onClick: () => {
          location.hash = "#/dashboard";
          return true;
        },
      },
      {
        label: "Lihat fasilitas",
        className: "btn btn-primary",
        autofocus: true,
        onClick: () => {
          location.hash = "#/facilities";
          return true;
        },
      },
    ],
  });
}

async function submitReport(event) {
  event.preventDefault();

  const payload = validateForm();
  if (!payload) return;

  const formData = new FormData();
  formData.set("facilityId", payload.facilityId);
  formData.set("title", payload.title);
  formData.set("description", payload.description);
  formData.set("photo", payload.photo);

  setButtonLoading(elements.submit, true, "Mengirim laporan...");

  try {
    const data = await api.createReport(formData);
    const report = data.report;

    resetForm();
    showToast(`Laporan ${report.reportNo} berhasil dikirim.`, "success");
    showSuccess(report);
  } catch (error) {
    if (error.status === 401) {
      window.dispatchEvent(new CustomEvent("indutrack:unauthorized"));
      return;
    }

    handleServerError(error);
  } finally {
    setButtonLoading(elements.submit, false);
  }
}

export function initReport() {
  if (!elements.form) return;

  elements.choosePhoto.addEventListener("click", (event) => {
    event.stopPropagation();
    elements.photo.click();
  });

  elements.photo.addEventListener("change", () => {
    const [file] = elements.photo.files ?? [];
    if (file) setPhoto(file);
  });

  elements.removePhoto.addEventListener("click", (event) => {
    event.stopPropagation();
    clearPhoto();
  });

  elements.dropzone.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("button")) return;
    if (elements.dropzone.classList.contains("has-file")) return;
    elements.photo.click();
  });

  elements.dropzone.addEventListener("dragover", (event) => {
    event.preventDefault();
    elements.dropzone.classList.add("is-dragging");
  });

  elements.dropzone.addEventListener("dragleave", (event) => {
    if (!(event.relatedTarget instanceof Node) || !elements.dropzone.contains(event.relatedTarget)) {
      elements.dropzone.classList.remove("is-dragging");
    }
  });

  elements.dropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    elements.dropzone.classList.remove("is-dragging");
    const [file] = event.dataTransfer?.files ?? [];
    if (file) setPhoto(file);
  });

  elements.title.addEventListener("input", () => {
    updateCounts();
    clearFieldError("title");
    hideAlert();
  });

  elements.description.addEventListener("input", () => {
    updateCounts();
    clearFieldError("description");
    hideAlert();
  });

  elements.facility.addEventListener("change", () => {
    clearFieldError("facilityId");
    hideAlert();
  });

  elements.form.addEventListener("submit", (event) => void submitReport(event));

  updateCounts();
}

export async function loadReportForm(facilityId = "") {
  resetForm();
  await loadFacilityOptions(facilityId);
}
