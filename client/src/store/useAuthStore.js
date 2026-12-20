import { create } from 'zustand';
import { api, registerAuthBridge } from '@/services/api';
export const useAuthStore = create((set, get) => ({
    user: null,
    accessToken: null,
    initialized: false,
    isLoading: false,
    setSession: (accessToken, user) => set({ accessToken, user }),
    clearSession: () => set({ accessToken: null, user: null }),
    bootstrap: async () => {
        if (get().initialized)
            return;
        set({ isLoading: true });
        try {
            const res = await api.post('/auth/refresh');
            const { accessToken, user } = res.data.data;
            set({ accessToken, user, initialized: true, isLoading: false });
        }
        catch {
            set({ accessToken: null, user: null, initialized: true, isLoading: false });
        }
    },
    login: async (email, password) => {
        set({ isLoading: true });
        try {
            const res = await api.post('/auth/login', { email, password });
            const { accessToken, user } = res.data.data;
            set({ accessToken, user, initialized: true, isLoading: false });
            return user;
        }
        catch (err) {
            set({ isLoading: false });
            throw err;
        }
    },
    register: async (name, email, password) => {
        set({ isLoading: true });
        try {
            const res = await api.post('/auth/register', { name, email, password });
            const { accessToken, user } = res.data.data;
            set({ accessToken, user, initialized: true, isLoading: false });
            return user;
        }
        catch (err) {
            set({ isLoading: false });
            throw err;
        }
    },
    logout: async () => {
        try {
            await api.post('/auth/logout');
        }
        finally {
            set({ accessToken: null, user: null });
        }
    },
    updateProfile: async (payload) => {
        const res = await api.patch('/auth/me', payload);
        const { user } = res.data.data;
        set({ user });
        return user;
    },
}));
registerAuthBridge({
    getAccessToken: () => useAuthStore.getState().accessToken,
    setSession: (accessToken, user) => useAuthStore.getState().setSession(accessToken, user),
    clearSession: () => useAuthStore.getState().clearSession(),
});
