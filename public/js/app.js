import { api } from "./api.js";
import { initLogin } from "./auth.js";
import { loadDashboard } from "./dashboard.js";
import { initFacilities, loadFacilities } from "./facilities.js";
import { initHistory, loadHistory } from "./history.js";
import { initNotifications, loadNotifications } from "./notifications.js";
import { initProfile, loadProfile } from "./profile.js";
import { initReport, loadReportForm } from "./report.js";
import {
  closeAllModals,
  formatDateLong,
  initials,
  openModal,
  showToast,
} from "./ui.js";

const authScreen = document.querySelector("#authScreen");
const bootScreen = document.querySelector("#bootScreen");
const appShell = document.querySelector("#appShell");
const sidebar = document.querySelector("#sidebar");
const sidebarScrim = document.querySelector("#sidebarScrim");
const menuButton = document.querySelector("#menuButton");
const userMenuButton = document.querySelector("#userMenuButton");
const userMenu = document.querySelector("#userMenu");
const notificationButton = document.querySelector("#notificationButton");
const logoutButton = document.querySelector("#logoutButton");
const todayLabel = document.querySelector("#todayLabel");
const dashboardView = document.querySelector("#dashboardView");
const facilitiesView = document.querySelector("#facilitiesView");
const reportView = document.querySelector("#reportView");
const historyView = document.querySelector("#historyView");
const notificationsView = document.querySelector("#notificationsView");
const profileView = document.querySelector("#profileView");
const navLinks = sidebar?.querySelectorAll("a[data-route]") ?? [];
const navLiquid = document.querySelector("#navLiquid");
const navList = sidebar?.querySelector(".nav-list");

const ROUTES = {
  dashboard: { view: dashboardView, title: "Dashboard - InduTrack" },
  facilities: { view: facilitiesView, title: "Fasilitas - InduTrack" },
  report: { view: reportView, title: "Lapor Kerusakan - InduTrack" },
  history: { view: historyView, title: "Riwayat - InduTrack" },
  notifications: { view: notificationsView, title: "Notifikasi - InduTrack" },
  profile: { view: profileView, title: "Profil - InduTrack" },
};

let authenticated = false;

