const defaultApiUrl = import.meta.env.DEV
    ? "http://localhost:3000/api"
    : "/api";

export const API_URL = (import.meta.env.VITE_API_URL || defaultApiUrl)
    .replace(/\/+$/, "");

export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL
    || new URL(API_URL, window.location.origin).origin;
