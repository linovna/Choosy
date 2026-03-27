const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api/v1";

const TOKEN_KEY = "mr_access_token";

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
}

function formatDetail(detail) {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail.map((e) => (typeof e.msg === "string" ? e.msg : JSON.stringify(e))).join("; ");
  }
  if (detail && typeof detail === "object") return JSON.stringify(detail);
  return "Request failed";
}

/**
 * @param {string} path
 * @param {{ method?: string, body?: object, token?: string | null, skipAuth?: boolean }} [options]
 */
export async function apiRequest(path, options = {}) {
  const { method = "GET", body, token, skipAuth = false } = options;
  const headers = { "Content-Type": "application/json" };
  const t = skipAuth ? null : token ?? getStoredToken();
  if (t) headers.Authorization = `Bearer ${t}`;

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { detail: text };
    }
  }

  if (!response.ok) {
    const msg = data?.detail != null ? formatDetail(data.detail) : `HTTP ${response.status}`;
    const err = new Error(msg);
    err.status = response.status;
    err.body = data;
    throw err;
  }

  return data;
}

export const api = {
  register: (payload) => apiRequest("/auth/register", { method: "POST", body: payload, skipAuth: true }),
  login: (payload) => apiRequest("/auth/login", { method: "POST", body: payload, skipAuth: true }),
  logout: () => apiRequest("/auth/logout", { method: "POST" }),
  me: () => apiRequest("/auth/me"),
  getUserSettings: () => apiRequest("/users/me"),
  patchUserSettings: (payload) => apiRequest("/users/me", { method: "PATCH", body: payload }),
  listPlaylists: () => apiRequest("/playlists"),
  getPlaylist: (playlistId) => apiRequest(`/playlists/${playlistId}`),
  patchPlaylist: (playlistId, payload) =>
    apiRequest(`/playlists/${playlistId}`, { method: "PATCH", body: payload }),
  deletePlaylist: (playlistId) => apiRequest(`/playlists/${playlistId}`, { method: "DELETE" }),
  importPlaylist: (payload) => apiRequest("/playlists/import", { method: "POST", body: payload }),
  getPlaylistTracks: (playlistId) => apiRequest(`/playlists/${playlistId}/tracks`),
  nextMatchup: (playlistId) => apiRequest(`/matchups/next?playlist_id=${playlistId}`),
  submitMatchupResult: (payload) => apiRequest("/matchups/result", { method: "POST", body: payload })
};
