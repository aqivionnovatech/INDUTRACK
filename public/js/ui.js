const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const longDateFormatter = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

const STATUS_LABELS = {
  menunggu: "Menunggu",
  diproses: "Diproses",
  selesai: "Selesai",
  ditolak: "Ditolak",
};

const ESCAPE_MAP = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ESCAPE_MAP[char]);
}

export function statusLabel(status) {
  return STATUS_LABELS[status] ?? status ?? "-";
}

export function statusBadge(status) {
  const safeStatus = STATUS_LABELS[status] ? status : "menunggu";
  return `<span class="badge badge-${safeStatus}">${statusLabel(safeStatus)}</span>`;
}

export function formatDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return dateFormatter.format(date);
}

export function formatDateLong(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return longDateFormatter.format(date);
}

export function timeAgo(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  const diffMs = Date.now() - date.getTime();
  const minutes = Math.round(diffMs / 60_000);

  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;

  const days = Math.round(hours / 24);
  if (days < 7) return `${days} hari lalu`;

  return formatDate(date);
}

export function greetingForHour(hour) {
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 19) return "Selamat sore";
  return "Selamat malam";
}

export function initials(fullName) {
  const parts = String(fullName ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return "S";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function setButtonLoading(button, isLoading, loadingLabel = "Memproses...") {
  if (!button) return;

  const label = button.querySelector(".btn-label");
  const spinner = button.querySelector(".spinner");

  if (isLoading) {
    if (label) {
      button.dataset.idleLabel = label.textContent;
      label.textContent = loadingLabel;
    }
    if (spinner) spinner.hidden = false;
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    return;
  }

  if (label && button.dataset.idleLabel) {
    label.textContent = button.dataset.idleLabel;
  }
  if (spinner) spinner.hidden = true;
  button.disabled = false;
  button.removeAttribute("aria-busy");
}

export function setNotificationBadge(count) {
  const unread = Number(count ?? 0);
  const label = unread > 9 ? "9+" : String(unread);

  const dot = document.querySelector("#notificationDot");
  if (dot) {
    dot.textContent = label;
    dot.hidden = unread <= 0;
  }

  const navPill = document.querySelector("#navNotificationCount");
  if (navPill) {
    navPill.textContent = label;
    navPill.hidden = unread <= 0;
  }

  document
    .querySelector("#notificationButton")
    ?.setAttribute(
      "aria-label",
      unread > 0
        ? `Buka notifikasi, ${unread} belum dibaca`
        : "Buka notifikasi",
    );
}

export function showToast(message, variant = "info") {
  const region = document.querySelector("#toastRegion");
  if (!region) return;

  const iconId =
    variant === "success"
      ? "i-check-circle"
      : variant === "danger"
        ? "i-alert"
        : "i-activity";

  const toast = document.createElement("div");
  toast.className = `toast${variant !== "info" ? ` is-${variant}` : ""}`;
  toast.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#${iconId}" /></svg><span></span>`;
  toast.querySelector("span").textContent = message;
  region.append(toast);

  const remove = () => {
    if (!toast.isConnected) return;
    toast.classList.add("is-leaving");
    setTimeout(() => toast.remove(), 200);
  };

  const timer = setTimeout(remove, 4200);
  toast.addEventListener("click", () => {
    clearTimeout(timer);
    remove();
  });
}

export function closeAllModals() {
  document.querySelectorAll(".modal-backdrop").forEach((element) => element.remove());
  document.body.classList.remove("modal-open");
}

export function openModal({
  eyebrow = "",
  title,
  body = "",
  actions = [],
  onClose,
} = {}) {
  closeAllModals();

  const previousFocus = document.activeElement;
  const backdrop = document.createElement("div");
  backdrop.className = "modal-backdrop";

  const modal = document.createElement("div");
  modal.className = "modal";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("aria-labelledby", "modalTitle");

  const head = document.createElement("div");
  head.className = "modal-head";
  head.innerHTML = `
    <div>
      ${eyebrow ? `<span class="card-eyebrow">${escapeHtml(eyebrow)}</span>` : ""}
      <h2 id="modalTitle">${escapeHtml(title ?? "")}</h2>
    </div>
    <button type="button" class="modal-close" aria-label="Tutup dialog">
      <svg class="icon" aria-hidden="true"><use href="#i-x" /></svg>
    </button>
  `;

  const bodyElement = document.createElement("div");
  bodyElement.className = "modal-body";
  bodyElement.innerHTML = body;

  const foot = document.createElement("div");
  foot.className = "modal-foot";

  modal.append(head, bodyElement);

  let closed = false;

  function close() {
    if (closed) return;
    closed = true;
    document.removeEventListener("keydown", onKeyDown);
    backdrop.remove();
    document.body.classList.remove("modal-open");
    if (previousFocus instanceof HTMLElement) previousFocus.focus();
    onClose?.();
  }

  function onKeyDown(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  }

  head.querySelector(".modal-close").addEventListener("click", close);
  backdrop.addEventListener("mousedown", (event) => {
    if (event.target === backdrop) close();
  });
  document.addEventListener("keydown", onKeyDown);

  for (const action of actions) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = action.className ?? "btn btn-secondary";
    button.textContent = action.label;

    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        const shouldClose = await action.onClick?.(close);
        if (shouldClose !== false) close();
      } finally {
        button.disabled = false;
      }
    });

    foot.append(button);
  }

  if (actions.length > 0) {
    modal.append(foot);
  }

  backdrop.append(modal);
  document.body.append(backdrop);
  document.body.classList.add("modal-open");

  const autofocusAction = actions.find((action) => action.autofocus);
  if (autofocusAction) {
    foot.children[actions.indexOf(autofocusAction)]?.focus();
  } else {
    head.querySelector(".modal-close")?.focus();
  }

  return { close };
}
