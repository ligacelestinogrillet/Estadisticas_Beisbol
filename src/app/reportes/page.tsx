'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  Shield,
  Layers,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
} from 'lucide-react';
import {
  evaluateParticipationRules,
  outsToIp,
  paToCode,
  type ParticipationStatus,
} from '@/lib/baseball';
import { exportParticipationExcel } from '@/lib/exportExcel';
import { fetchAllPages, isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { Equipo, EstadisticaJuego, Juego, Jugador } from '@/lib/types';
import { useLeagueSelection } from '@/lib/useLeagueData';

export default function ReportesPage() {
  const { torneos, categorias, torneoId, setTorneoId, loadingMeta } = useLeagueSelection();
  const [activeTab, setActiveTab] = useState<'resumen' | 'participacion'>('resumen');

  const [equipos, setEquipos] = useState<Equipo[]>([]);
  const [jugadores, setJugadores] = useState<Jugador[]>([]);
  const [juegos, setJuegos] = useState<Juego[]>([]);
  const [loading, setLoading] = useState(false);

  // Selectores para Control de Participación
  const [partCatId, setPartCatId] = useState<string>('');
  const [partEquipoId, setPartEquipoId] = useState<string>('');
  const [juego1Id, setJuego1Id] = useState<string>('');
  const [juego2Id, setJuego2Id] = useState<string>('');
  const [statsJ1, setStatsJ1] = useState<EstadisticaJuego[]>([]);
  const [statsJ2, setStatsJ2] = useState<EstadisticaJuego[]>([]);
  const [partRoster, setPartRoster] = useState<Jugador[]>([]);
  const [savedGameIds, setSavedGameIds] = useState<Set<string>>(new Set());
  const [loadingPart, setLoadingPart] = useState(false);

  const loadReportData = useCallback(async () => {
    if (!isSupabaseConfigured || !torneoId) {
      setEquipos([]);
      setJugadores([]);
      setJuegos([]);
      return;
    }
    setLoading(true);
    const [{ data: eqData }, jgList] = await Promise.all([
      supabase
        .from('equipos')
        .select('*')
        .eq('torneo_id', torneoId)
        .order('numero', { ascending: true }),
      fetchAllPages<Juego>((from, to) =>
        supabase
          .from('juegos')
          .select('*')
          .eq('torneo_id', torneoId)
          .order('fecha', { ascending: true })
          .order('numero_juego', { ascending: true })
          .order('id', { ascending: true })
          .range(from, to)
      ),
    ]);

    const eqList = (eqData as Equipo[]) || [];
    setEquipos(eqList);
    setJuegos(jgList);

    if (eqList.length > 0) {
      const eqIds = eqList.map((e) => e.id);
      const jugList = await fetchAllPages<Jugador>((from, to) =>
        supabase
          .from('jugadores')
          .select('*')
          .in('equipo_id', eqIds)
          .order('numero', { ascending: true })
          .order('id', { ascending: true })
          .range(from, to)
      );
      setJugadores(jugList);
    } else {
      setJugadores([]);
    }
    setLoading(false);
  }, [torneoId]);

  useEffect(() => {
    loadReportData();
  }, [loadReportData]);

  // Inicializar categoría por defecto en Control de Participación
  const activePartCatId = partCatId || categorias[0]?.id || '';
  const activePartCat = categorias.find((c) => c.id === activePartCatId) || null;

  const equiposCat = useMemo(
    () => equipos.filter((e) => e.categoria_id === activePartCatId),
    [equipos, activePartCatId]
  );

  const activePartEquipoId =
    equiposCat.find((e) => e.id === partEquipoId)?.id || equiposCat[0]?.id || '';
  const activePartEquipo = equiposCat.find((e) => e.id === activePartEquipoId) || null;

  // Cargar roster exacto y juegos con estadísticas guardadas para el equipo seleccionado
  useEffect(() => {
    const loadTeamContext = async () => {
      if (!isSupabaseConfigured || !activePartEquipoId) {
        setPartRoster([]);
        setSavedGameIds(new Set());
        return;
      }
      const [{ data: rosterData }, savedRows] = await Promise.all([
        supabase
          .from('jugadores')
          .select('*')
          .eq('equipo_id', activePartEquipoId)
          .order('numero', { ascending: true }),
        fetchAllPages<{ juego_id: string }>((from, to) =>
          supabase
            .from('estadisticas_juego')
            .select('juego_id')
            .eq('equipo_id', activePartEquipoId)
            .order('id', { ascending: true })
            .range(from, to)
        ),
      ]);
      setPartRoster((rosterData as Jugador[]) || []);
      setSavedGameIds(new Set(savedRows.map((r) => r.juego_id)));
    };
    loadTeamContext();
  }, [activePartEquipoId]);

  // Solo juegos con estadísticas guardadas, ordenados cronológicamente para el equipo seleccionado
  const teamGames = useMemo(() => {
    if (!activePartEquipoId) return [];
    return juegos
      .filter(
        (j) =>
          j.categoria_id === activePartCatId &&
          (j.equipo_local_id === activePartEquipoId ||
            j.equipo_visitante_id === activePartEquipoId) &&
          savedGameIds.has(j.id)
      )
      .sort((a, b) => {
        if (a.fecha !== b.fecha) return a.fecha.localeCompare(b.fecha);
        return a.numero_juego - b.numero_juego;
      });
  }, [juegos, activePartCatId, activePartEquipoId, savedGameIds]);

  // Auto-seleccionar los últimos 2 juegos consecutivos cuando cambia el equipo
  useEffect(() => {
    if (teamGames.length >= 2) {
      setJuego1Id(teamGames[teamGames.length - 2].id);
      setJuego2Id(teamGames[teamGames.length - 1].id);
    } else if (teamGames.length === 1) {
      setJuego1Id(teamGames[0].id);
      setJuego2Id('');
    } else {
      setJuego1Id('');
      setJuego2Id('');
    }
  }, [teamGames]);

  // Cargar estadísticas de J1 y J2 para el equipo seleccionado
  useEffect(() => {
    const loadPairStats = async () => {
      if (!isSupabaseConfigured || !activePartEquipoId || (!juego1Id && !juego2Id)) {
        setStatsJ1([]);
        setStatsJ2([]);
        return;
      }
      setLoadingPart(true);
      const [res1, res2] = await Promise.all([
        juego1Id
          ? supabase
              .from('estadisticas_juego')
              .select('*')
              .eq('juego_id', juego1Id)
              .eq('equipo_id', activePartEquipoId)
          : Promise.resolve({ data: [] }),
        juego2Id
          ? supabase
              .from('estadisticas_juego')
              .select('*')
              .eq('juego_id', juego2Id)
              .eq('equipo_id', activePartEquipoId)
          : Promise.resolve({ data: [] }),
      ]);
      setStatsJ1((res1.data as EstadisticaJuego[]) || []);
      setStatsJ2((res2.data as EstadisticaJuego[]) || []);
      setLoadingPart(false);
    };
    loadPairStats();
  }, [activePartEquipoId, juego1Id, juego2Id]);

  const equipoMap = useMemo(() => new Map(equipos.map((e) => [e.id, e])), [equipos]);

  const formatGameLabel = (j: Juego) => {
    const rivalId =
      j.equipo_local_id === activePartEquipoId ? j.equipo_visitante_id : j.equipo_local_id;
    const rival = equipoMap.get(rivalId);
    return `Juego #${j.numero_juego} · ${j.fecha} (Sem. ${j.semana_calendario}) vs ${
      rival?.nombre || 'Rival'
    }`;
  };

  const evalRows = useMemo(() => {
    if (!activePartCat || !juego1Id || !juego2Id) return [];
    return evaluateParticipationRules(
      partRoster,
      statsJ1,
      statsJ2,
      activePartCat.juego_legal
    );
  }, [activePartCat, partRoster, statsJ1, statsJ2, juego1Id, juego2Id]);

  const countIncumple = evalRows.filter((r) => r.status === 'incumple').length;
  const countCumple = evalRows.filter((r) => r.status === 'cumple').length;
  const countAusente = evalRows.filter((r) => r.status === 'ausente').length;

  // Conteo de jugadores por equipo_id (para pestaña Resumen)
  const jugadoresPorEquipo = new Map<string, number>();
  for (const j of jugadores) {
    jugadoresPorEquipo.set(j.equipo_id, (jugadoresPorEquipo.get(j.equipo_id) ?? 0) + 1);
  }

  const resumenCategorias = categorias.map((cat) => {
    const eqCat = equipos.filter((e) => e.categoria_id === cat.id);
    const totalPeloterosCat = eqCat.reduce(
      (sum, eq) => sum + (jugadoresPorEquipo.get(eq.id) ?? 0),
      0
    );
    return {
      categoria: cat,
      equipos: eqCat,
      totalEquipos: eqCat.length,
      totalPeloteros: totalPeloterosCat,
    };
  });

  const totalGeneralEquipos = equipos.length;
  const totalGeneralPeloteros = jugadores.length;
  const categoriasConEquipos = resumenCategorias.filter((r) => r.totalEquipos > 0).length;

  const statusBadge = (status: ParticipationStatus) => {
    switch (status) {
      case 'incumple':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800 border border-rose-300">
            INCUMPLE
          </span>
        );
      case 'cumple':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 border border-emerald-300">
            CUMPLE
          </span>
        );
      case 'ausente':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 border border-amber-300">
            AUSENTE
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
            NORMAL
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Reportes</h1>
          <p className="text-sm text-slate-500">
            Resumen general de equipos/peloteros y control de participación en juegos consecutivos.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-sm">
          <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
            Torneo / Temporada
          </label>
          <select
            value={torneoId}
            onChange={(e) => setTorneoId(e.target.value)}
            className="w-full sm:w-64 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            {torneos.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nombre} {t.temporada ? `(${t.temporada})` : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Selector de pestaña */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm text-xs sm:text-sm font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab('resumen')}
          className={`rounded-lg px-4 py-2 transition ${
            activeTab === 'resumen'
              ? 'bg-blue-700 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Resumen Equipos y Peloteros
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('participacion')}
          className={`rounded-lg px-4 py-2 transition ${
            activeTab === 'participacion'
              ? 'bg-blue-700 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Control de Participación (Juego Legal / BD)
        </button>
      </div>

      {activeTab === 'resumen' ? (
        <>
          {/* Tarjetas de totales generales */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm flex items-center gap-3">
              <div className="rounded-lg bg-blue-50 p-2.5 text-blue-700">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500">
                  Total Equipos (Todas las Cat.)
                </div>
                <div className="text-2xl font-bold text-slate-900">{totalGeneralEquipos}</div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm flex items-center gap-3">
              <div className="rounded-lg bg-emerald-50 p-2.5 text-emerald-700">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500">
                  Total Peloteros (Todas las Cat.)
                </div>
                <div className="text-2xl font-bold text-slate-900">{totalGeneralPeloteros}</div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm flex items-center gap-3">
              <div className="rounded-lg bg-amber-50 p-2.5 text-amber-700">
                <Layers className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500">Categorías con Equipos</div>
                <div className="text-2xl font-bold text-slate-900">
                  {categoriasConEquipos} / {categorias.length}
                </div>
              </div>
            </div>
          </div>

          {/* Resumen por categoría */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
                Resumen por Categoría
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Categoría</th>
                    <th className="px-4 py-3 text-center">Cantidad de Equipos</th>
                    <th className="px-4 py-3 text-center">Total de Peloteros</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingMeta || loading ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-6 text-center text-slate-500">
                        Cargando reporte...
                      </td>
                    </tr>
                  ) : (
                    resumenCategorias.map((r) => (
                      <tr key={r.categoria.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-semibold text-slate-900">
                          {r.categoria.nombre}
                        </td>
                        <td className="px-4 py-2.5 text-center font-medium text-blue-700">
                          {r.totalEquipos}
                        </td>
                        <td className="px-4 py-2.5 text-center font-medium text-emerald-700">
                          {r.totalPeloteros}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot className="border-t-2 border-slate-300 bg-slate-100 font-bold text-slate-900">
                  <tr>
                    <td className="px-4 py-3">TOTAL TODAS LAS CATEGORÍAS</td>
                    <td className="px-4 py-3 text-center text-blue-800">{totalGeneralEquipos}</td>
                    <td className="px-4 py-3 text-center text-emerald-800">
                      {totalGeneralPeloteros}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Detalle por equipo dentro de cada categoría */}
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              Peloteros por Equipo de Cada Categoría
            </h2>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {resumenCategorias.map((r) => (
                <div
                  key={r.categoria.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm flex flex-col"
                >
                  <div className="border-b border-slate-200 bg-blue-50 px-4 py-2.5 flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase text-blue-900">
                      {r.categoria.nombre}
                    </h3>
                    <span className="text-xs font-semibold text-blue-700">
                      {r.totalEquipos} equipos · {r.totalPeloteros} peloteros
                    </span>
                  </div>

                  {r.equipos.length === 0 ? (
                    <div className="px-4 py-5 text-xs text-slate-400">
                      Sin equipos registrados en esta categoría.
                    </div>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-600">
                        <tr>
                          <th className="px-3 py-2 w-12">N°</th>
                          <th className="px-3 py-2">Equipo</th>
                          <th className="px-3 py-2 text-center">Peloteros</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {r.equipos.map((eq) => (
                          <tr key={eq.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2 text-slate-500">{eq.numero}</td>
                            <td className="px-3 py-2 font-semibold text-slate-900">{eq.nombre}</td>
                            <td className="px-3 py-2 text-center font-bold text-emerald-700">
                              {jugadoresPorEquipo.get(eq.id) ?? 0}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="border-t border-slate-200 bg-slate-50 font-bold text-slate-800">
                        <tr>
                          <td className="px-3 py-2" colSpan={2}>
                            Total {r.categoria.nombre} ({r.totalEquipos} equipos)
                          </td>
                          <td className="px-3 py-2 text-center text-emerald-800">
                            {r.totalPeloteros}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      ) : (
        /* Pestaña Control de Participación */
        <div className="space-y-6">
          {/* Selectores de Categoría, Equipo y Juegos consecutivos */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-600">
                Evalúa si los peloteros que <strong>no jugaron (AL=0)</strong> o fueron{' '}
                <strong>Bateador Designado (BD)</strong> en el Juego 1 cumplieron el{' '}
                <strong>
                  Juego Legal ({activePartCat ? `${activePartCat.juego_legal}.0` : '—'} innings)
                </strong>{' '}
                en el Juego 2.
              </div>
              {activePartEquipo && activePartCat && evalRows.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const j1 = teamGames.find((g) => g.id === juego1Id);
                    const j2 = teamGames.find((g) => g.id === juego2Id);
                    void exportParticipationExcel(
                      activePartEquipo,
                      activePartCat,
                      j1 ? formatGameLabel(j1) : 'Juego 1',
                      j2 ? formatGameLabel(j2) : 'Juego 2',
                      evalRows
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  Exportar a Excel
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                  Categoría
                </label>
                <select
                  value={activePartCatId}
                  onChange={(e) => {
                    setPartCatId(e.target.value);
                    setPartEquipoId('');
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
                >
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} (Legal: {c.juego_legal} inn.)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                  Equipo
                </label>
                <select
                  value={activePartEquipoId}
                  onChange={(e) => setPartEquipoId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
                >
                  {equiposCat.length === 0 ? (
                    <option value="">Sin equipos</option>
                  ) : (
                    equiposCat.map((eq) => (
                      <option key={eq.id} value={eq.id}>
                        {eq.numero}.- {eq.nombre}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                  Juego 1 (Anterior)
                </label>
                <select
                  value={juego1Id}
                  onChange={(e) => {
                    const newJ1 = e.target.value;
                    setJuego1Id(newJ1);
                    const idx = teamGames.findIndex((g) => g.id === newJ1);
                    if (idx >= 0 && idx + 1 < teamGames.length) {
                      setJuego2Id(teamGames[idx + 1].id);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
                >
                  {teamGames.length === 0 ? (
                    <option value="">Sin juegos</option>
                  ) : (
                    teamGames.map((g) => (
                      <option key={g.id} value={g.id}>
                        {formatGameLabel(g)}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                  Juego 2 (Siguiente)
                </label>
                <select
                  value={juego2Id}
                  onChange={(e) => setJuego2Id(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
                >
                  {teamGames.length < 2 ? (
                    <option value="">Se requieren al menos 2 juegos</option>
                  ) : (
                    teamGames.map((g) => (
                      <option key={g.id} value={g.id}>
                        {formatGameLabel(g)}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>
          </div>

          {/* Tarjetas resumen de evaluación */}
          {juego1Id && juego2Id && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 flex items-center gap-3">
                <AlertTriangle className="h-6 w-6 text-rose-600" />
                <div>
                  <div className="text-xs font-semibold text-rose-700">Incumplimientos</div>
                  <div className="text-2xl font-bold text-rose-900">{countIncumple}</div>
                </div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex items-center gap-3">
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                <div>
                  <div className="text-xs font-semibold text-emerald-700">Cumplieron Regla</div>
                  <div className="text-2xl font-bold text-emerald-900">{countCumple}</div>
                </div>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-center gap-3">
                <Clock className="h-6 w-6 text-amber-600" />
                <div>
                  <div className="text-xs font-semibold text-amber-700">Ausentes (Info)</div>
                  <div className="text-2xl font-bold text-amber-900">{countAusente}</div>
                </div>
              </div>
            </div>
          )}

          {/* Tabla comparativa */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase text-slate-700">
                Comparación de Participación por Pelotero
              </h2>
              <span className="text-xs text-slate-500">
                Mínimo Juego Legal: {activePartCat?.juego_legal ?? '—'}.0 innings
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">N°</th>
                    <th className="px-3 py-2.5">Jugador</th>
                    <th className="px-2 py-2.5 text-center border-l border-slate-200">J1 AL</th>
                    <th className="px-2 py-2.5 text-center">J1 IJ</th>
                    <th className="px-2 py-2.5 text-center">J1 PA</th>
                    <th className="px-2 py-2.5 text-center border-l border-slate-200">J2 AL</th>
                    <th className="px-2 py-2.5 text-center">J2 IJ</th>
                    <th className="px-2 py-2.5 text-center">J2 PA</th>
                    <th className="px-3 py-2.5 border-l border-slate-200">Condición</th>
                    <th className="px-3 py-2.5">Detalle</th>
                    <th className="px-3 py-2.5 text-center">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingPart ? (
                    <tr>
                      <td colSpan={11} className="px-4 py-6 text-center text-slate-500">
                        Evaluando participación...
                      </td>
                    </tr>
                  ) : !juego1Id || !juego2Id ? (
                    <tr>
                      <td colSpan={11} className="px-4 py-6 text-center text-slate-500">
                        Selecciona un equipo con al menos 2 juegos registrados para comparar.
                      </td>
                    </tr>
                  ) : evalRows.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="px-4 py-6 text-center text-slate-500">
                        Este equipo no tiene peloteros en su roster.
                      </td>
                    </tr>
                  ) : (
                    evalRows.map((r) => (
                      <tr
                        key={r.jugador.id}
                        className={
                          r.status === 'incumple'
                            ? 'bg-rose-50/70'
                            : r.status === 'cumple'
                            ? 'bg-emerald-50/40'
                            : 'hover:bg-slate-50'
                        }
                      >
                        <td className="px-3 py-2 text-slate-500">{r.jugador.numero}</td>
                        <td className="px-3 py-2 font-semibold text-slate-900 whitespace-nowrap">
                          {r.jugador.nombre}
                        </td>
                        <td className="px-2 py-2 text-center border-l border-slate-200">
                          {r.j1.al}
                        </td>
                        <td className="px-2 py-2 text-center">{outsToIp(r.j1.ijOuts)}</td>
                        <td className="px-2 py-2 text-center font-semibold">
                          {paToCode(r.j1.pa)}
                        </td>
                        <td className="px-2 py-2 text-center border-l border-slate-200">
                          {r.j2.al}
                        </td>
                        <td className="px-2 py-2 text-center font-semibold">
                          {outsToIp(r.j2.ijOuts)}
                        </td>
                        <td className="px-2 py-2 text-center font-semibold">
                          {paToCode(r.j2.pa)}
                        </td>
                        <td className="px-3 py-2 border-l border-slate-200 text-slate-700">
                          {r.regla}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{r.detalle}</td>
                        <td className="px-3 py-2 text-center">{statusBadge(r.status)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
