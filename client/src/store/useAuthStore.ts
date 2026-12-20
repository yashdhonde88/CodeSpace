import { create } from 'zustand';
import { api, registerAuthBridge } from '@/services/api';
import type { User, UserPreferences } from '@/types';

interface AuthState {
  user: User | null;
  accessToken: string | null;
  initialized: boolean;
  isLoading: boolean;
  bootstrap: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  updateProfile: (payload: {
    name?: string;
    avatar?: string;
    preferences?: Partial<UserPreferences>;
  }) => Promise<User>;
  setSession: (accessToken: string, user: User) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: null,
  initialized: false,
  isLoading: false,

  setSession: (accessToken, user) => set({ accessToken, user }),
  clearSession: () => set({ accessToken: null, user: null }),

  bootstrap: async () => {
    if (get().initialized) return;
    set({ isLoading: true });
    try {
      const res = await api.post('/auth/refresh');
      const { accessToken, user } = res.data.data as { accessToken: string; user: User };
      set({ accessToken, user, initialized: true, isLoading: false });
    } catch {
      set({ accessToken: null, user: null, initialized: true, isLoading: false });
    }
  },

  login: async (email, password) => {
    set({ isLoading: true });
    try {
      const res = await api.post('/auth/login', { email, password });
      const { accessToken, user } = res.data.data as { accessToken: string; user: User };
      set({ accessToken, user, initialized: true, isLoading: false });
      return user;
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  register: async (name, email, password) => {
    set({ isLoading: true });
    try {
      const res = await api.post('/auth/register', { name, email, password });
      const { accessToken, user } = res.data.data as { accessToken: string; user: User };
      set({ accessToken, user, initialized: true, isLoading: false });
      return user;
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      set({ accessToken: null, user: null });
    }
  },

  updateProfile: async (payload) => {
    const res = await api.patch('/auth/me', payload);
    const { user } = res.data.data as { user: User };
    set({ user });
    return user;
  },
}));

registerAuthBridge({
  getAccessToken: () => useAuthStore.getState().accessToken,
  setSession: (accessToken, user) =>
    useAuthStore.getState().setSession(accessToken, user as User),
  clearSession: () => useAuthStore.getState().clearSession(),
});