function parseRoute() {
  const raw = location.hash.replace(/^#\/?/, "");
  const [path = "", query = ""] = raw.split("?");
  const segments = path.split("/").filter(Boolean);

  if (segments.length === 0) {
    return { name: "dashboard", facilityId: "", valid: true };
  }

  if (segments.length === 1 && segments[0] === "dashboard") {
    return { name: "dashboard", facilityId: "", valid: true };
  }

  if (segments.length === 1 && segments[0] === "facilities") {
    return { name: "facilities", facilityId: "", valid: true };
  }

  if (segments.length === 1 && segments[0] === "history") {
    return { name: "history", facilityId: "", valid: true };
  }

  if (segments.length === 1 && segments[0] === "notifications") {
    return { name: "notifications", facilityId: "", valid: true };
  }

  if (segments.length === 1 && segments[0] === "profile") {
    return { name: "profile", facilityId: "", valid: true };
  }

  if (segments.length === 2 && segments[0] === "reports" && segments[1] === "new") {
    const facilityId = new URLSearchParams(query).get("facility") ?? "";
    return { name: "report", facilityId, valid: true };
  }

  return { name: "dashboard", facilityId: "", valid: false };
}

function showView(name) {
  for (const [routeName, route] of Object.entries(ROUTES)) {
    if (route.view) route.view.hidden = routeName !== name;
  }

  for (const link of navLinks) {
    const isActive = link.dataset.route === name;
    link.classList.toggle("is-active", isActive);
    if (isActive) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  }

  positionNavLiquid();
  document.title = ROUTES[name]?.title ?? "InduTrack";
  setSidebar(false);
  setUserMenu(false);
}

function renderRoute({ initial = false } = {}) {
  if (!authenticated) return;

  let route = parseRoute();

  if (!route.valid) {
    history.replaceState(null, "", "#/dashboard");
    route = parseRoute();
  }

  showView(route.name);
  window.scrollTo({ top: 0, behavior: initial ? "auto" : "smooth" });

  if (route.name === "dashboard") {
    void loadDashboard();
  } else if (route.name === "facilities") {
    void loadFacilities();
  } else if (route.name === "report") {
    void loadReportForm(route.facilityId);
  } else if (route.name === "history") {
    void loadHistory();
  } else if (route.name === "notifications") {
    void loadNotifications();
  } else if (route.name === "profile") {
    void loadProfile();
  }
}

function positionNavLiquid() {
  if (!navLiquid || !navList) return;

  const active = navList.querySelector(".nav-link.is-active");
  if (!active) {
    navLiquid.classList.remove("is-ready");
    return;
  }

  navLiquid.style.width = `${active.offsetWidth}px`;
  navLiquid.style.height = `${active.offsetHeight}px`;
  navLiquid.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;

  requestAnimationFrame(() => navLiquid.classList.add("is-ready"));
}

function setSidebar(open) {
  document.body.classList.toggle("nav-open", open);
  menuButton?.setAttribute("aria-expanded", String(open));
  if (open) {
    sidebar?.querySelector(".nav-link")?.focus();
  }
}

function setUserMenu(open) {
  if (!userMenu || !userMenuButton) return;
  userMenu.hidden = !open;
  userMenuButton.setAttribute("aria-expanded", String(open));
}

function setProfile(student) {
  const avatarText = initials(student.fullName);
  const meta = `${student.nis} - ${student.className}`;

  for (const id of ["sidebarAvatar", "topbarAvatar", "menuAvatar"]) {
    const element = document.querySelector(`#${id}`);
    if (element) element.textContent = avatarText;
  }

  for (const id of ["sidebarName", "topbarName", "menuName"]) {
    const element = document.querySelector(`#${id}`);
    if (element) element.textContent = student.fullName;
  }

  const sidebarMeta = document.querySelector("#sidebarMeta");
  const menuMeta = document.querySelector("#menuMeta");
  if (sidebarMeta) sidebarMeta.textContent = meta;
  if (menuMeta) menuMeta.textContent = meta;
}

function enterApp(student) {
  authenticated = true;
  setProfile(student);
  closeAllModals();
  setUserMenu(false);
  setSidebar(false);

  bootScreen.hidden = true;
  authScreen.hidden = true;
  appShell.hidden = false;

  if (!location.hash || !parseRoute().valid) {
    history.replaceState(null, "", "#/dashboard");
  }

  renderRoute({ initial: true });
  registerServiceWorker();
}

function showAuth() {
  authenticated = false;
  closeAllModals();
  setUserMenu(false);
  setSidebar(false);

  bootScreen.hidden = true;
  appShell.hidden = true;
  authScreen.hidden = false;
  document.title = "Masuk - InduTrack";
  history.replaceState(null, "", "#/dashboard");
}

async function performLogout() {
  try {
    await api.logout();
  } catch {
    // Sesi lokal tetap diakhiri walau server tidak dapat dihubungi.
  }

  showAuth();
  showToast("Kamu telah keluar dari InduTrack.", "success");
}

function confirmLogout() {
  setUserMenu(false);

  openModal({
    eyebrow: "Akun siswa",
    title: "Keluar dari InduTrack?",
    body: "<p>Kamu perlu memasukkan NIS dan password lagi untuk membuka panel siswa.</p>",
    actions: [
      { label: "Batal", className: "btn btn-ghost" },
      {
        label: "Keluar",
        className: "btn btn-primary",
        autofocus: true,
        onClick: async () => {
          await performLogout();
          return true;
        },
      },
    ],
  });
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (location.protocol === "file:") return;

  navigator.serviceWorker.register("/sw.js").catch(() => {
    // Aplikasi tetap berjalan tanpa dukungan offline.
  });
}

function bindEvents() {
  menuButton?.addEventListener("click", () => {
    setSidebar(!document.body.classList.contains("nav-open"));
  });

  sidebarScrim?.addEventListener("click", () => setSidebar(false));

  navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      setSidebar(false);
      setUserMenu(false);
    });
  });

  window.addEventListener("hashchange", () => renderRoute());
  window.addEventListener("resize", positionNavLiquid);
  window.addEventListener("load", positionNavLiquid);

  userMenuButton?.addEventListener("click", (event) => {
    event.stopPropagation();
    setUserMenu(userMenu?.hidden ?? true);
  });

  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Node)) return;
    if (!userMenu?.contains(event.target)) setUserMenu(false);
  });

  notificationButton?.addEventListener("click", () => {
    setUserMenu(false);
    location.hash = "#/notifications";
  });

  logoutButton?.addEventListener("click", confirmLogout);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setUserMenu(false);
      if (document.body.classList.contains("nav-open")) setSidebar(false);
    }
  });

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target.closest("[data-pending]") : null;
    if (!target) return;

    event.preventDefault();
    showToast(`${target.dataset.pending} akan tersedia pada tahap berikutnya.`);
    setSidebar(false);
    setUserMenu(false);
  });

  window.addEventListener("indutrack:unauthorized", () => {
    if (appShell.hidden) return;
    showAuth();
    showToast("Sesi berakhir. Silakan masuk kembali.", "danger");
  });
}

function setToday() {
  if (todayLabel) todayLabel.textContent = formatDateLong(new Date());
}

async function boot() {
  bindEvents();
  setToday();
  initFacilities();
  initReport();
  initHistory();
  initNotifications();
  initProfile();

  initLogin({
    onSuccess: (student) => enterApp(student),
  });

  try {
    const result = await api.me();
    enterApp(result.student);
  } catch (error) {
    showAuth();
    if (error.status !== 401) {
      showToast(error.message, "danger");
    }
  }
}

void boot();
