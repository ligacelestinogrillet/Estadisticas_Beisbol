'use client';

import { useState } from 'react';
import { Plus, Trash2, UserPlus, Pencil, Check, X } from 'lucide-react';
import { LeagueSelectors } from '@/components/LeagueSelectors';
import { useAuth } from '@/context/AuthContext';
import { aggregatePlayerStats, formatAVG, formatERA, outsToIp } from '@/lib/baseball';
import { supabase } from '@/lib/supabase';
import { useCategorySummary, useLeagueSelection } from '@/lib/useLeagueData';

export default function EquiposPage() {
  const { isAdmin: isScorekeeper } = useAuth();
  const {
    torneos,
    categorias,
    torneoId,
    categoriaId,
    setTorneoId,
    setCategoriaId,
  } = useLeagueSelection();

  const { equipos, jugadores, stats, loading, reload } = useCategorySummary(torneoId, categoriaId);
  const categoria = categorias.find((c) => c.id === categoriaId);

  const [selectedEquipoId, setSelectedEquipoId] = useState<string>('');
  const [newEquipoNombre, setNewEquipoNombre] = useState('');
  const [newJugadorNombre, setNewJugadorNombre] = useState('');
  const [newJugadorNum, setNewJugadorNum] = useState('1');
  const [saving, setSaving] = useState(false);

  const [editingJugadorId, setEditingJugadorId] = useState<string | null>(null);
  const [editJugadorNum, setEditJugadorNum] = useState('1');
  const [editJugadorNombre, setEditJugadorNombre] = useState('');

  const activeEquipoId =
    equipos.find((e) => e.id === selectedEquipoId)?.id || equipos[0]?.id || '';
  const activeEquipo = equipos.find((e) => e.id === activeEquipoId);

  const teamPlayers =
    categoria && activeEquipo
      ? aggregatePlayerStats(
          jugadores.filter((j) => j.equipo_id === activeEquipo.id),
          [activeEquipo],
          stats.filter((s) => s.equipo_id === activeEquipo.id),
          categoria
        )
      : [];

  const handleAddEquipo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEquipoNombre.trim() || !torneoId || !categoriaId) return;
    setSaving(true);
    const nextNum = equipos.length > 0 ? Math.max(...equipos.map((eq) => eq.numero)) + 1 : 1;
    await supabase.from('equipos').insert({
      torneo_id: torneoId,
      categoria_id: categoriaId,
      numero: nextNum,
      nombre: newEquipoNombre.trim().toUpperCase(),
    });
    setNewEquipoNombre('');
    await reload();
    setSaving(false);
  };

  const handleAddJugador = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newJugadorNombre.trim() || !activeEquipoId) return;
    setSaving(true);
    await supabase.from('jugadores').insert({
      equipo_id: activeEquipoId,
      numero: Number(newJugadorNum) || 1,
      nombre: newJugadorNombre.trim().toUpperCase(),
    });
    setNewJugadorNombre('');
    setNewJugadorNum(String(teamPlayers.length + 2));
    await reload();
    setSaving(false);
  };

  const startEditJugador = (id: string, numero: number, nombre: string) => {
    setEditingJugadorId(id);
    setEditJugadorNum(String(numero));
    setEditJugadorNombre(nombre);
  };

  const handleSaveJugador = async (id: string) => {
    if (!editJugadorNombre.trim()) return;
    setSaving(true);
    await supabase
      .from('jugadores')
      .update({
        numero: Number(editJugadorNum) || 1,
        nombre: editJugadorNombre.trim().toUpperCase(),
      })
      .eq('id', id);
    setEditingJugadorId(null);
    await reload();
    setSaving(false);
  };

  const handleDeleteJugador = async (id: string) => {
    if (!confirm('¿Eliminar este jugador y sus estadísticas?')) return;
    await supabase.from('jugadores').delete().eq('id', id);
    await reload();
  };

  const handleDeleteEquipo = async (id: string) => {
    if (!confirm('¿Eliminar este equipo y todo su roster?')) return;
    await supabase.from('equipos').delete().eq('id', id);
    await reload();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Equipos y Roster</h1>
        <p className="text-sm text-slate-500">
          Consulta las estadísticas acumuladas de cada equipo y administra su nómina de peloteros.
        </p>
      </div>

      <LeagueSelectors
        torneos={torneos}
        categorias={categorias}
        torneoId={torneoId}
        categoriaId={categoriaId}
        onTorneoChange={setTorneoId}
        onCategoriaChange={setCategoriaId}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* Lista de equipos */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
          <h2 className="text-sm font-bold uppercase text-slate-700">
            Equipos ({equipos.length})
          </h2>

          {isScorekeeper && (
            <form onSubmit={handleAddEquipo} className="flex gap-2">
              <input
                type="text"
                value={newEquipoNombre}
                onChange={(e) => setNewEquipoNombre(e.target.value)}
                placeholder="Nombre del equipo"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </form>
          )}

          <div className="space-y-1 max-h-[420px] overflow-y-auto">
            {loading ? (
              <div className="text-xs text-slate-400">Cargando...</div>
            ) : equipos.length === 0 ? (
              <div className="text-xs text-slate-400">Sin equipos aún.</div>
            ) : (
              equipos.map((eq) => {
                const active = eq.id === activeEquipoId;
                return (
                  <div
                    key={eq.id}
                    className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium cursor-pointer ${
                      active
                        ? 'bg-blue-50 text-blue-800 border border-blue-200'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                    onClick={() => setSelectedEquipoId(eq.id)}
                  >
                    <span className="truncate">
                      {eq.numero}.- {eq.nombre}
                    </span>
                    {isScorekeeper && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteEquipo(eq.id);
                        }}
                        className="text-slate-400 hover:text-rose-600"
                        title="Eliminar equipo"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Roster y acumulados del equipo seleccionado */}
        <div className="lg:col-span-3 space-y-4">
          {activeEquipo ? (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {activeEquipo.numero}.- {activeEquipo.nombre}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Totales acumulados de la temporada ({teamPlayers.length} peloteros)
                  </p>
                </div>

                {isScorekeeper && (
                  <form onSubmit={handleAddJugador} className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={newJugadorNum}
                      onChange={(e) => setNewJugadorNum(e.target.value)}
                      className="w-16 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                      placeholder="N°"
                    />
                    <input
                      type="text"
                      value={newJugadorNombre}
                      onChange={(e) => setNewJugadorNombre(e.target.value)}
                      placeholder="Nombre completo del pelotero"
                      className="w-56 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Agregar
                    </button>
                  </form>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5">N°</th>
                      <th className="px-3 py-2.5">Jugador</th>
                      <th className="px-2 py-2.5 text-center">AL</th>
                      <th className="px-2 py-2.5 text-center">VB</th>
                      <th className="px-2 py-2.5 text-center">H</th>
                      <th className="px-2 py-2.5 text-center">2B</th>
                      <th className="px-2 py-2.5 text-center">3B</th>
                      <th className="px-2 py-2.5 text-center">HR</th>
                      <th className="px-2 py-2.5 text-center">CA</th>
                      <th className="px-2 py-2.5 text-center">CI</th>
                      <th className="px-2 py-2.5 text-center">BB</th>
                      <th className="px-2 py-2.5 text-center">K</th>
                      <th className="px-2 py-2.5 text-center text-blue-700">AVG</th>
                      <th className="px-2 py-2.5 text-center border-l border-slate-200">IP</th>
                      <th className="px-2 py-2.5 text-center">CL</th>
                      <th className="px-2 py-2.5 text-center">K(P)</th>
                      <th className="px-2 py-2.5 text-center">G-P</th>
                      <th className="px-2 py-2.5 text-center text-emerald-700">EFEC</th>
                      {isScorekeeper && <th className="px-2 py-2.5"></th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {teamPlayers.length === 0 ? (
                      <tr>
                        <td colSpan={19} className="px-4 py-6 text-center text-slate-500">
                          Este equipo aún no tiene peloteros registrados.
                        </td>
                      </tr>
                    ) : (
                      teamPlayers.map((p) => {
                        const isEditing = editingJugadorId === p.jugador.id;
                        return (
                          <tr key={p.jugador.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2 font-semibold text-slate-600">
                              {isEditing ? (
                                <input
                                  type="number"
                                  min={1}
                                  max={99}
                                  value={editJugadorNum}
                                  onChange={(e) => setEditJugadorNum(e.target.value)}
                                  className="w-12 rounded border border-slate-300 px-1.5 py-1 text-xs"
                                />
                              ) : (
                                p.jugador.numero
                              )}
                            </td>
                            <td className="px-3 py-2 font-semibold text-slate-900 whitespace-nowrap">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={editJugadorNombre}
                                  onChange={(e) => setEditJugadorNombre(e.target.value)}
                                  className="w-48 rounded border border-slate-300 px-2 py-1 text-xs"
                                />
                              ) : (
                                p.jugador.nombre
                              )}
                            </td>
                            <td className="px-2 py-2 text-center">{p.al}</td>
                            <td className="px-2 py-2 text-center">{p.vb}</td>
                            <td className="px-2 py-2 text-center">{p.h}</td>
                            <td className="px-2 py-2 text-center">{p.dobles}</td>
                            <td className="px-2 py-2 text-center">{p.triples}</td>
                            <td className="px-2 py-2 text-center">{p.hr}</td>
                            <td className="px-2 py-2 text-center">{p.ca}</td>
                            <td className="px-2 py-2 text-center">{p.ci}</td>
                            <td className="px-2 py-2 text-center">{p.bb}</td>
                            <td className="px-2 py-2 text-center">{p.k}</td>
                            <td className="px-2 py-2 text-center font-bold text-blue-700">
                              {formatAVG(p.avg)}
                            </td>
                            <td className="px-2 py-2 text-center border-l border-slate-200">
                              {outsToIp(p.ip_outs)}
                            </td>
                            <td className="px-2 py-2 text-center">{p.p_cl}</td>
                            <td className="px-2 py-2 text-center">{p.p_k}</td>
                            <td className="px-2 py-2 text-center">
                              {p.p_g}-{p.p_p}
                            </td>
                            <td className="px-2 py-2 text-center font-bold text-emerald-700">
                              {formatERA(p.era)}
                            </td>
                            {isScorekeeper && (
                              <td className="px-2 py-2 text-right whitespace-nowrap">
                                {isEditing ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleSaveJugador(p.jugador.id)}
                                      disabled={saving}
                                      className="text-emerald-700 hover:text-emerald-900"
                                      title="Guardar cambios"
                                    >
                                      <Check className="h-4 w-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingJugadorId(null)}
                                      className="text-slate-400 hover:text-slate-700"
                                      title="Cancelar"
                                    >
                                      <X className="h-4 w-4" />
                                    </button>
                                  </div>
                                ) : (
                                  <div className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        startEditJugador(
                                          p.jugador.id,
                                          p.jugador.numero,
                                          p.jugador.nombre
                                        )
                                      }
                                      className="text-slate-400 hover:text-blue-700"
                                      title="Editar pelotero"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteJugador(p.jugador.id)}
                                      className="text-slate-400 hover:text-rose-600"
                                      title="Eliminar pelotero"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Selecciona o crea un equipo para ver su roster y estadísticas.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
