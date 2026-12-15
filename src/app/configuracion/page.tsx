'use client';

import { useState } from 'react';
import { Save, Plus } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import type { Categoria } from '@/lib/types';
import { useLeagueSelection } from '@/lib/useLeagueData';

export default function ConfiguracionPage() {
  const { isAdmin: isScorekeeper } = useAuth();
  const { torneos, categorias, reloadMeta } = useLeagueSelection();

  const [newTorneoNombre, setNewTorneoNombre] = useState('');
  const [newTorneoTemp, setNewTorneoTemp] = useState('2026');
  const [editingCat, setEditingCat] = useState<Record<string, Categoria>>({});
  const [msg, setMsg] = useState('');

  const getCatValue = (c: Categoria) => editingCat[c.id] || c;

  const updateField = (c: Categoria, field: keyof Categoria, value: number) => {
    const current = getCatValue(c);
    setEditingCat((prev) => ({
      ...prev,
      [c.id]: { ...current, [field]: value },
    }));
  };

  const handleSaveCategoria = async (c: Categoria) => {
    const val = getCatValue(c);
    const { error } = await supabase
      .from('categorias')
      .update({
        innings_categoria: val.innings_categoria,
        turnos_estadisticas: val.turnos_estadisticas,
        innings_estadisticas: val.innings_estadisticas,
        juego_legal: val.juego_legal,
      })
      .eq('id', c.id);
    if (!error) {
      setMsg(`Categoría "${c.nombre}" actualizada.`);
      await reloadMeta();
    }
  };

  const handleAddTorneo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTorneoNombre.trim()) return;
    await supabase.from('torneos').insert({
      nombre: newTorneoNombre.trim(),
      temporada: newTorneoTemp.trim(),
      activo: true,
    });
    setNewTorneoNombre('');
    setMsg('Torneo creado correctamente.');
    await reloadMeta();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Configuración de Categorías y Torneos
        </h1>
        <p className="text-sm text-slate-500">
          Parámetros equivalentes a la hoja <code>Equipos</code>: innings de la categoría, turnos
          mínimos para líderes ofensivos, innings mínimos de pitcheo y juego legal.
        </p>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      {/* Torneos */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
        <h2 className="text-sm font-bold uppercase text-slate-700">Torneos / Ligas</h2>
        <div className="flex flex-wrap gap-2">
          {torneos.map((t) => (
            <span
              key={t.id}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800"
            >
              {t.nombre} ({t.temporada})
            </span>
          ))}
        </div>

        {isScorekeeper && (
          <form onSubmit={handleAddTorneo} className="flex flex-wrap gap-2 pt-2">
            <input
              type="text"
              value={newTorneoNombre}
              onChange={(e) => setNewTorneoNombre(e.target.value)}
              placeholder="Ej. Liga Celestino Grillet - Grupo Único"
              className="w-72 rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={newTorneoTemp}
              onChange={(e) => setNewTorneoTemp(e.target.value)}
              placeholder="Temporada"
              className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Crear Torneo
            </button>
          </form>
        )}
      </div>

      {/* Categorías */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
          <h2 className="text-sm font-bold uppercase text-slate-700">
            Categorías de Criollitos de Venezuela (7 Niveles)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Categoría</th>
                <th className="px-3 py-3 text-center">Innings Categoría</th>
                <th className="px-3 py-3 text-center">Turnos Estadísticas (AL)</th>
                <th className="px-3 py-3 text-center">Innings Estadísticas (IP)</th>
                <th className="px-3 py-3 text-center">Juego Legal</th>
                {isScorekeeper && <th className="px-4 py-3 text-right">Acción</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categorias.map((c) => {
                const v = getCatValue(c);
                return (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">{c.nombre}</td>
                    <td className="px-3 py-3 text-center">
                      {isScorekeeper ? (
                        <input
                          type="number"
                          value={v.innings_categoria}
                          onChange={(e) =>
                            updateField(c, 'innings_categoria', Number(e.target.value))
                          }
                          className="w-16 rounded border border-slate-300 px-2 py-1 text-center text-xs"
                        />
                      ) : (
                        v.innings_categoria
                      )}
                    </td>
                    <td className="px-3 py-3 text-center">
                      {isScorekeeper ? (
                        <input
                          type="number"
                          value={v.turnos_estadisticas}
                          onChange={(e) =>
                            updateField(c, 'turnos_estadisticas', Number(e.target.value))
                          }
                          className="w-16 rounded border border-slate-300 px-2 py-1 text-center text-xs"
                        />
                      ) : (
                        v.turnos_estadisticas
                      )}
                    </td>
                    <td className="px-3 py-3 text-center">
                      {isScorekeeper ? (
                        <input
                          type="number"
                          step="0.1"
                          value={v.innings_estadisticas}
                          onChange={(e) =>
                            updateField(c, 'innings_estadisticas', Number(e.target.value))
                          }
                          className="w-16 rounded border border-slate-300 px-2 py-1 text-center text-xs"
                        />
                      ) : (
                        v.innings_estadisticas
                      )}
                    </td>
                    <td className="px-3 py-3 text-center">
                      {isScorekeeper ? (
                        <input
                          type="number"
                          value={v.juego_legal}
                          onChange={(e) => updateField(c, 'juego_legal', Number(e.target.value))}
                          className="w-16 rounded border border-slate-300 px-2 py-1 text-center text-xs"
                        />
                      ) : (
                        v.juego_legal
                      )}
                    </td>
                    {isScorekeeper && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleSaveCategoria(c)}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                        >
                          <Save className="h-3.5 w-3.5" />
                          Guardar
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
