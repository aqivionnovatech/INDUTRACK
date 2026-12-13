

"use strict";
const STORAGE_KEY = "indutrack_sekolah_reports_v2";
const AUTH_KEY = "indutrack_auth_v1";
const USERS_KEY = "indutrack_users_v1";

const URGENCY_META = {
  tinggi: { label: "Tinggi", badgeClass: "tinggi" },
  sedang: { label: "Sedang", badgeClass: "sedang-u" },
  rendah: { label: "Rendah", badgeClass: "rendah" },
};
const STATUS_META = {
  baru:    { label: "Menunggu",    badgeClass: "status-baru" },
  proses:  { label: "Diproses",     badgeClass: "status-proses" },
  selesai: { label: "Selesai",      badgeClass: "status-selesai" },
};

const ACTION_ICONS = {
  process:
    '<svg class="btn-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h9"/><path d="M11.5 8.5 15 12l-3.5 3.5"/></svg>',
  done:
    '<svg class="btn-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12.5 9.5 17 19 7.5"/></svg>',
};

let reports = [];
let currentSection = "dashboard";
let currentUser = null; // { type: 'siswa'|'teknisi'|'umum', name, id?, nisn? }
let pullStartY = 0;
let isPulling = false;


function generateId() {
  return (
    "RPT-" +
    Date.now().toString(36).toUpperCase().slice(-5) +
    Math.floor(Math.random() * 90 + 10)
  );
}

function esc(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function formatDateTime(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return "-";
  const now = new Date();
  const diffMs = now - d;
  const diffMin = Math.floor(diffMs / 60000);
  const diffHour = Math.floor(diffMs / 3600000);

  // Show relative time for recent items
  if (diffMin < 1) return "Baru saja";
  if (diffMin < 60) return `${diffMin}m lalu`;
  if (diffHour < 24) return `${diffHour}j lalu`;

  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function saveReports() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
  } catch (_) {}
}

function loadReports() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    reports = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(reports)) reports = [];
  } catch (_) {
    reports = [];
  }
}

function loadAuth() {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (raw) {
      currentUser = JSON.parse(raw);
    }
  } catch (_) {
    currentUser = null;
  }
}

function saveAuth() {
  try {
    if (currentUser) {
      localStorage.setItem(AUTH_KEY, JSON.stringify(currentUser));
    } else {
      localStorage.removeItem(AUTH_KEY);
    }
  } catch (_) {}
}

/* ============================================================
   3. SEED DATA
   ============================================================ */
function seedData() {
  if (reports.length > 0) return;
  const now = Date.now();
  reports = [
    {
      id: generateId(),
      facility: "Proyektor Ruang 10",
      location: "Ruang Kelas",
      urgency: "tinggi",
      description: "Proyektor tidak menampilkan gambar, hanya suara. KBM TIK terganggu.",
      reporterType: "Guru",
      reporterName: "Bpk. Ahmad Fauzi",
      status: "baru",
      createdAt: new Date(now - 1000 * 60 * 25).toISOString(),
    },
    {
      id: generateId(),
      facility: "Kran Air Toilet",
      location: "Toilet",
      urgency: "sedang",
      description: "Kran air rusak, air terus mengalir sehingga boros.",
      reporterType: "Staf",
      reporterName: "Ibu Rina",
      status: "proses",
      createdAt: new Date(now - 1000 * 60 * 60 * 5).toISOString(),
    },
    {
      id: generateId(),
      facility: "AC Lab Komputer 2",
      location: "Laboratorium",
      urgency: "tinggi",
      description: "AC mati total, ruang lab panas sehingga praktik siswa terganggu.",
      reporterType: "Guru",
      reporterName: "Bpk. Dedi Kurniawan",
      status: "baru",
      createdAt: new Date(now - 1000 * 60 * 80).toISOString(),
    },
    {
      id: generateId(),
      facility: "Ring Basket Lapangan",
      location: "Lapangan",
      urgency: "rendah",
      description: "Jaring ring basket sobek, perlu penggantian jaring baru.",
      reporterType: "Siswa",
      reporterName: "Rizky (XII IPA 1)",
      status: "selesai",
      createdAt: new Date(now - 1000 * 60 * 60 * 30).toISOString(),
    },
    {
      id: generateId(),
      facility: "Kursi Perpustakaan",
      location: "Perpustakaan",
      urgency: "rendah",
      description: "Dua kursi kaki goyang dan siap patah, berbahaya jika dipakai.",
      reporterType: "Siswa",
      reporterName: "Anisa (XI IPS 2)",
      status: "baru",
      createdAt: new Date(now - 1000 * 60 * 200).toISOString(),
    },
  ];
  saveReports();
}

