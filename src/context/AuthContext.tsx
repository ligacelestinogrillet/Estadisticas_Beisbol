'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export type UserRole = 'admin' | 'anotador' | null;

interface AuthContextValue {
  user: User | null;
  rol: UserRole;
  nombreCompleto: string;
  loading: boolean;
  isAdmin: boolean;
  isScorekeeper: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  rol: null,
  nombreCompleto: '',
  loading: true,
  isAdmin: false,
  isScorekeeper: false,
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [rol, setRol] = useState<UserRole>(null);
  const [nombreCompleto, setNombreCompleto] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const loadPerfil = async (u: User | null) => {
    if (!u || !isSupabaseConfigured) {
      setRol(null);
      setNombreCompleto('');
      return;
    }
    const { data } = await supabase
      .from('perfiles')
      .select('rol, nombre_completo')
      .eq('id', u.id)
      .maybeSingle();

    if (data?.rol === 'admin' || data?.rol === 'anotador') {
      setRol(data.rol);
      setNombreCompleto(data.nombre_completo || u.email || '');
    } else {
      // Si el usuario existe en auth.users pero aún no tiene fila en perfiles, entra como anotador
      setRol('anotador');
      setNombreCompleto(u.email || '');
    }
  };

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(async ({ data }) => {
      const u = data.session?.user ?? null;
      setUser(u);
      await loadPerfil(u);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const u = session?.user ?? null;
      setUser(u);
      await loadPerfil(u);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setRol(null);
    setNombreCompleto('');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        rol,
        nombreCompleto,
        loading,
        isAdmin: rol === 'admin',
        isScorekeeper: Boolean(user),
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
