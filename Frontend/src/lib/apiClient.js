import axios from "axios";

const baseURL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";
export const publicApi = axios.create({ baseURL, timeout: 15000 });
const api = axios.create({ baseURL, timeout: 15000 });
export default api;

export function errorText(error) {
  const data = error.response?.data;
  if (data && typeof data === "object") {
    return Object.values(data).flat().join("، ");
  }
  return "درخواست انجام نشد. اتصال را بررسی و دوباره تلاش کنید.";
}

export function currentUser() {
  try {
    return JSON.parse(localStorage.getItem("user"));
  } catch {
    return null;
  }
}

function clearSession() {
  for (const key of ["access_token", "refresh_token", "user", "role"]) localStorage.removeItem(key);
}

export async function login(form, admin = false) {
  const { data } = await publicApi.post(admin ? "/auth/admin/login/" : "/login/", form);
  const user = data.user || (await publicApi.get("/users/me/", {
    headers: { Authorization: `Bearer ${data.access}` },
  })).data;
  localStorage.setItem("user", JSON.stringify({ ...user, role: user.role || (user.is_staff ? "admin" : "user") }));
  localStorage.setItem("refresh_token", data.refresh);
  localStorage.setItem("access_token", data.access);
}

export function logout() {
  const refresh = localStorage.getItem("refresh_token");
  clearSession();
  if (refresh) publicApi.post("/logout/", { refresh }).catch(() => {
    console.warn("ابطال نشست روی سرور انجام نشد.");
  });
}

api.interceptors.request.use(config => {
  const token = localStorage.getItem("access_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let renewal;
async function renew(refresh) {
  const { data } = await publicApi.post("/token/refresh/", { refresh });
  if (localStorage.getItem("refresh_token") !== refresh) throw new Error("Session changed");
  localStorage.setItem("access_token", data.access);
  localStorage.setItem("refresh_token", data.refresh || refresh);
}

api.interceptors.response.use(undefined, async error => {
  const { response, config } = error;
  if (response?.status !== 401 || config.retried) throw error;
  const refresh = localStorage.getItem("refresh_token");
  if (!refresh) throw error;
  try {
    if (config.headers.Authorization === `Bearer ${localStorage.getItem("access_token")}`) {
      renewal ??= renew(refresh).finally(() => { renewal = undefined; });
      await renewal;
    }
  } catch (failure) {
    if ([400, 401].includes(failure.response?.status) && localStorage.getItem("refresh_token") === refresh) {
      clearSession();
      window.location.assign("/login?from=" + encodeURIComponent(location.pathname + location.search));
    }
    throw failure;
  }
  return api({ ...config, retried: true });
});

export async function allPages(client, endpoint, signal) {
  const rows = [];
  let page = 1;
  while (true) {
    const { data } = await client.get(endpoint, { params: { page }, signal });
    if (Array.isArray(data)) return data;
    rows.push(...data.results);
    if (!data.next) return rows;
    page += 1;
  }
}
