import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

interface TokenBridge {
  getAccessToken: () => string | null;
  setSession: (accessToken: string, user: unknown) => void;
  clearSession: () => void;
}

let bridge: TokenBridge | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function registerAuthBridge(nextBridge: TokenBridge): void {
  bridge = nextBridge;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = bridge?.getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;

    if (!originalRequest || error.response?.status !== 401 || originalRequest._retry) {
      return Promise.reject(error);
    }

    const url = originalRequest.url || '';
    if (
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/refresh')
    ) {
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
            return accessToken as string;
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
    } catch {
      bridge?.clearSession();
      return Promise.reject(error);
    }
  }
);

export function getApiErrorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as
      | { error?: { message?: string; details?: Record<string, string[]> }; message?: string }
      | undefined;
    if (data?.error?.details) {
      const firstField = Object.values(data.error.details)[0];
      if (Array.isArray(firstField) && firstField[0]) {
        return firstField[0];
      }
    }
    if (data?.error?.message) return data.error.message;
    if (data?.message) return data.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}
