import axios from "axios";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL,
    headers: {
        "Content-Type": "application/json",
    },
});

api.interceptors.request.use((config) => {
    if (typeof FormData !== "undefined" && config.data instanceof FormData) {
        config.headers.delete?.("Content-Type");
        delete config.headers["Content-Type"];
        delete config.headers["content-type"];
    }
    return config;
});

export default api;
