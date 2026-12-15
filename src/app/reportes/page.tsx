'use client';

import { useCallback, useEffect, useState } from 'react';
import { Users, Shield, Layers } from 'lucide-react';
import { isSupabaseConfigured, supabase, fetchAllPages } from '@/lib/supabase';
import type { Equipo, Jugador } from '@/lib/types';
import { useLeagueSelection } from '@/lib/useLeagueData';

export default function ReportesPage() {
  const { torneos, categorias, torneoId, setTorneoId, loadingMeta } = useLeagueSelection();
  const [equipos, setEquipos] = useState<Equipo[]>([]);
  const [jugadores, setJugadores] = useState<Jugador[]>([]);
  const [loading, setLoading] = useState(false);

  const loadReportData = useCallback(async () => {
    if (!isSupabaseConfigured || !torneoId) {
      setEquipos([]);
      setJugadores([]);
      return;
    }
    setLoading(true);
    const eqList = await fetchAllPages<Equipo>((from, to) =>
      supabase
        .from('equipos')
        .select('*')
        .eq('torneo_id', torneoId)
        .order('numero', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to)
    );

    setEquipos(eqList);

    if (eqList.length > 0) {
      const eqIds = eqList.map((e) => e.id);
      const jugList = await fetchAllPages<Jugador>((from, to) =>
        supabase
          .from('jugadores')
          .select('*')
          .in('equipo_id', eqIds)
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

  // Conteo de jugadores por equipo_id
  const jugadoresPorEquipo = new Map<string, number>();
  for (const j of jugadores) {
    jugadoresPorEquipo.set(j.equipo_id, (jugadoresPorEquipo.get(j.equipo_id) ?? 0) + 1);
  }

  // Agrupación por categoría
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Reportes de Equipos y Peloteros
          </h1>
          <p className="text-sm text-slate-500">
            Cantidad de peloteros por equipo, totales por categoría y total general de todas las
            categorías.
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

      {/* Tarjetas de totales generales */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm flex items-center gap-3">
          <div className="rounded-lg bg-blue-50 p-2.5 text-blue-700">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Total Equipos (Todas las Cat.)</div>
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
                <td className="px-4 py-3 text-center text-emerald-800">{totalGeneralPeloteros}</td>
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
    </div>
  );
}
