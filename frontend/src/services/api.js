import axios from "axios";

const ACTIVITY_KEY = "dee-hair-admin-activity";
const INACTIVITY_LIMIT_MS = 30 * 60 * 1000;
let lastActivityAt = 0;

if (typeof window !== "undefined") {
    const recordActivity = () => {
        if (!window.location.pathname.startsWith("/admin") ||
            !localStorage.getItem("dee-hair-admin-token")) return;
        lastActivityAt = Date.now();
        try { localStorage.setItem(ACTIVITY_KEY, String(lastActivityAt)); } catch { /* Storage can be unavailable. */ }
    };
    ["pointerdown", "keydown", "touchstart", "wheel"].forEach((eventName) => {
        window.addEventListener(eventName, recordActivity, { passive: true });
    });
}

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || "https://deehair-business-website-production.up.railway.app",
    timeout: 12000,
    headers: {
        "Content-Type": "application/json",
    },
});

// Customer contact requests never include the administrator's stored JWT.
export const publicApi = axios.create({
    baseURL: import.meta.env.VITE_API_URL || "https://deehair-business-website-production.up.railway.app",
    timeout: 12000,
    headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
    const token = typeof localStorage !== "undefined"
        ? localStorage.getItem("dee-hair-admin-token")
        : null;
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
        let activityAt = lastActivityAt;
        try { activityAt = Math.max(activityAt, Number(localStorage.getItem(ACTIVITY_KEY)) || 0); } catch { /* Storage can be unavailable. */ }
        config.headers["X-Admin-Activity"] = Date.now() - activityAt < INACTIVITY_LIMIT_MS ? "true" : "false";
    }
    if (typeof FormData !== "undefined" && config.data instanceof FormData) {
        config.headers.delete?.("Content-Type");
        delete config.headers["Content-Type"];
        delete config.headers["content-type"];
    }
    return config;
});

api.interceptors.response.use((response) => response, (error) => {
    if (error.response?.status === 401 &&
        error.response?.data?.code === "SESSION_EXPIRED" &&
        typeof window !== "undefined") {
        localStorage.removeItem("dee-hair-admin-token");
        window.location.assign("/admin/login?session=expired");
    }
    return Promise.reject(error);
});

export default api;
