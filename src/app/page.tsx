'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, ClipboardList, FileSpreadsheet } from 'lucide-react';
import { LeagueSelectors } from '@/components/LeagueSelectors';
import {
  aggregatePlayerStats,
  calcAVG,
  calcERA,
  formatAVG,
  formatERA,
  outsToIp,
  paToCode,
} from '@/lib/baseball';
import { exportCategoryColectivoExcel, exportTeamColectivoExcel } from '@/lib/exportExcel';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { EstadisticaJuego } from '@/lib/types';
import { useCategorySummary, useLeagueSelection } from '@/lib/useLeagueData';

export default function HomePage() {
  const {
    torneos,
    categorias,
    torneoId,
    categoriaId,
    setTorneoId,
    setCategoriaId,
    loadingMeta,
  } = useLeagueSelection();

  const { equipos, jugadores, juegos, stats, gamesCountByTeam, loading } = useCategorySummary(
    torneoId,
    categoriaId
  );
  const categoria = categorias.find((c) => c.id === categoriaId);

  const [selectedEquipoId, setSelectedEquipoId] = useState<string>('');
  const [selectedJuegoId, setSelectedJuegoId] = useState<string>('total');
  const [vista, setVista] = useState<'ofensiva' | 'pitcheo'>('ofensiva');
  const [singleGameStats, setSingleGameStats] = useState<EstadisticaJuego[]>([]);

  const activeEquipoId =
    equipos.find((e) => e.id === selectedEquipoId)?.id || equipos[0]?.id || '';
  const activeEquipo = equipos.find((e) => e.id === activeEquipoId) || null;
  const equipoMap = new Map(equipos.map((e) => [e.id, e]));

  useEffect(() => {
    if (!isSupabaseConfigured || !activeEquipoId || selectedJuegoId === 'total') {
      setSingleGameStats([]);
      return;
    }
    supabase
      .from('estadisticas_juego')
      .select('*')
      .eq('juego_id', selectedJuegoId)
      .eq('equipo_id', activeEquipoId)
      .then(({ data }) => {
        setSingleGameStats((data as EstadisticaJuego[]) || []);
      });
  }, [activeEquipoId, selectedJuegoId]);

  // Juegos donde participó el equipo seleccionado
  const teamGames = activeEquipo
    ? juegos.filter(
        (j) => j.equipo_local_id === activeEquipo.id || j.equipo_visitante_id === activeEquipo.id
      )
    : [];

  const filteredStats =
    activeEquipo && selectedJuegoId !== 'total'
      ? singleGameStats
      : activeEquipo
      ? stats.filter((s) => s.equipo_id === activeEquipo.id)
      : [];

  const teamPlayers =
    categoria && activeEquipo
      ? aggregatePlayerStats(
          jugadores.filter((j) => j.equipo_id === activeEquipo.id),
          [activeEquipo],
          filteredStats,
          categoria
        )
      : [];

  // Fila TOTALES COLECTIVO (como la fila 32 de cada hoja de equipo en Excel)
  const totals = teamPlayers.reduce(
    (acc, p) => ({
      al: acc.al + p.al,
      vb: acc.vb + p.vb,
      h: acc.h + p.h,
      dobles: acc.dobles + p.dobles,
      triples: acc.triples + p.triples,
      hr: acc.hr + p.hr,
      k: acc.k + p.k,
      ca: acc.ca + p.ca,
      ci: acc.ci + p.ci,
      br: acc.br + p.br,
      bb: acc.bb + p.bb,
      db: acc.db + p.db,
      sf: acc.sf + p.sf,
      in_interf: acc.in_interf + p.in_interf,
      ij_outs: acc.ij_outs + p.ij_outs,
      pa: acc.pa + p.pa,
      ip_outs: acc.ip_outs + p.ip_outs,
      p_vb: acc.p_vb + p.p_vb,
      p_c: acc.p_c + p.p_c,
      p_cl: acc.p_cl + p.p_cl,
      p_h: acc.p_h + p.p_h,
      p_2b: acc.p_2b + p.p_2b,
      p_3b: acc.p_3b + p.p_3b,
      p_hr: acc.p_hr + p.p_hr,
      p_k: acc.p_k + p.p_k,
      p_bb: acc.p_bb + p.p_bb,
      p_db: acc.p_db + p.p_db,
      p_w: acc.p_w + p.p_w,
      p_g: acc.p_g + p.p_g,
      p_p: acc.p_p + p.p_p,
      p_e: acc.p_e + p.p_e,
      p_js: acc.p_js + p.p_js,
    }),
    {
      al: 0,
      vb: 0,
      h: 0,
      dobles: 0,
      triples: 0,
      hr: 0,
      k: 0,
      ca: 0,
      ci: 0,
      br: 0,
      bb: 0,
      db: 0,
      sf: 0,
      in_interf: 0,
      ij_outs: 0,
      pa: 0,
      ip_outs: 0,
      p_vb: 0,
      p_c: 0,
      p_cl: 0,
      p_h: 0,
      p_2b: 0,
      p_3b: 0,
      p_hr: 0,
      p_k: 0,
      p_bb: 0,
      p_db: 0,
      p_w: 0,
      p_g: 0,
      p_p: 0,
      p_e: 0,
      p_js: 0,
    }
  );

  const teamAvg = calcAVG(totals.h, totals.vb);
  const teamEra = categoria
    ? calcERA(totals.p_cl, totals.ip_outs, categoria.innings_categoria)
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Estadísticas de Jugadores por Equipo</h1>
          <p className="text-sm text-slate-500">
            Total colectivo y detalle juego por juego en Ofensiva y Pitcheo, igual que en tu planilla
            Excel.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!activeEquipo || !categoria || loading}
            onClick={() => {
              if (!activeEquipo || !categoria) return;
              const teamStats = stats.filter((s) => s.equipo_id === activeEquipo.id);
              const gamesWithStats = gamesCountByTeam.get(activeEquipo.id) ?? 0;
              void exportTeamColectivoExcel(
                activeEquipo,
                categoria,
                jugadores.filter((j) => j.equipo_id === activeEquipo.id),
                teamStats,
                gamesWithStats
              );
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Exportar Equipo
          </button>
          <button
            type="button"
            disabled={equipos.length === 0 || !categoria || loading}
            onClick={() => {
              if (!categoria) return;
              void exportCategoryColectivoExcel(
                equipos,
                categoria,
                jugadores,
                stats,
                juegos,
                gamesCountByTeam
              );
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Exportar Categoría (Todos)
          </button>
          <Link
            href="/lideres"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Award className="h-4 w-4 text-amber-600" />
            Líderes
          </Link>
          <Link
            href="/juegos"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-sm font-medium text-white hover:bg-blue-800"
          >
            <ClipboardList className="h-4 w-4" />
            Cargar Juego
          </Link>
        </div>
      </div>

      <LeagueSelectors
        torneos={torneos}
        categorias={categorias}
        torneoId={torneoId}
        categoriaId={categoriaId}
        onTorneoChange={setTorneoId}
        onCategoriaChange={(id) => {
          setCategoriaId(id);
          setSelectedEquipoId('');
          setSelectedJuegoId('total');
        }}
      />

      {/* Selector de Equipo, Juego (Total Colectivo vs Juego específico) y Ofensiva/Pitcheo */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1">
              Equipo
            </label>
            <select
              value={activeEquipoId}
              onChange={(e) => {
                setSelectedEquipoId(e.target.value);
                setSelectedJuegoId('total');
              }}
              className="w-full sm:w-64 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800"
            >
              {equipos.length === 0 ? (
                <option value="">Sin equipos en esta categoría</option>
              ) : (
                equipos.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.numero}.- {eq.nombre}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1">
              Ver
            </label>
            <select
              value={selectedJuegoId}
              onChange={(e) => setSelectedJuegoId(e.target.value)}
              className="w-full sm:w-72 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800"
            >
              <option value="total">TOTAL COLECTIVO (Todos los juegos)</option>
              {teamGames.map((j) => {
                const rivalId =
                  j.equipo_local_id === activeEquipoId ? j.equipo_visitante_id : j.equipo_local_id;
                const rival = equipoMap.get(rivalId);
                return (
                  <option key={j.id} value={j.id}>
                    Juego #{j.numero_juego} · Vs. {rival?.nombre || 'Rival'} ({j.fecha})
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setVista('ofensiva')}
            className={`rounded-md px-3 py-1.5 transition ${
              vista === 'ofensiva' ? 'bg-blue-700 text-white shadow-sm' : 'text-slate-600'
            }`}
          >
            OFENSIVA
          </button>
          <button
            type="button"
            onClick={() => setVista('pitcheo')}
            className={`rounded-md px-3 py-1.5 transition ${
              vista === 'pitcheo' ? 'bg-emerald-700 text-white shadow-sm' : 'text-slate-600'
            }`}
          >
            PITCHEO
          </button>
        </div>
      </div>

      {/* Tabla principal de estadísticas */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase text-slate-800">
            {activeEquipo ? `${activeEquipo.numero}.- ${activeEquipo.nombre}` : 'Equipo'} —{' '}
            {selectedJuegoId === 'total' ? 'TOTAL COLECTIVO' : 'Estadísticas del Juego'} (
            {vista.toUpperCase()})
          </h2>
          <span className="text-xs text-slate-500">{teamPlayers.length} peloteros</span>
        </div>

        <div className="overflow-x-auto">
          {loadingMeta || loading ? (
            <div className="px-4 py-8 text-center text-sm text-slate-500">
              Cargando estadísticas...
            </div>
          ) : !activeEquipo ? (
            <div className="px-4 py-8 text-center text-sm text-slate-500">
              No hay equipos registrados en esta categoría. Ve a{' '}
              <Link href="/equipos" className="font-semibold text-blue-700 underline">
                Equipos y Roster
              </Link>{' '}
              para crearlos.
            </div>
          ) : vista === 'ofensiva' ? (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">N°</th>
                  <th className="px-3 py-2.5">Nombre Jugador</th>
                  <th className="px-2 py-2.5 text-center">AL</th>
                  <th className="px-2 py-2.5 text-center">VB</th>
                  <th className="px-2 py-2.5 text-center">H</th>
                  <th className="px-2 py-2.5 text-center">2B</th>
                  <th className="px-2 py-2.5 text-center">3B</th>
                  <th className="px-2 py-2.5 text-center">HR</th>
                  <th className="px-2 py-2.5 text-center">K</th>
                  <th className="px-2 py-2.5 text-center">CA</th>
                  <th className="px-2 py-2.5 text-center">CI</th>
                  <th className="px-2 py-2.5 text-center">BR</th>
                  <th className="px-2 py-2.5 text-center">BB</th>
                  <th className="px-2 py-2.5 text-center">DB</th>
                  <th className="px-2 py-2.5 text-center">SF</th>
                  <th className="px-2 py-2.5 text-center">IN</th>
                  <th className="px-2 py-2.5 text-center">IJ</th>
                  <th className="px-2 py-2.5 text-center">PA</th>
                  <th className="px-3 py-2.5 text-center text-blue-700">AVG</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {teamPlayers.map((p) => (
                  <tr key={p.jugador.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 text-slate-500">{p.jugador.numero}</td>
                    <td className="px-3 py-2 font-semibold text-slate-900 whitespace-nowrap">
                      {p.jugador.nombre}
                    </td>
                    <td className="px-2 py-2 text-center font-medium">{p.al}</td>
                    <td className="px-2 py-2 text-center">{p.vb}</td>
                    <td className="px-2 py-2 text-center">{p.h}</td>
                    <td className="px-2 py-2 text-center">{p.dobles}</td>
                    <td className="px-2 py-2 text-center">{p.triples}</td>
                    <td className="px-2 py-2 text-center">{p.hr}</td>
                    <td className="px-2 py-2 text-center">{p.k}</td>
                    <td className="px-2 py-2 text-center">{p.ca}</td>
                    <td className="px-2 py-2 text-center">{p.ci}</td>
                    <td className="px-2 py-2 text-center">{p.br}</td>
                    <td className="px-2 py-2 text-center">{p.bb}</td>
                    <td className="px-2 py-2 text-center">{p.db}</td>
                    <td className="px-2 py-2 text-center">{p.sf}</td>
                    <td className="px-2 py-2 text-center">{p.in_interf}</td>
                    <td className="px-2 py-2 text-center">{outsToIp(p.ij_outs)}</td>
                    <td className="px-2 py-2 text-center">
                      {selectedJuegoId === 'total' ? '—' : paToCode(p.pa)}
                    </td>
                    <td className="px-3 py-2 text-center font-bold text-blue-700">
                      {formatAVG(p.avg)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-slate-300 bg-slate-100 font-bold text-slate-900">
                <tr>
                  <td className="px-3 py-2.5" colSpan={2}>
                    TOTALES COLECTIVO
                  </td>
                  <td className="px-2 py-2.5 text-center">{totals.al}</td>
                  <td className="px-2 py-2.5 text-center">{totals.vb}</td>
                  <td className="px-2 py-2.5 text-center">{totals.h}</td>
                  <td className="px-2 py-2.5 text-center">{totals.dobles}</td>
                  <td className="px-2 py-2.5 text-center">{totals.triples}</td>
                  <td className="px-2 py-2.5 text-center">{totals.hr}</td>
                  <td className="px-2 py-2.5 text-center">{totals.k}</td>
                  <td className="px-2 py-2.5 text-center">{totals.ca}</td>
                  <td className="px-2 py-2.5 text-center">{totals.ci}</td>
                  <td className="px-2 py-2.5 text-center">{totals.br}</td>
                  <td className="px-2 py-2.5 text-center">{totals.bb}</td>
                  <td className="px-2 py-2.5 text-center">{totals.db}</td>
                  <td className="px-2 py-2.5 text-center">{totals.sf}</td>
                  <td className="px-2 py-2.5 text-center">{totals.in_interf}</td>
                  <td className="px-2 py-2.5 text-center">{outsToIp(totals.ij_outs)}</td>
                  <td className="px-2 py-2.5 text-center">—</td>
                  <td className="px-3 py-2.5 text-center text-blue-800">{formatAVG(teamAvg)}</td>
                </tr>
              </tfoot>
            </table>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">N°</th>
                  <th className="px-3 py-2.5">Nombre Lanzador</th>
                  <th className="px-2 py-2.5 text-center">IP</th>
                  <th className="px-2 py-2.5 text-center">VB</th>
                  <th className="px-2 py-2.5 text-center">C</th>
                  <th className="px-2 py-2.5 text-center">CL</th>
                  <th className="px-2 py-2.5 text-center">H</th>
                  <th className="px-2 py-2.5 text-center">2B</th>
                  <th className="px-2 py-2.5 text-center">3B</th>
                  <th className="px-2 py-2.5 text-center">HR</th>
                  <th className="px-2 py-2.5 text-center">K</th>
                  <th className="px-2 py-2.5 text-center">BB</th>
                  <th className="px-2 py-2.5 text-center">DB</th>
                  <th className="px-2 py-2.5 text-center">W</th>
                  <th className="px-2 py-2.5 text-center">G</th>
                  <th className="px-2 py-2.5 text-center">P</th>
                  <th className="px-2 py-2.5 text-center">JS</th>
                  <th className="px-3 py-2.5 text-center text-emerald-700">EFEC.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {teamPlayers.map((p) => (
                  <tr key={p.jugador.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 text-slate-500">{p.jugador.numero}</td>
                    <td className="px-3 py-2 font-semibold text-slate-900 whitespace-nowrap">
                      {p.jugador.nombre}
                    </td>
                    <td className="px-2 py-2 text-center font-medium">{outsToIp(p.ip_outs)}</td>
                    <td className="px-2 py-2 text-center">{p.p_vb}</td>
                    <td className="px-2 py-2 text-center">{p.p_c}</td>
                    <td className="px-2 py-2 text-center">{p.p_cl}</td>
                    <td className="px-2 py-2 text-center">{p.p_h}</td>
                    <td className="px-2 py-2 text-center">{p.p_2b}</td>
                    <td className="px-2 py-2 text-center">{p.p_3b}</td>
                    <td className="px-2 py-2 text-center">{p.p_hr}</td>
                    <td className="px-2 py-2 text-center">{p.p_k}</td>
                    <td className="px-2 py-2 text-center">{p.p_bb}</td>
                    <td className="px-2 py-2 text-center">{p.p_db}</td>
                    <td className="px-2 py-2 text-center">{p.p_w}</td>
                    <td className="px-2 py-2 text-center">{p.p_g}</td>
                    <td className="px-2 py-2 text-center">{p.p_p}</td>
                    <td className="px-2 py-2 text-center">{p.p_js}</td>
                    <td className="px-3 py-2 text-center font-bold text-emerald-700">
                      {formatERA(p.era)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-slate-300 bg-slate-100 font-bold text-slate-900">
                <tr>
                  <td className="px-3 py-2.5" colSpan={2}>
                    TOTALES COLECTIVO
                  </td>
                  <td className="px-2 py-2.5 text-center">{outsToIp(totals.ip_outs)}</td>
                  <td className="px-2 py-2.5 text-center">{totals.p_vb}</td>
                  <td className="px-2 py-2.5 text-center">{totals.p_c}</td>
                  <td className="px-2 py-2.5 text-center">{totals.p_cl}</td>
                  <td className="px-2 py-2.5 text-center">{totals.p_h}</td>
                  <td className="px-2 py-2.5 text-center">{totals.p_2b}</td>
                  <td className="px-2 py-2.5 text-center">{totals.p_3b}</td>
                  <td className="px-2 py-2.5 text-center">{totals.p_hr}</td>
                  <td className="px-2 py-2.5 text-center">{totals.p_k}</td>
                  <td className="px-2 py-2.5 text-center">{totals.p_bb}</td>
                  <td className="px-2 py-2.5 text-center">{totals.p_db}</td>
                  <td className="px-2 py-2.5 text-center">{totals.p_w}</td>
                  <td className="px-2 py-2.5 text-center">{totals.p_g}</td>
                  <td className="px-2 py-2.5 text-center">{totals.p_p}</td>
                  <td className="px-2 py-2.5 text-center">{totals.p_js}</td>
                  <td className="px-3 py-2.5 text-center text-emerald-800">
                    {formatERA(teamEra)}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
