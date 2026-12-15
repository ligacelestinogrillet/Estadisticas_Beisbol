'use client';

import { useCallback, useEffect, useState } from 'react';
import { Lock, Trash2, UserPlus } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';

interface PerfilRow {
  id: string;
  email: string;
  nombre_completo: string;
  rol: 'admin' | 'anotador';
  created_at: string;
}

export default function UsuariosPage() {
  const { isAdmin, user, loading: authLoading } = useAuth();
  const [perfiles, setPerfiles] = useState<PerfilRow[]>([]);
  const [loading, setLoading] = useState(false);

  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rol, setRol] = useState<'anotador' | 'admin'>('anotador');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  const loadPerfiles = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    const { data } = await supabase
      .from('perfiles')
      .select('*')
      .order('created_at', { ascending: false });
    setPerfiles((data as PerfilRow[]) || []);
    setLoading(false);
  }, [isAdmin]);

  useEffect(() => {
    loadPerfiles();
  }, [loadPerfiles]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;

    const res = await fetch('/api/usuarios', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ nombre, email, password, rol }),
    });
    const json = await res.json();
    setSaving(false);

    if (!res.ok) {
      setMsg({ text: json.error || 'No se pudo crear el usuario', isError: true });
      return;
    }

    setNombre('');
    setEmail('');
    setPassword('');
    setRol('anotador');
    setMsg({ text: 'Usuario creado correctamente.' });
    await loadPerfiles();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('¿Eliminar estas credenciales?')) return;
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;

    const res = await fetch(`/api/usuarios?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (!res.ok) {
      setMsg({ text: json.error || 'No se pudo eliminar', isError: true });
      return;
    }
    setMsg({ text: 'Usuario eliminado.' });
    await loadPerfiles();
  };

  if (authLoading) {
    return <div className="p-8 text-center text-sm text-slate-500">Verificando permisos...</div>;
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-900">
        <Lock className="mx-auto mb-2 h-6 w-6" />
        Solo el <strong>Administrador del sistema</strong> puede acceder a la gestión de
        credenciales.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Gestión de Usuarios y Anotadores</h1>
        <p className="text-sm text-slate-500">
          Crea credenciales para los anotadores (solo ven Estadísticas, Líderes, Cargar Juego y
          Reportes) o para otros administradores.
        </p>
      </div>

      {msg && (
        <div
          className={`rounded-lg border px-4 py-2 text-xs font-medium ${
            msg.isError
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {msg.text}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
      >
        <h2 className="text-sm font-bold uppercase text-slate-700">Crear Nueva Credencial</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nombre</label>
            <input
              type="text"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. Carlos Pérez"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Correo</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="anotador2@liga.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Contraseña (mín. 6)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Rol</label>
            <select
              value={rol}
              onChange={(e) => setRol(e.target.value as 'anotador' | 'admin')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="anotador">Anotador</option>
              <option value="admin">Administrador</option>
            </select>
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
        >
          <UserPlus className="h-4 w-4" />
          {saving ? 'Creando...' : 'Crear Credencial'}
        </button>
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
          <h2 className="text-sm font-bold uppercase text-slate-700">
            Usuarios Registrados ({perfiles.length})
          </h2>
        </div>
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Nombre</th>
              <th className="px-4 py-3">Correo</th>
              <th className="px-4 py-3 text-center">Rol</th>
              <th className="px-4 py-3 text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                  Cargando usuarios...
                </td>
              </tr>
            ) : perfiles.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                  Sin perfiles registrados en la tabla <code>perfiles</code>.
                </td>
              </tr>
            ) : (
              perfiles.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {p.nombre_completo || '—'}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{p.email}</td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        p.rol === 'admin'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {p.rol === 'admin' ? 'Administrador' : 'Anotador'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {p.id !== user?.id && (
                      <button
                        type="button"
                        onClick={() => handleDelete(p.id)}
                        className="text-slate-400 hover:text-rose-600"
                        title="Eliminar usuario"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
