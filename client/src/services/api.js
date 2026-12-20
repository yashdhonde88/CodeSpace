import axios from 'axios';
export const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/+$/, '');
let bridge = null;
let refreshPromise = null;
export function registerAuthBridge(nextBridge) {
    bridge = nextBridge;
}
export const api = axios.create({
    baseURL: API_BASE_URL,
    withCredentials: true,
    headers: {
        'Content-Type': 'application/json',
    },
});
api.interceptors.request.use((config) => {
    const token = bridge?.getAccessToken();
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});
api.interceptors.response.use((response) => response, async (error) => {
    const originalRequest = error.config;
    if (!originalRequest || error.response?.status !== 401 || originalRequest._retry) {
        return Promise.reject(error);
    }
    const url = originalRequest.url || '';
    if (url.includes('/auth/login') ||
        url.includes('/auth/register') ||
        url.includes('/auth/refresh')) {
        return Promise.reject(error);
    }
    originalRequest._retry = true;
    try {
        if (!refreshPromise) {
            refreshPromise = api
                .post('/auth/refresh')
                .then((res) => {
                const { accessToken, user } = res.data.data;
                bridge?.setSession(accessToken, user);
                return accessToken;
            })
                .catch(() => {
                bridge?.clearSession();
                return null;
            })
                .finally(() => {
                refreshPromise = null;
            });
        }
        const nextToken = await refreshPromise;
        if (!nextToken) {
            return Promise.reject(error);
        }
        originalRequest.headers.Authorization = `Bearer ${nextToken}`;
        return api(originalRequest);
    }
    catch {
        bridge?.clearSession();
        return Promise.reject(error);
    }
});
export function getApiErrorMessage(err, fallback = 'Something went wrong') {
    if (axios.isAxiosError(err)) {
        const data = err.response?.data;
        if (data?.error?.details) {
            const firstField = Object.values(data.error.details)[0];
            if (Array.isArray(firstField) && firstField[0]) {
                return firstField[0];
            }
        }
        if (data?.error?.message)
            return data.error.message;
        if (data?.message)
            return data.message;
        if (!err.response && (err.code === 'ERR_NETWORK' || err.message === 'Network Error')) {
            return `Cannot reach API server (${API_BASE_URL}). Verify the backend is awake and CLIENT_URL allows this origin.`;
        }
    }
    if (err instanceof Error)
        return err.message;
    return fallback;
}
