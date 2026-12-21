import { create } from "zustand";

export const useAuthStore = create((set) => ({
  user: null,
  isLoaded: false,
  theme: "system",
  setUser: (user) =>
    set({
      user,
      isLoaded: true,
      theme: user?.settings?.theme || "system",
    }),
  setLoaded: (isLoaded) => set({ isLoaded }),
  setTheme: (theme) => set({ theme }),
  clearUser: () => set({ user: null, isLoaded: true }),
}));