/* ============================================================
   5. RENDER SUMMARY
   ============================================================ */
function renderSummary() {
  const total = reports.length;
  const pending = reports.filter((r) => r.status === "baru").length;
  const inProgress = reports.filter((r) => r.status === "proses").length;
  const done = reports.filter((r) => r.status === "selesai").length;

  document.getElementById("stat-total").textContent = total;
  document.getElementById("stat-pending").textContent = pending;
  document.getElementById("stat-progress").textContent = inProgress;
  document.getElementById("stat-done").textContent = done;
}

/* ============================================================
   6. RENDER REPORTS
   ============================================================ */
function getFilteredReports() {
  const fLocation = document.getElementById("filter-location").value;
  const fStatus = document.getElementById("filter-status").value;

  return reports
    .filter((r) => fLocation === "semua" || r.location === fLocation)
    .filter((r) => fStatus === "semua" || r.status === fStatus)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function getRowVisual(r) {
  if (r.status === "selesai") return "ok";
  if (r.urgency === "tinggi") return "critical";
  return "warning";
}

function buildActionsHtml(r) {
  let html = "";
  
  // Hanya teknisi yang bisa memproses dan menyelesaikan laporan
  if (currentUser && currentUser.type === "teknisi") {
    if (r.status === "baru") {
      html += `<button type="button" class="btn btn-action btn-process" onclick="processReport('${r.id}')" title="Proses laporan">${ACTION_ICONS.process}<span>Proses</span></button>`;
    }
    if (r.status === "proses" || r.status === "baru") {
      html += `<button type="button" class="btn btn-action btn-done" onclick="completeReport('${r.id}')" title="Tandai selesai">${ACTION_ICONS.done}<span>Selesai</span></button>`;
    }
  }
  
  if (r.status === "selesai") {
    html += `<span class="badge ${STATUS_META.selesai.badgeClass} badge-dot">Baik</span>`;
  }
  
  return html;
}

function renderReports() {
  const filtered = getFilteredReports();
  const tbody = document.getElementById("ticket-tbody");
  const cardList = document.getElementById("ticket-cards");

  document.getElementById("filter-count").textContent =
    `${filtered.length} dari ${reports.length} laporan`;

  if (filtered.length === 0) {
    const emptyHtml = `<p class="empty-state">Belum ada laporan yang cocok.</p>`;
    tbody.innerHTML = `<tr><td colspan="8" class="empty-state">Belum ada laporan yang cocok.</td></tr>`;
    cardList.innerHTML = emptyHtml;
    return;
  }

  // Desktop table
  tbody.innerHTML = filtered
    .map((r) => {
      const u = URGENCY_META[r.urgency];
      const s = STATUS_META[r.status];
      const visual = getRowVisual(r);
      const rowClass =
        visual === "critical" ? "row-critical" :
        visual === "warning" ? "row-warning" : "";
      
      let teknisiHtml = "-";
      if (r.processors && Array.isArray(r.processors) && r.processors.length > 0) {
        teknisiHtml = r.processors.map(p => esc(p)).join(", ");
      } else if (r.processor) {
        teknisiHtml = esc(r.processor);
      }
      
      return `
      <tr class="${rowClass}">
        <td><span class="ticket-id">${esc(r.id)}</span></td>
        <td class="facility-cell"><strong>${esc(r.facility)}</strong><small>${esc(r.description)}</small></td>
        <td>${esc(r.location)}</td>
        <td class="reporter-cell">
          <span>${esc(r.reporterName)}</span>
          <span class="reporter-role">${esc(r.reporterType)}</span>
        </td>
        <td><span class="badge ${u.badgeClass} badge-dot">${u.label}</span></td>
        <td><span class="badge ${s.badgeClass} badge-dot">${s.label}</span></td>
        <td><small style="color: var(--text-secondary);">${teknisiHtml}</small></td>
        <td><div class="actions-cell">${buildActionsHtml(r)}</div></td>
      </tr>`;
    })
    .join("");

  // Mobile cards
  cardList.innerHTML = filtered
    .map((r) => {
      const u = URGENCY_META[r.urgency];
      const s = STATUS_META[r.status];
      const visual = getRowVisual(r);
      const cardClass =
        visual === "critical" ? "critical" :
        visual === "warning" ? "warning" : "ok";
      
      let teknisiText = "-";
      if (r.processors && Array.isArray(r.processors) && r.processors.length > 0) {
        teknisiText = r.processors.map(p => esc(p)).join(", ");
      } else if (r.processor) {
        teknisiText = esc(r.processor);
      }
      
      return `
      <article class="ticket-card ${cardClass}">
        <div class="ticket-card-top">
          <h4>${esc(r.facility)}</h4>
          <span class="badge ${s.badgeClass}">${s.label}</span>
        </div>
        <div class="ticket-card-meta">
          <span class="badge ${u.badgeClass} badge-dot">${u.label}</span>
          <span>${esc(r.location)}</span>
          <span>${formatDateTime(r.createdAt)}</span>
          <span class="ticket-id">${esc(r.id)}</span>
        </div>
        <p class="ticket-card-desc">${esc(r.description)}</p>
        <p class="ticket-card-desc"><strong>Pelapor:</strong> ${esc(r.reporterName)} (${esc(r.reporterType)})</p>
        <p class="ticket-card-desc"><strong>Teknisi:</strong> ${teknisiText}</p>
        <div class="ticket-card-actions">${buildActionsHtml(r)}</div>
      </article>`;
    })
    .join("");
}

function renderAll() {
  renderSummary();
  renderReports();
}

/* ============================================================
   7. UPDATE STATUS
   ============================================================ */
function processReport(id) {
  if (!currentUser || currentUser.type !== "teknisi") {
    alert("Hanya teknisi yang dapat memproses laporan!");
    return;
  }
  
  const report = reports.find((r) => r.id === id);
  if (!report || report.status === "selesai") return;
  
  if (!report.processors) {
    report.processors = [];
  }
  // Tambahkan teknisi jika belum ada
  if (!report.processors.includes(currentUser.name)) {
    report.processors.push(currentUser.name);
  }
  
  report.status = "proses";
  report.processor = report.processors.join(", ");
  saveReports();
  renderAll();
  showToast(`${currentUser.name} memproses laporan ${report.id}`);
}

function completeReport(id) {
  if (!currentUser || currentUser.type !== "teknisi") {
    alert("Hanya teknisi yang dapat menyelesaikan laporan!");
    return;
  }
  
  const report = reports.find((r) => r.id === id);
  if (!report || report.status === "selesai") return;
  
  if (!report.processors) {
    report.processors = [];
  }
  if (!report.processors.includes(currentUser.name)) {
    report.processors.push(currentUser.name);
  }
  
  report.status = "selesai";
  report.processor = report.processors.join(", ");
  report.completedAt = new Date().toISOString();
  saveReports();
  renderAll();
  showToast(`Laporan ${report.id} selesai ditangani`);
}

function updateReportStatus(id, newStatus) {
  const report = reports.find((r) => r.id === id);
  if (!report || report.status === "selesai") return;
  report.status = newStatus;
  saveReports();
  renderAll();
}

window.processReport = processReport;
window.completeReport = completeReport;
window.updateReportStatus = updateReportStatus;

/* ============================================================
   8. NOTIFICATIONS
   ============================================================ */
let notifTimer = null;

function showNotification(report) {
  const popup = document.getElementById("notif-popup");
  const title = document.getElementById("notif-title");
  const message = document.getElementById("notif-message");

  title.textContent = "Laporan Mendesak!";
  message.textContent =
    `${report.facility} (${report.location}) — ${report.reporterName}: ${report.description}`;

  popup.classList.remove("hidden");
  popup.classList.add("warning-mode");

  const progress = popup.querySelector(".notif-progress");
  progress.style.animation = "none";
  void progress.offsetWidth;
  progress.style.animation = "";

  // Vibrate on mobile if supported
  if (navigator.vibrate) {
    navigator.vibrate([200, 100, 200]);
  }

  clearTimeout(notifTimer);
  notifTimer = setTimeout(hideNotification, 5000);
}

function hideNotification() {
  document.getElementById("notif-popup").classList.add("hidden");
}

/* ============================================================
   9. FORM HANDLING
   ============================================================ */
function initCharCounter() {
  const desc = document.getElementById("description");
  const counter = document.getElementById("desc-counter");
  if (!desc || !counter) return;

  function updateCounter() {
    const len = desc.value.length;
    counter.textContent = `${len}/500`;
    if (len > 450) {
      counter.style.color = "var(--color-danger)";
    } else if (len > 350) {
      counter.style.color = "var(--color-warning)";
    } else {
      counter.style.color = "var(--text-muted)";
    }
  }

  desc.addEventListener("input", updateCounter);
  updateCounter();
}

function handleFormSubmit(e) {
  e.preventDefault();

  const facility = document.getElementById("facility-name").value.trim();
  const location = document.getElementById("facility-location").value;
  const urgency = document.getElementById("urgency").value;
  const reporterType = document.getElementById("reporter-type").value;
  const reporterName = document.getElementById("reporter-name").value.trim();
  const description = document.getElementById("description").value.trim();

  if (!facility || !location || !urgency || !reporterType || !reporterName || !description) {
    // Shake the submit button on mobile
    const btn = document.querySelector(".btn-submit");
    if (btn) {
      btn.style.animation = "shake 0.4s ease";
      setTimeout(() => { btn.style.animation = ""; }, 400);
    }
    showToast("Mohon lengkapi semua data!");
    return;
  }

  const report = {
    id: generateId(),
    facility,
    location,
    urgency,
    description,
    reporterType,
    reporterName,
    status: "baru",
    createdAt: new Date().toISOString(),
    processors: [],
    processor: "-",
  };
  
  // Tambahkan info user jika login
  if (currentUser) {
    report.reportedBy = {
      type: currentUser.type,
      name: currentUser.name,
      nisn: currentUser.nisn || null,
      id: currentUser.id || null
    };
  }

  reports.unshift(report);
  saveReports();
  renderAll();

  // Reset form
  e.target.reset();

  const counter = document.getElementById("desc-counter");
  if (counter) {
    counter.textContent = "0/500";
    counter.style.color = "var(--text-muted)";
  }

  // Show success feedback
  showToast("Laporan berhasil dikirim!");

  // Vibrate feedback
  if (navigator.vibrate) {
    navigator.vibrate(100);
  }

  // Navigate to monitor section on mobile
  if (window.innerWidth < 768) {
    switchSection("monitor");
  }

  // Notification for high urgency
  if (urgency === "tinggi") {
    setTimeout(() => showNotification(report), 500);
  }
}

/* ============================================================
   10. TOAST NOTIFICATION
   ============================================================ */
function showToast(message) {
  // Create toast element
  const toast = document.createElement("div");
  toast.className = "toast-notification";
  toast.textContent = message;
  toast.style.cssText = `
    position: fixed;
    top: 88px;
    left: 50%;
    transform: translateX(-50%);
    background: var(--night);
    color: var(--on-dark);
    padding: 12px 22px;
    border-radius: var(--radius-pill);
    font-size: 13px;
    font-weight: 420;
    letter-spacing: 0.07px;
    z-index: 300;
    box-shadow: var(--shadow-float);
    animation: toastIn 0.3s var(--ease-out);
  `;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = "toastOut 0.3s var(--ease-out) forwards";
    setTimeout(() => toast.remove(), 300);
  }, 2500);
}

