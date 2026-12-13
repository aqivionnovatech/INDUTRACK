import { api } from "./api.js";
import { setButtonLoading } from "./ui.js";

function setFieldError(input, errorElement, message) {
  const field = input.closest(".field");
  field?.classList.toggle("has-error", Boolean(message));
  input.setAttribute("aria-invalid", message ? "true" : "false");
  errorElement.textContent = message ?? "";
  errorElement.hidden = !message;
}

function clearErrors(form) {
  form.querySelectorAll(".field").forEach((field) => field.classList.remove("has-error"));
  form.querySelectorAll(".field-error").forEach((element) => {
    element.textContent = "";
    element.hidden = true;
  });
  form.querySelectorAll("input").forEach((input) => input.setAttribute("aria-invalid", "false"));
}

function showAlert(alertElement, textElement, message) {
  textElement.textContent = message;
  alertElement.hidden = false;
}

function hideAlert(alertElement) {
  alertElement.hidden = true;
}

export function initLogin({ onSuccess } = {}) {
  const form = document.querySelector("#loginForm");
  const nisInput = document.querySelector("#nis");
  const passwordInput = document.querySelector("#password");
  const nisError = document.querySelector("#nisError");
  const passwordError = document.querySelector("#passwordError");
  const alertElement = document.querySelector("#loginAlert");
  const alertText = document.querySelector("#loginAlertText");
  const submitButton = document.querySelector("#loginSubmit");
  const toggleButton = document.querySelector("#togglePassword");

  if (!form) return;

  toggleButton?.addEventListener("click", () => {
    const isVisible = passwordInput.type === "text";
    passwordInput.type = isVisible ? "password" : "text";
    toggleButton.setAttribute("aria-pressed", String(!isVisible));
    toggleButton.setAttribute("aria-label", isVisible ? "Tampilkan password" : "Sembunyikan password");
    toggleButton.querySelector("use")?.setAttribute("href", isVisible ? "#i-eye" : "#i-eye-off");
    passwordInput.focus();
  });

  document.querySelector("#demoFill")?.addEventListener("click", () => {
    nisInput.value = "12345678";
    passwordInput.value = "Siswa#2026";
    setFieldError(nisInput, nisError, "");
    setFieldError(passwordInput, passwordError, "");
    passwordInput.focus();
  });

  nisInput.addEventListener("input", () => setFieldError(nisInput, nisError, ""));
  passwordInput.addEventListener("input", () => setFieldError(passwordInput, passwordError, ""));

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearErrors(form);
    hideAlert(alertElement);

    const nis = nisInput.value.trim();
    const password = passwordInput.value;

    let invalid = false;

    if (nis.length < 5) {
      setFieldError(nisInput, nisError, "NIS minimal 5 karakter.");
      invalid = true;
    } else if (!/^[A-Za-z0-9._-]+$/.test(nis)) {
      setFieldError(nisInput, nisError, "Format NIS tidak valid.");
      invalid = true;
    }

    if (password.length < 8) {
      setFieldError(passwordInput, passwordError, "Password minimal 8 karakter.");
      invalid = true;
    }

    if (invalid) {
      (nis.length < 5 || !/^[A-Za-z0-9._-]+$/.test(nis) ? nisInput : passwordInput).focus();
      return;
    }

    setButtonLoading(submitButton, true, "Memeriksa...");

    try {
      const result = await api.login({ nis, password });
      form.reset();
      onSuccess?.(result.student);
    } catch (error) {
      if (Array.isArray(error.details) && error.details.length > 0) {
        for (const detail of error.details) {
          if (detail.field === "nis") setFieldError(nisInput, nisError, detail.message);
          if (detail.field === "password") {
            setFieldError(passwordInput, passwordError, detail.message);
          }
        }
      }

      showAlert(
        alertElement,
        alertText,
        error.status === 429
          ? "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi."
          : error.message,
      );
      passwordInput.select();
    } finally {
      setButtonLoading(submitButton, false);
    }
  });
}
