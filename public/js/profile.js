import { api } from "./api.js";
import {
  formatDate,
  initials,
  setButtonLoading,
  showToast,
} from "./ui.js";

const elements = {
  view: document.querySelector("#profileView"),
  avatar: document.querySelector("#profileAvatar"),
  name: document.querySelector("#profileName"),
  meta: document.querySelector("#profileMeta"),
  nis: document.querySelector("#profileNis"),
  fullName: document.querySelector("#profileFullName"),
  className: document.querySelector("#profileClass"),
  major: document.querySelector("#profileMajor"),
  joined: document.querySelector("#profileJoined"),
  form: document.querySelector("#passwordForm"),
  current: document.querySelector("#currentPassword"),
  next: document.querySelector("#newPassword"),
  confirm: document.querySelector("#confirmPassword"),
  currentError: document.querySelector("#currentPasswordError"),
  nextError: document.querySelector("#newPasswordError"),
  confirmError: document.querySelector("#confirmPasswordError"),
  alert: document.querySelector("#passwordAlert"),
  alertText: document.querySelector("#passwordAlertText"),
  submit: document.querySelector("#passwordSubmit"),
};

function setFieldError(input, errorElement, message) {
  const field = input.closest(".field");
  field?.classList.toggle("has-error", Boolean(message));
  input.setAttribute("aria-invalid", message ? "true" : "false");
  errorElement.textContent = message ?? "";
  errorElement.hidden = !message;
}

function clearErrors() {
  setFieldError(elements.current, elements.currentError, "");
  setFieldError(elements.next, elements.nextError, "");
  setFieldError(elements.confirm, elements.confirmError, "");
  elements.alert.hidden = true;
}

function renderProfile(student) {
  const meta = `${student.nis} - ${student.className}`;

  elements.avatar.textContent = initials(student.fullName);
  elements.name.textContent = student.fullName;
  elements.meta.textContent = meta;
  elements.nis.textContent = student.nis;
  elements.fullName.textContent = student.fullName;
  elements.className.textContent = student.className || "-";
  elements.major.textContent = student.major || "-";
  elements.joined.textContent = formatDate(student.createdAt);
}

export async function loadProfile() {
  if (!elements.view) return;

  try {
    const data = await api.me();
    renderProfile(data.student);
  } catch (error) {
    if (error.status === 401) {
      window.dispatchEvent(new CustomEvent("indutrack:unauthorized"));
      return;
    }

    showToast(error.message, "danger");
  }
}

async function submitPassword(event) {
  event.preventDefault();
  clearErrors();

  const currentPassword = elements.current.value;
  const newPassword = elements.next.value;
  const confirmation = elements.confirm.value;

  let invalid = false;

  if (!currentPassword) {
    setFieldError(elements.current, elements.currentError, "Password saat ini wajib diisi.");
    invalid = true;
  }

  if (newPassword.length < 8) {
    setFieldError(elements.next, elements.nextError, "Password baru minimal 8 karakter.");
    invalid = true;
  } else if (newPassword === currentPassword) {
    setFieldError(elements.next, elements.nextError, "Password baru harus berbeda dari password saat ini.");
    invalid = true;
  }

  if (confirmation !== newPassword) {
    setFieldError(elements.confirm, elements.confirmError, "Ulangi password baru dengan benar.");
    invalid = true;
  }

  if (invalid) {
    (elements.current.value ? (newPassword.length < 8 ? elements.next : elements.confirm) : elements.current).focus();
    return;
  }

  setButtonLoading(elements.submit, true, "Menyimpan...");

  try {
    await api.changePassword({ currentPassword, newPassword });
    elements.form.reset();
    showToast("Password berhasil diperbarui.", "success");
  } catch (error) {
    if (error.status === 401 && error.code === "UNAUTHENTICATED") {
      window.dispatchEvent(new CustomEvent("indutrack:unauthorized"));
      return;
    }

    if (Array.isArray(error.details) && error.details.length > 0) {
      const map = {
        currentPassword: [elements.current, elements.currentError],
        newPassword: [elements.next, elements.nextError],
      };

      for (const detail of error.details) {
        const entry = map[detail.field];
        if (entry) setFieldError(entry[0], entry[1], detail.message);
      }
      return;
    }

    elements.alertText.textContent = error.message;
    elements.alert.hidden = false;
  } finally {
    setButtonLoading(elements.submit, false);
  }
}

export function initProfile() {
  if (!elements.view) return;

  elements.form.addEventListener("submit", (event) => void submitPassword(event));

  for (const input of [elements.current, elements.next, elements.confirm]) {
    input.addEventListener("input", () => {
      const map = new Map([
        [elements.current, elements.currentError],
        [elements.next, elements.nextError],
        [elements.confirm, elements.confirmError],
      ]);
      setFieldError(input, map.get(input), "");
    });
  }
}