/* ============================================================
   11. SIMULATION
   ============================================================ */
const SIMULATIONS = [
  { facility: "Lampu Ruang Kelas 7A", location: "Ruang Kelas", urgency: "tinggi",
    reporterType: "Guru", reporterName: "Ibu Sari Wulandari",
    description: "Setengah lampu mati, ruangan gelap saat KBM pagi." },
  { facility: "Dispenser Kantin", location: "Kantin", urgency: "sedang",
    reporterType: "Staf", reporterName: "Pak Bambang",
    description: "Dispenser tidak mengeluarkan air dingin." },
  { facility: "Meja Lab Biologi 4", location: "Laboratorium", urgency: "sedang",
    reporterType: "Siswa", reporterName: "Dimas (XI IPA 3)",
    description: "Permukaan meja retak dan goyang saat praktikum." },
  { facility: "Toilet Siswa Putri", location: "Toilet", urgency: "tinggi",
    reporterType: "Siswa", reporterName: "Nadia (X IPA 2)",
    description: "Saluran tersumbat, air meluap ke lantai." },
  { facility: "Rak Buku Perpustakaan", location: "Perpustakaan", urgency: "rendah",
    reporterType: "Guru", reporterName: "Ibu Lestari",
    description: "Rak miring, sekrup pengikat perlu dikencangkan." },
];

