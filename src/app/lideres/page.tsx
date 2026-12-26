'use client';

import { useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import * as XLSX from 'xlsx';
import { LeagueSelectors } from '@/components/LeagueSelectors';
import { aggregatePlayerStats, formatAVG, formatERA, outsToIp } from '@/lib/baseball';
import { useCategorySummary, useLeagueSelection } from '@/lib/useLeagueData';

const LIMIT_OPTIONS = [15, 20, 25, 30, 35, 40, 45, 50];

export default function LideresPage() {
  const {
    torneos,
    categorias,
    torneoId,
    categoriaId,
    setTorneoId,
    setCategoriaId,
  } = useLeagueSelection();

  const { equipos, jugadores, stats, loading } = useCategorySummary(torneoId, categoriaId);
  const categoria = categorias.find((c) => c.id === categoriaId);
  const torneo = torneos.find((t) => t.id === torneoId);
  const [mostrarTodos, setMostrarTodos] = useState(false);
  const [limite, setLimite] = useState<number>(15);

  const playerStats = categoria
    ? aggregatePlayerStats(jugadores, equipos, stats, categoria)
    : [];

  const minAL = categoria?.turnos_estadisticas ?? 0;
  const minIPOuts = Math.round((categoria?.innings_estadisticas ?? 0) * 3);

  const topBateo = playerStats
    .filter((p) => (mostrarTodos ? p.vb > 0 : p.al >= minAL && p.vb > 0))
    .sort((a, b) => b.avg - a.avg || b.h - a.h)
    .slice(0, limite);

  const topPitcheo = playerStats
    .filter((p) => (mostrarTodos ? p.ip_outs > 0 : p.ip_outs >= minIPOuts && p.ip_outs > 0))
    .sort((a, b) => (a.era ?? 999) - (b.era ?? 999) || b.ip_outs - a.ip_outs)
    .slice(0, limite);

  const deptOfensivos: Array<{
    label: string;
    fn: (p: (typeof playerStats)[0]) => number;
    onlyQual?: boolean;
  }> = [
    { label: 'Hits (H)', fn: (p) => p.h },
    { label: 'Dobles (2B)', fn: (p) => p.dobles },
    { label: 'Triples (3B)', fn: (p) => p.triples },
    { label: 'Jonrones (HR)', fn: (p) => p.hr },
    { label: 'Carreras Anotadas (CA)', fn: (p) => p.ca },
    { label: 'Carreras Impulsadas (CI)', fn: (p) => p.ci },
    { label: 'Bases Robadas (BR)', fn: (p) => p.br },
    { label: 'Slugging (SLG)', fn: (p) => Math.round(p.slg), onlyQual: true },
  ];

  const deptPitcheo: Array<{
    label: string;
    fn: (p: (typeof playerStats)[0]) => number;
    onlyQual?: boolean;
  }> = [
    { label: 'Juegos Ganados (JG)', fn: (p) => p.p_g },
    { label: 'Ponches (K)', fn: (p) => p.p_k },
    { label: 'Juegos Salvados (JS)', fn: (p) => p.p_js },
  ];

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();
    const catName = categoria?.nombre || 'Categoria';
    const torneoName = torneo ? `${torneo.nombre} (${torneo.temporada})` : '';

    // Hoja 1: Top Average y Efectividad
    const aoaAveEfec: (string | number)[][] = [
      [`LÍDERES DE AVERAGE Y EFECTIVIDAD - TOP ${limite}`],
      [`Torneo: ${torneoName}`, `Categoría: ${catName}`, mostrarTodos ? 'Sin filtro de mínimo' : `Mín. ${minAL} AL / ${categoria?.innings_estadisticas ?? 0} IP`],
      [],
      ['OFENSIVA - MEJORES AVERAGE', '', '', '', '', '', '', 'PITCHEO - MEJORES EFECTIVIDAD'],
      ['N°', 'Jugador', 'AL', 'VB', 'H', 'AVE', 'Equipo', '', 'N°', 'Jugador', 'IP', 'CL', 'K', 'EFEC.', 'Equipo'],
    ];

    const maxRows = Math.max(topBateo.length, topPitcheo.length);
    for (let i = 0; i < maxRows; i++) {
      const b = topBateo[i];
      const p = topPitcheo[i];
      aoaAveEfec.push([
        b ? i + 1 : '',
        b ? b.jugador.nombre : '',
        b ? b.al : '',
        b ? b.vb : '',
        b ? b.h : '',
        b ? formatAVG(b.avg) : '',
        b ? `${b.equipo.numero}.- ${b.equipo.nombre}` : '',
        '',
        p ? i + 1 : '',
        p ? p.jugador.nombre : '',
        p ? outsToIp(p.ip_outs) : '',
        p ? p.p_cl : '',
        p ? p.p_k : '',
        p ? formatERA(p.era) : '',
        p ? `${p.equipo.numero}.- ${p.equipo.nombre}` : '',
      ]);
    }
    const ws1 = XLSX.utils.aoa_to_sheet(aoaAveEfec);
    XLSX.utils.book_append_sheet(wb, ws1, 'AVE y EFEC');

    // Función auxiliar para construir hojas de departamentos
    const buildDeptSheet = (
      title: string,
      depts: typeof deptOfensivos
    ) => {
      const rows: (string | number)[][] = [
        [`${title} - TOP ${limite}`],
        [`Torneo: ${torneoName}`, `Categoría: ${catName}`],
        [],
      ];
      for (const dep of depts) {
        const list = playerStats
          .filter((p) => (!dep.onlyQual || mostrarTodos || p.al >= minAL) && dep.fn(p) > 0)
          .sort((a, b) => dep.fn(b) - dep.fn(a))
          .slice(0, limite);
        rows.push([dep.label.toUpperCase()]);
        rows.push(['N°', 'Jugador', 'Equipo', 'Total']);
        if (list.length === 0) {
          rows.push(['', 'Sin registros', '', '']);
        } else {
          list.forEach((p, idx) => {
            rows.push([
              idx + 1,
              p.jugador.nombre,
              `${p.equipo.numero}.- ${p.equipo.nombre}`,
              dep.fn(p),
            ]);
          });
        }
        rows.push([]);
      }
      return XLSX.utils.aoa_to_sheet(rows);
    };

    XLSX.utils.book_append_sheet(
      wb,
      buildDeptSheet('LÍDERES POR DEPARTAMENTO (OFENSIVA)', deptOfensivos),
      'Ofensiva Dept'
    );
    XLSX.utils.book_append_sheet(
      wb,
      buildDeptSheet('LÍDERES POR DEPARTAMENTO (PITCHEO)', deptPitcheo),
      'Pitcheo Dept'
    );

    const safeCat = catName.replace(/[^a-zA-Z0-9_-]+/g, '_');
    XLSX.writeFile(wb, `Lideres_${safeCat}_Top${limite}.xlsx`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Líderes de la Categoría</h1>
          <p className="text-sm text-slate-500">
            Los {limite} mejores en Average y Efectividad aplicando los mínimos oficiales de la
            categoría.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={mostrarTodos}
              onChange={(e) => setMostrarTodos(e.target.checked)}
              className="rounded border-slate-300"
            />
            Sin filtro de mínimo
          </label>

          <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">
            <span>Cantidad:</span>
            <select
              value={limite}
              onChange={(e) => setLimite(Number(e.target.value))}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {LIMIT_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  Top {n}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={loading || playerStats.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Exportar a Excel
          </button>
        </div>
      </div>

      <LeagueSelectors
        torneos={torneos}
        categorias={categorias}
        torneoId={torneoId}
        categoriaId={categoriaId}
        onTorneoChange={setTorneoId}
        onCategoriaChange={setCategoriaId}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Top Average */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 bg-blue-50 px-4 py-3 flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase text-blue-900">
              Ofensiva — {limite} Mejores Average
            </h2>
            <span className="text-xs font-medium text-blue-700">
              {mostrarTodos ? 'Sin mínimo' : `Mín. ${minAL} AL`}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 w-10">N°</th>
                  <th className="px-3 py-2.5">Jugador</th>
                  <th className="px-2 py-2.5 text-center">AL</th>
                  <th className="px-2 py-2.5 text-center">VB</th>
                  <th className="px-2 py-2.5 text-center">H</th>
                  <th className="px-2 py-2.5 text-center">AVE</th>
                  <th className="px-3 py-2.5">Equipo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                      Calculando líderes...
                    </td>
                  </tr>
                ) : topBateo.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                      Sin jugadores que cumplan el criterio todavía.
                    </td>
                  </tr>
                ) : (
                  topBateo.map((p, idx) => (
                    <tr key={p.jugador.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-bold text-slate-700">{idx + 1}</td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">
                        {p.jugador.nombre}
                      </td>
                      <td className="px-2 py-2.5 text-center text-slate-600">{p.al}</td>
                      <td className="px-2 py-2.5 text-center text-slate-600">{p.vb}</td>
                      <td className="px-2 py-2.5 text-center text-slate-600">{p.h}</td>
                      <td className="px-2 py-2.5 text-center font-bold text-blue-700">
                        {formatAVG(p.avg)}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {p.equipo.numero}.- {p.equipo.nombre}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Top Efectividad */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 bg-emerald-50 px-4 py-3 flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase text-emerald-900">
              Pitcheo — {limite} Mejores Efectividad
            </h2>
            <span className="text-xs font-medium text-emerald-700">
              {mostrarTodos ? 'Sin mínimo' : `Mín. ${categoria?.innings_estadisticas ?? 0} IP`}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 w-10">N°</th>
                  <th className="px-3 py-2.5">Jugador</th>
                  <th className="px-2 py-2.5 text-center">IP</th>
                  <th className="px-2 py-2.5 text-center">CL</th>
                  <th className="px-2 py-2.5 text-center">K</th>
                  <th className="px-2 py-2.5 text-center">EFEC.</th>
                  <th className="px-3 py-2.5">Equipo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                      Calculando líderes...
                    </td>
                  </tr>
                ) : topPitcheo.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                      Sin lanzadores que cumplan el criterio todavía.
                    </td>
                  </tr>
                ) : (
                  topPitcheo.map((p, idx) => (
                    <tr key={p.jugador.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-bold text-slate-700">{idx + 1}</td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">
                        {p.jugador.nombre}
                      </td>
                      <td className="px-2 py-2.5 text-center text-slate-600">
                        {outsToIp(p.ip_outs)}
                      </td>
                      <td className="px-2 py-2.5 text-center text-slate-600">{p.p_cl}</td>
                      <td className="px-2 py-2.5 text-center text-slate-600">{p.p_k}</td>
                      <td className="px-2 py-2.5 text-center font-bold text-emerald-700">
                        {formatERA(p.era)}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {p.equipo.numero}.- {p.equipo.nombre}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Líderes por departamento */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">
          Líderes por Departamento (Top {limite})
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[...deptOfensivos, ...deptPitcheo].map((dep) => {
            const list = playerStats
              .filter((p) => (!dep.onlyQual || mostrarTodos || p.al >= minAL) && dep.fn(p) > 0)
              .sort((a, b) => dep.fn(b) - dep.fn(a))
              .slice(0, limite);
            return (
              <div
                key={dep.label}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="text-xs font-bold uppercase tracking-wide text-slate-600 mb-2.5 border-b border-slate-100 pb-2">
                  {dep.label}
                </div>
                {list.length === 0 ? (
                  <div className="text-xs text-slate-400">Sin registros</div>
                ) : (
                  <ul className="space-y-1.5 text-xs sm:text-sm max-h-72 overflow-y-auto pr-1">
                    {list.map((p, i) => (
                      <li key={p.jugador.id} className="flex items-center justify-between gap-3">
                        <span className="text-slate-800">
                          <strong>{i + 1}.</strong> {p.jugador.nombre}{' '}
                          <span className="text-slate-500">({p.equipo.numero}.- {p.equipo.nombre})</span>
                        </span>
                        <span className="font-bold text-blue-700 shrink-0">{dep.fn(p)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
