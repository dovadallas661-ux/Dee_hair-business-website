import axios from "axios";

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
    if (token) config.headers.Authorization = `Bearer ${token}`;
    if (typeof FormData !== "undefined" && config.data instanceof FormData) {
        config.headers.delete?.("Content-Type");
        delete config.headers["Content-Type"];
        delete config.headers["content-type"];
    }
    return config;
});

export default api;