function simulateIncomingReport() {
  const sim = SIMULATIONS[Math.floor(Math.random() * SIMULATIONS.length)];
  const report = {
    id: generateId(),
    ...sim,
    status: "baru",
    createdAt: new Date().toISOString(),
  };
  reports.unshift(report);
  saveReports();
  renderAll();

  if (navigator.vibrate) navigator.vibrate(50);

  if (report.urgency === "tinggi") {
    showNotification(report);
  }
}

/* ============================================================
   12. CLOCK
   ============================================================ */
function startClock() {
  const clockEl = document.getElementById("live-clock");
  function tick() {
    clockEl.textContent = new Date().toLocaleTimeString("id-ID", {
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  tick();
  setInterval(tick, 1000);
}

/* ============================================================
   13. MOBILE NAVIGATION
   ============================================================ */
function initBottomNav() {
  const navItems = document.querySelectorAll(".nav-item");
  const fabButton = document.getElementById("fab-button");

  navItems.forEach((item) => {
    item.addEventListener("click", function () {
      const target = this.dataset.target;
      switchSection(target);
      if (navigator.vibrate) navigator.vibrate(10);
    });
  });

  // FAB button scrolls to form
  if (fabButton) {
    fabButton.addEventListener("click", function () {
      switchSection("form");
      if (navigator.vibrate) navigator.vibrate(10);
    });
  }
}

function switchSection(section, options = {}) {
  // focusFirst / scrollTop bisa dimatikan oleh pemanggil (mis. saat resize
  // karena keyboard terbuka) supaya fokus user tidak dirampas.
  const focusFirst = options.focusFirst !== false;
  const scrollTop = options.scrollTop !== false;

  currentSection = section;

  // Update nav items
  document.querySelectorAll(".nav-item").forEach((item) => {
    item.classList.toggle("active", item.dataset.target === section);
  });

  // Show/hide sections
  const formSection = document.getElementById("section-form");
  const monitorSection = document.getElementById("section-monitor");
  const summarySection = document.querySelector(".summary-grid");
  const legendSection = document.querySelector(".legend-bar");

  if (window.innerWidth >= 768) {
    // On tablet/desktop, show all sections
    if (formSection) formSection.classList.remove("section-hidden");
    if (monitorSection) monitorSection.classList.remove("section-hidden");
    if (summarySection) summarySection.classList.remove("section-hidden");
    if (legendSection) legendSection.classList.remove("section-hidden");
    return;
  }

  // Mobile: show only active section
  switch (section) {
    case "dashboard":
      if (summarySection) summarySection.classList.remove("section-hidden");
      if (legendSection) legendSection.classList.remove("section-hidden");
      if (formSection) formSection.classList.add("section-hidden");
      if (monitorSection) monitorSection.classList.add("section-hidden");
      break;
    case "form":
      if (summarySection) summarySection.classList.add("section-hidden");
      if (legendSection) legendSection.classList.add("section-hidden");
      if (formSection) formSection.classList.remove("section-hidden");
      if (monitorSection) monitorSection.classList.add("section-hidden");
      // Focus first input — hanya jika user sedang tidak mengetik
      if (focusFirst) {
        setTimeout(() => {
          const active = document.activeElement;
          const isEditing =
            active &&
            (active.tagName === "INPUT" ||
              active.tagName === "TEXTAREA" ||
              active.tagName === "SELECT" ||
              active.isContentEditable);
          if (isEditing) return; // jangan pindahkan fokus dari kolom yang sedang diketik

          const firstInput = document.getElementById("facility-name");
          if (firstInput) firstInput.focus();
        }, 300);
      }
      break;
    case "monitor":
      if (summarySection) summarySection.classList.add("section-hidden");
      if (legendSection) legendSection.classList.add("section-hidden");
      if (formSection) formSection.classList.add("section-hidden");
      if (monitorSection) monitorSection.classList.remove("section-hidden");
      break;
  }

  // Scroll to top
  if (scrollTop) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

/* ============================================================
   14. PULL TO REFRESH
   ============================================================ */
function initPullToRefresh() {
  const pullElement = document.getElementById("pull-refresh");
  if (!pullElement) return;

  let startY = 0;
  let pulling = false;

  document.addEventListener("touchstart", function (e) {
    if (window.scrollY === 0) {
      startY = e.touches[0].clientY;
      pulling = true;
    }
  }, { passive: true });

  document.addEventListener("touchmove", function (e) {
    if (!pulling) return;
    const currentY = e.touches[0].clientY;
    const diff = currentY - startY;

    if (diff > 60 && window.scrollY === 0) {
      pullElement.classList.add("active");
    }
  }, { passive: true });

  document.addEventListener("touchend", function () {
    if (pullElement.classList.contains("active")) {
      // Simulate refresh
      setTimeout(() => {
        renderAll();
        pullElement.classList.remove("active");
        showToast("Data diperbarui!");
        if (navigator.vibrate) navigator.vibrate(50);
      }, 800);
    }
    pulling = false;
  }, { passive: true });
}

/* ============================================================
   15. SERVICE WORKER (PWA)
   ============================================================ */
function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {
      // Service worker registration failed - that's ok
    });
  }
}

/* ============================================================
   16. AUTHENTICATION
   ============================================================ */
function initLogin() {
  // Tab switching
  const tabs = document.querySelectorAll(".login-tab");
  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      tabs.forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      
      document.querySelectorAll(".login-form-section").forEach(section => {
        section.classList.remove("active");
      });
      
      const target = tab.dataset.loginTab;
      document.getElementById(`login-${target}`).classList.add("active");
    });
  });
  
  // Login Siswa
  const loginSiswaForm = document.getElementById("login-siswa-form");
  if (loginSiswaForm) {
    loginSiswaForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const nisn = document.getElementById("login-nisn").value.trim();
      const nama = document.getElementById("login-nama-siswa").value.trim();
      
      if (!nisn || !nama) {
        alert("Mohon isi NIS/NISN dan Nama Lengkap!");
        return;
      }
      
      // Validasi NIS/NISN (minimal 5 karakter)
      if (nisn.length < 5) {
        alert("NIS/NISN tidak valid!");
        return;
      }
      
      currentUser = {
        type: "siswa",
        name: nama,
        nisn: nisn,
        loginAt: new Date().toISOString()
      };
      
      saveAuth();
      showApp();
      showToast(`Selamat datang, ${nama}!`);
    });
  }
  
  // Login Teknisi
  const loginTeknisiForm = document.getElementById("login-teknisi-form");
  if (loginTeknisiForm) {
    loginTeknisiForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("login-teknisi-id").value.trim();
      const nama = document.getElementById("login-teknisi-nama").value.trim();
      
      if (!id || !nama) {
        alert("Mohon isi ID Teknisi dan Nama!");
        return;
      }
      
      currentUser = {
        type: "teknisi",
        name: nama,
        id: id,
        loginAt: new Date().toISOString()
      };
      
      saveAuth();
      showApp();
      showToast(`Selamat datang, Teknisi ${nama}!`);
    });
  }
  
  // Lapor tanpa login
  const btnLaporUmum = document.getElementById("btn-lapor-tanpa-login");
  if (btnLaporUmum) {
    btnLaporUmum.addEventListener("click", () => {
      currentUser = {
        type: "umum",
        name: "Pengguna Umum"
      };
      saveAuth();
      showApp();
      showToast("Mode pelaporan umum aktif");
    });
  }
  
  // Logout
  const logoutBtn = document.getElementById("logout-btn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      if (confirm("Yakin ingin keluar?")) {
        currentUser = null;
        saveAuth();
        location.reload();
      }
    });
  }
}

