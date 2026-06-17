import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase } from '@/lib/supabase';
import type { User, Session } from '@supabase/supabase-js';

interface AuthState {
  user: User | null;
  session: Session | null;
  role: 'family' | 'aidant' | 'coordinator' | 'admin' | null;
  isLoading: boolean;
  setUser: (user: User | null, session: Session | null) => void;
  setRole: (role: AuthState['role']) => void;
  logout: () => Promise<void>;
  initialize: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      session: null,
      role: null,
      isLoading: true,

      setUser: (user, session) => {
        set({ user, session, isLoading: false });
      },

      setRole: (role) => {
        set({ role });
      },

      logout: async () => {
        await supabase.auth.signOut();
        set({ user: null, session: null, role: null });
        window.location.href = '/login';
      },

      initialize: async () => {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          
          if (session) {
            const { data: profile } = await supabase
              .from('profiles')
              .select('role')
              .eq('id', session.user.id)
              .single();

            set({
              user: session.user,
              session,
              role: profile?.role || null,
              isLoading: false,
            });
          } else {
            set({ isLoading: false });
          }
        } catch (error) {
          console.error('Auth initialization error:', error);
          set({ isLoading: false });
        }
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        role: state.role,
      }),
    }
  )
);

// Initialisation au chargement
supabase.auth.onAuthStateChange(async (event, session) => {
  if (session) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', session.user.id)
      .single();

    useAuthStore.getState().setUser(session.user, session);
    useAuthStore.getState().setRole(profile?.role || null);
  } else {
    useAuthStore.getState().setUser(null, null);
    useAuthStore.getState().setRole(null);
  }
});