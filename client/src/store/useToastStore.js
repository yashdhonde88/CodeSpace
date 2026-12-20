import { create } from 'zustand';
export const useToastStore = create((set) => ({
    toasts: [],
    push: (toast) => {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        set((state) => ({ toasts: [...state.toasts.slice(-4), { ...toast, id }] }));
        setTimeout(() => {
            set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
        }, 4500);
    },
    dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));
export const toast = {
    success: (title, description) => useToastStore.getState().push({ title, description, variant: 'success' }),
    error: (title, description) => useToastStore.getState().push({ title, description, variant: 'error' }),
    info: (title, description) => useToastStore.getState().push({ title, description, variant: 'info' }),
    warning: (title, description) => useToastStore.getState().push({ title, description, variant: 'warning' }),
};