function showApp() {
  document.getElementById("login-screen").style.display = "none";
  document.getElementById("app-header").style.display = "block";
  document.getElementById("main-container").style.display = "block";
  document.getElementById("bottom-nav").style.display = "flex";
  
  // Update user info
  const userRoleEl = document.getElementById("user-role");
  const userNameEl = document.getElementById("user-name");
  
  if (currentUser) {
    if (userRoleEl) {
      if (currentUser.type === "siswa") userRoleEl.textContent = "SISWA";
      else if (currentUser.type === "teknisi") userRoleEl.textContent = "TEKNISI";
      else userRoleEl.textContent = "UMUM";
    }
    if (userNameEl) {
      userNameEl.textContent = currentUser.name;
    }
  }
  
  // Prefill form if user is siswa
  if (currentUser && currentUser.type === "siswa") {
    const reporterType = document.getElementById("reporter-type");
    const reporterName = document.getElementById("reporter-name");
    if (reporterType) reporterType.value = "Siswa";
    if (reporterName) {
      reporterName.value = currentUser.name;
      reporterName.readOnly = true;
    }
  }
  
  // Hide laporan form for teknisi, hanya bisa monitoring
  if (currentUser && currentUser.type === "teknisi") {
    const formSection = document.getElementById("section-form");
    if (formSection) formSection.style.display = "none";
    const navItems = document.querySelectorAll(".nav-item");
    navItems.forEach(item => {
      if (item.dataset.target === "form") {
        item.style.display = "none";
      }
    });
    if (document.getElementById("fab-button")) {
      document.getElementById("fab-button").style.display = "none";
    }
  }
}

