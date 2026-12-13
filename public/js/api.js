export class ApiError extends Error {
  constructor(message, { status = 0, code = "NETWORK_ERROR", details = [] } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request(path, { method = "GET", body, formData } = {}) {
  let response;

  try {
    response = await fetch(path, {
      method,
      credentials: "same-origin",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: formData ?? (body ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new ApiError(
      "Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.",
      { code: "NETWORK_ERROR" },
    );
  }

  if (response.status === 204) return null;

  const text = await response.text();
  let payload = null;

  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    throw new ApiError(
      payload?.error?.message ?? `Permintaan gagal (${response.status}).`,
      {
        status: response.status,
        code: payload?.error?.code ?? "REQUEST_FAILED",
        details: payload?.error?.details ?? [],
      },
    );
  }

  return payload?.data ?? null;
}

export const api = {
  login(credentials) {
    return request("/api/auth/login", { method: "POST", body: credentials });
  },
  logout() {
    return request("/api/auth/logout", { method: "POST" });
  },
  me() {
    return request("/api/auth/me");
  },
  dashboard() {
    return request("/api/dashboard");
  },
  facilities(filters = {}) {
    const params = new URLSearchParams();

    for (const [key, value] of Object.entries(filters)) {
      if (value) params.set(key, value);
    }

    const query = params.toString();
    return request(`/api/facilities${query ? `?${query}` : ""}`);
  },
  facility(id) {
    return request(`/api/facilities/${encodeURIComponent(id)}`);
  },
  createReport(formData) {
    return request("/api/reports", { method: "POST", formData });
  },
  reports(filters = {}) {
    const params = new URLSearchParams();

    for (const [key, value] of Object.entries(filters)) {
      if (value) params.set(key, value);
    }

    const query = params.toString();
    return request(`/api/reports${query ? `?${query}` : ""}`);
  },
  report(id) {
    return request(`/api/reports/${encodeURIComponent(id)}`);
  },
  notifications() {
    return request("/api/notifications");
  },
  markNotificationRead(id) {
    return request(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: "POST",
    });
  },
  markAllNotificationsRead() {
    return request("/api/notifications/read-all", { method: "POST" });
  },
  changePassword(payload) {
    return request("/api/auth/password", { method: "POST", body: payload });
  },
};
