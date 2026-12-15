'use client';

import type { Categoria, Torneo } from '@/lib/types';

interface LeagueSelectorsProps {
  torneos: Torneo[];
  categorias: Categoria[];
  torneoId: string;
  categoriaId: string;
  onTorneoChange: (id: string) => void;
  onCategoriaChange: (id: string) => void;
}

export function LeagueSelectors({
  torneos,
  categorias,
  torneoId,
  categoriaId,
  onTorneoChange,
  onCategoriaChange,
}: LeagueSelectorsProps) {
  const cat = categorias.find((c) => c.id === categoriaId);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1">
            Torneo / Liga
          </label>
          <select
            value={torneoId}
            onChange={(e) => onTorneoChange(e.target.value)}
            className="w-full sm:w-56 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            {torneos.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nombre} {t.temporada ? `(${t.temporada})` : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1">
            Categoría
          </label>
          <select
            value={categoriaId}
            onChange={(e) => onCategoriaChange(e.target.value)}
            className="w-full sm:w-72 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </div>
      </div>

      {cat && (
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
            Innings: <strong>{cat.innings_categoria}</strong>
          </span>
          <span className="rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
            Min. Turnos (AL): <strong>{cat.turnos_estadisticas}</strong>
          </span>
          <span className="rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
            Min. Innings (IP): <strong>{cat.innings_estadisticas}</strong>
          </span>
          <span className="rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
            Juego Legal: <strong>{cat.juego_legal}</strong>
          </span>
        </div>
      )}
    </div>
  );
}