/* ============================================================
   17. INITIALIZATION
   ============================================================ */
document.addEventListener("DOMContentLoaded", () => {
  loadAuth();
  loadReports();
  seedData();
  initLogin();
  startClock();
  
  if (currentUser) {
    showApp();
  } else {
    document.getElementById("login-screen").style.display = "flex";
  }
  
  renderAll();
  initCharCounter();
  initBottomNav();
  initPullToRefresh();
  registerServiceWorker();

  // Set initial section for mobile
  if (window.innerWidth < 768) {
    switchSection("dashboard");
  }

  // Event listeners
  const reportForm = document.getElementById("report-form");
  if (reportForm) reportForm.addEventListener("submit", handleFormSubmit);
  const filterLoc = document.getElementById("filter-location");
  if (filterLoc) filterLoc.addEventListener("change", renderReports);
  const filterStat = document.getElementById("filter-status");
  if (filterStat) filterStat.addEventListener("change", renderReports);
  const simBtn = document.getElementById("simulate-btn");
  if (simBtn) simBtn.addEventListener("click", simulateIncomingReport);
  const notifClose = document.getElementById("notif-close");
  if (notifClose) {
    notifClose.addEventListener("click", () => {
      clearTimeout(notifTimer);
      hideNotification();
    });
  }

  // Handle resize for section visibility
  let resizeTimer;
  let lastWidth = window.innerWidth;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const widthChanged = window.innerWidth !== lastWidth;
      lastWidth = window.innerWidth;
      switchSection(currentSection, {
        focusFirst: false,
        scrollTop: widthChanged,
      });
    }, 150);
  });
});

/* ============================================================
   CSS ANIMATIONS (injected)
   ============================================================ */
const styleSheet = document.createElement("style");
styleSheet.textContent = `
  @keyframes shake {
    0%, 100% { transform: translateX(0); }
    20% { transform: translateX(-6px); }
    40% { transform: translateX(6px); }
    60% { transform: translateX(-4px); }
    80% { transform: translateX(4px); }
  }
  @keyframes toastIn {
    from { opacity: 0; transform: translateX(-50%) translateY(-10px); }
    to { opacity: 1; transform: translateX(-50%) translateY(0); }
  }
  @keyframes toastOut {
    from { opacity: 1; transform: translateX(-50%) translateY(0); }
    to { opacity: 0; transform: translateX(-50%) translateY(-10px); }
  }
`;
document.head.appendChild(styleSheet);
