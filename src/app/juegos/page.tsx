'use client';

import { useState } from 'react';
import { Plus, Save, Trash2, Lock, Pencil } from 'lucide-react';
import Link from 'next/link';
import { LeagueSelectors } from '@/components/LeagueSelectors';
import { useAuth } from '@/context/AuthContext';
import { calcAL, ipToOuts, outsToIp, PA_OPTIONS, paToCode } from '@/lib/baseball';
import { supabase } from '@/lib/supabase';
import type { EstadisticaJuego, Juego, Jugador } from '@/lib/types';
import { useCategoryData, useLeagueSelection } from '@/lib/useLeagueData';

type EditableStat = Omit<EstadisticaJuego, 'id'> & {
  ij_str: string;
  ip_str: string;
};

function emptyStat(juegoId: string, equipoId: string, jugadorId: string): EditableStat {
  return {
    juego_id: juegoId,
    equipo_id: equipoId,
    jugador_id: jugadorId,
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
    p_part: 0,
    ij_str: '0.0',
    ip_str: '0.0',
  };
}

export default function JuegosPage() {
  const { isScorekeeper } = useAuth();
  const {
    torneos,
    categorias,
    torneoId,
    categoriaId,
    setTorneoId,
    setCategoriaId,
  } = useLeagueSelection();

  const { equipos, jugadores, juegos, stats, reload } = useCategoryData(torneoId, categoriaId);
  const equipoMap = new Map(equipos.map((e) => [e.id, e]));

  // Nuevo juego
  const [localId, setLocalId] = useState('');
  const [visId, setVisId] = useState('');
  const [fecha, setFecha] = useState(() => new Date().toISOString().slice(0, 10));
  const [semana, setSemana] = useState('1');

  // Juego seleccionado para Box Score
  const [activeJuegoId, setActiveJuegoId] = useState<string>('');
  const [tab, setTab] = useState<'ofensiva' | 'pitcheo'>('ofensiva');
  const [teamSide, setTeamSide] = useState<'local' | 'visitante'>('local');
  const [draftStats, setDraftStats] = useState<Record<string, EditableStat>>({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [boxMsg, setBoxMsg] = useState<{ text: string; isError?: boolean } | null>(null);
  const [editingMeta, setEditingMeta] = useState(false);
  const [editFecha, setEditFecha] = useState('');
  const [editSemana, setEditSemana] = useState('1');
  const [editNumJuego, setEditNumJuego] = useState('1');
  const [activeCell, setActiveCell] = useState<{ playerId: string; col: string } | null>(null);
  const [filterFecha, setFilterFecha] = useState<string>('');
  const [filterSemana, setFilterSemana] = useState<string>('');

  const semanasDisponibles = Array.from(
    new Set(juegos.map((j) => j.semana_calendario))
  ).sort((a, b) => a - b);

  const filteredJuegos = juegos.filter(
    (j) =>
      (!filterFecha || j.fecha === filterFecha) &&
      (!filterSemana || j.semana_calendario === Number(filterSemana))
  );

  const activeJuego =
    filteredJuegos.find((j) => j.id === activeJuegoId) || filteredJuegos[0] || null;

  const getGameSaveStatus = (j: Juego) => {
    const hasLocal = stats.some(
      (s) => s.juego_id === j.id && s.equipo_id === j.equipo_local_id
    );
    const hasVis = stats.some(
      (s) => s.juego_id === j.id && s.equipo_id === j.equipo_visitante_id
    );
    return {
      hasLocal,
      hasVis,
      complete: hasLocal && hasVis,
      partial: (hasLocal || hasVis) && !(hasLocal && hasVis),
    };
  };

  const openJuego = (j: Juego) => {
    setActiveJuegoId(j.id);
    setDraftStats({});
    setMsg('');
    setBoxMsg(null);
  };

  const getPlayerDraft = (jugador: Jugador, juego: Juego): EditableStat => {
    const key = `${juego.id}_${jugador.id}`;
    if (draftStats[key]) return draftStats[key];
    const existing = stats.find(
      (s) => s.juego_id === juego.id && s.jugador_id === jugador.id
    );
    if (existing) {
      return {
        ...existing,
        ij_str: outsToIp(existing.ij_outs),
        ip_str: outsToIp(existing.ip_outs),
      };
    }
    return emptyStat(juego.id, jugador.equipo_id, jugador.id);
  };

  const updateStatField = (
    jugador: Jugador,
    juego: Juego,
    field: keyof EditableStat,
    value: number | string
  ) => {
    const key = `${juego.id}_${jugador.id}`;
    const current = getPlayerDraft(jugador, juego);
    setDraftStats((prev) => ({
      ...prev,
      [key]: {
        ...current,
        [field]: value,
      },
    }));
  };

  const handleCreateJuego = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!localId || !visId || localId === visId) {
      setMsg('Selecciona dos equipos diferentes.');
      return;
    }
    setSaving(true);
    const nextNum =
      juegos.length > 0 ? Math.max(...juegos.map((j) => j.numero_juego)) + 1 : 1;
    const { data, error } = await supabase
      .from('juegos')
      .insert({
        torneo_id: torneoId,
        categoria_id: categoriaId,
        numero_juego: nextNum,
        fecha,
        semana_calendario: Number(semana) || 1,
        equipo_local_id: localId,
        equipo_visitante_id: visId,
        carreras_local: 0,
        carreras_visitante: 0,
        estado: 'finalizado',
      })
      .select()
      .single();
    setSaving(false);
    if (error) {
      setMsg(error.message);
      return;
    }
    if (data) setActiveJuegoId(data.id);
    setMsg('Juego registrado. Ahora puedes cargar las estadísticas de los peloteros.');
    await reload();
  };

  const handleDeleteJuego = async (id: string) => {
    if (!confirm('¿Eliminar este juego y todas sus estadísticas?')) return;
    await supabase.from('juegos').delete().eq('id', id);
    if (activeJuegoId === id) setActiveJuegoId('');
    setEditingMeta(false);
    await reload();
  };

  const startEditMeta = (j: Juego) => {
    setEditFecha(j.fecha);
    setEditSemana(String(j.semana_calendario));
    setEditNumJuego(String(j.numero_juego));
    setEditingMeta(true);
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeJuego) return;
    setSaving(true);
    const { error } = await supabase
      .from('juegos')
      .update({
        fecha: editFecha,
        semana_calendario: Number(editSemana) || 1,
        numero_juego: Number(editNumJuego) || 1,
      })
      .eq('id', activeJuego.id);
    setSaving(false);
    if (error) {
      setMsg(error.message);
      return;
    }
    setEditingMeta(false);
    setMsg('Datos del juego actualizados.');
    await reload();
  };

  const handleSaveBoxScore = async () => {
    if (!activeJuego) return;
    const teamId =
      teamSide === 'local' ? activeJuego.equipo_local_id : activeJuego.equipo_visitante_id;
    const roster = jugadores.filter((j) => j.equipo_id === teamId);
    if (roster.length === 0) {
      setBoxMsg({ text: 'Este equipo no tiene peloteros en su roster.', isError: true });
      return;
    }

    setSaving(true);
    setBoxMsg(null);
    const rowsToUpsert = roster.map((jug) => {
      const d = getPlayerDraft(jug, activeJuego);
      const { ij_str, ip_str, ...rest } = d;
      const clean = { ...rest } as Record<string, unknown>;
      delete clean.id;
      delete clean.created_at;
      return {
        ...clean,
        ij_outs: ipToOuts(ij_str),
        ip_outs: ipToOuts(ip_str),
      };
    });

    const { error } = await supabase
      .from('estadisticas_juego')
      .upsert(rowsToUpsert, { onConflict: 'juego_id,jugador_id' });

    setSaving(false);
    if (error) {
      setBoxMsg({ text: `Error al guardar: ${error.message}`, isError: true });
      return;
    }
    setDraftStats({});
    setBoxMsg({ text: 'Estadísticas del juego guardadas correctamente.' });
    await reload();
  };

  const currentTeamId = activeJuego
    ? teamSide === 'local'
      ? activeJuego.equipo_local_id
      : activeJuego.equipo_visitante_id
    : '';
  const currentRoster = jugadores.filter((j) => j.equipo_id === currentTeamId);
  const currentDrafts = activeJuego
    ? currentRoster.map((j) => getPlayerDraft(j, activeJuego))
    : [];
  const sumField = (key: keyof EditableStat) =>
    currentDrafts.reduce((acc, d) => acc + (Number(d[key]) || 0), 0);
  const totalGameAL = currentDrafts.reduce(
    (acc, d) => acc + calcAL(d.vb, d.bb, d.db, d.sf),
    0
  );
  const totalGameIJOuts = currentDrafts.reduce((acc, d) => acc + ipToOuts(d.ij_str), 0);
  const totalGameIPOuts = currentDrafts.reduce((acc, d) => acc + ipToOuts(d.ip_str), 0);

  const thClass = (col: string) =>
    activeCell?.col === col ? 'bg-blue-700 text-white' : '';

  const tdClass = (playerId: string, col: string) => {
    const sameRow = activeCell?.playerId === playerId;
    const sameCol = activeCell?.col === col;
    if (sameRow && sameCol) return 'bg-blue-100 ring-2 ring-inset ring-blue-500';
    if (sameRow || sameCol) return 'bg-blue-50/80';
    return '';
  };

  const numInput = (
    jug: Jugador,
    juego: Juego,
    field: keyof EditableStat,
    val: number
  ) =>
    isScorekeeper ? (
      <input
        type="number"
        min={0}
        value={val}
        onFocus={() => setActiveCell({ playerId: jug.id, col: field })}
        onChange={(e) => updateStatField(jug, juego, field, Math.max(0, Number(e.target.value)))}
        className="w-11 rounded border border-slate-300 bg-white px-1 py-1 text-center text-xs focus:border-blue-600 focus:outline-none"
      />
    ) : (
      <span>{val}</span>
    );

  const inningStepper = (
    jug: Jugador,
    juego: Juego,
    field: 'ij_str' | 'ip_str',
    val: string
  ) => {
    if (!isScorekeeper) return <span>{val}</span>;
    const step = (delta: number) => {
      setActiveCell({ playerId: jug.id, col: field });
      const nextOuts = Math.max(0, ipToOuts(val) + delta);
      updateStatField(jug, juego, field, outsToIp(nextOuts));
    };
    return (
      <div className="inline-flex items-center rounded border border-slate-300 bg-white">
        <button
          type="button"
          onClick={() => step(-1)}
          className="px-1.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          title="Disminuir 0.1 (1 out)"
        >
          −
        </button>
        <input
          type="text"
          value={val}
          onFocus={() => setActiveCell({ playerId: jug.id, col: field })}
          onChange={(e) => updateStatField(jug, juego, field, e.target.value)}
          className="w-10 border-x border-slate-200 px-0.5 py-1 text-center text-xs focus:outline-none"
          placeholder="0.0"
        />
        <button
          type="button"
          onClick={() => step(1)}
          className="px-1.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          title="Incrementar 0.1 (1 out)"
        >
          +
        </button>
      </div>
    );
  };

  const togglePitcherDecision = (
    jug: Jugador,
    juego: Juego,
    field: 'p_g' | 'p_p' | 'p_js',
    checked: boolean
  ) => {
    setActiveCell({ playerId: jug.id, col: field });
    const others: Array<'p_g' | 'p_p' | 'p_js'> = (
      ['p_g', 'p_p', 'p_js'] as const
    ).filter((f) => f !== field);
    setDraftStats((prev) => {
      const next = { ...prev };
      for (const p of currentRoster) {
        const key = `${juego.id}_${p.id}`;
        const base = next[key] || getPlayerDraft(p, juego);
        if (p.id === jug.id) {
          next[key] = {
            ...base,
            [field]: checked ? 1 : 0,
            ...(checked
              ? { [others[0]]: 0, [others[1]]: 0 }
              : {}),
          };
        } else if (checked && Number(base[field]) !== 0) {
          next[key] = {
            ...base,
            [field]: 0,
          };
        }
      }
      return next;
    });
  };

  const OFENSIVA_NUM_COLS: Array<{ key: keyof EditableStat; label: string }> = [
    { key: 'vb', label: 'VB' },
    { key: 'h', label: 'H' },
    { key: 'dobles', label: '2B' },
    { key: 'triples', label: '3B' },
    { key: 'hr', label: 'HR' },
    { key: 'k', label: 'K' },
    { key: 'ca', label: 'CA' },
    { key: 'ci', label: 'CI' },
    { key: 'br', label: 'BR' },
    { key: 'bb', label: 'BB' },
    { key: 'db', label: 'DB' },
    { key: 'sf', label: 'SF' },
    { key: 'in_interf', label: 'IN' },
  ];

  const PITCHEO_NUM_COLS: Array<{ key: keyof EditableStat; label: string }> = [
    { key: 'p_vb', label: 'VB' },
    { key: 'p_c', label: 'C' },
    { key: 'p_cl', label: 'CL' },
    { key: 'p_h', label: 'H' },
    { key: 'p_2b', label: '2B' },
    { key: 'p_3b', label: '3B' },
    { key: 'p_hr', label: 'HR' },
    { key: 'p_k', label: 'K' },
    { key: 'p_bb', label: 'BB' },
    { key: 'p_db', label: 'DB' },
    { key: 'p_w', label: 'W' },
    { key: 'p_g', label: 'G' },
    { key: 'p_p', label: 'P' },
    { key: 'p_js', label: 'JS' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Juegos y Planilla de Estadísticas</h1>
        <p className="text-sm text-slate-500">
          Registra resultados y estadísticas de ofensiva y pitcheo por jugador.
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

      {!isScorekeeper && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4" />
            <span>
              Modo solo lectura (celdas protegidas). Inicia sesión como anotador para cargar o
              modificar juegos.
            </span>
          </div>
          <Link href="/login" className="font-bold underline whitespace-nowrap">
            Iniciar sesión
          </Link>
        </div>
      )}

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      {/* Formulario nuevo juego (solo anotadores) */}
      {isScorekeeper && (
        <form
          onSubmit={handleCreateJuego}
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
        >
          <h2 className="text-sm font-bold uppercase text-slate-700">Registrar Nuevo Juego</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Equipo 1</label>
              <select
                value={localId}
                onChange={(e) => setLocalId(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              >
                <option value="">Seleccionar...</option>
                {equipos.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.numero}.- {e.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Vs. (Equipo 2)
              </label>
              <select
                value={visId}
                onChange={(e) => setVisId(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              >
                <option value="">Seleccionar...</option>
                {equipos.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.numero}.- {e.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Fecha</label>
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Sem. Cal.</label>
              <input
                type="number"
                min={1}
                value={semana}
                onChange={(e) => setSemana(e.target.value)}
                className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" />
              Crear Juego
            </button>
          </div>
        </form>
      )}

      <div className="space-y-6">
        {/* Lista de juegos (arriba para dar ancho completo a las estadísticas) */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold uppercase text-slate-700">
              Juegos ({filterFecha || filterSemana ? `${filteredJuegos.length} de ${juegos.length}` : juegos.length})
            </h2>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="flex items-center gap-1.5 text-slate-600">
                <span className="font-medium">Sem. Cal.:</span>
                <select
                  value={filterSemana}
                  onChange={(e) => setFilterSemana(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
                >
                  <option value="">Todas</option>
                  {semanasDisponibles.map((sem) => (
                    <option key={sem} value={sem}>
                      Semana {sem}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-1.5 text-slate-600">
                <span className="font-medium">Fecha:</span>
                <input
                  type="date"
                  value={filterFecha}
                  onChange={(e) => setFilterFecha(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs focus:border-blue-600 focus:outline-none"
                />
              </label>

              {(filterFecha || filterSemana) && (
                <button
                  type="button"
                  onClick={() => {
                    setFilterFecha('');
                    setFilterSemana('');
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Limpiar
                </button>
              )}
            </div>
          </div>

          {filteredJuegos.length === 0 ? (
            <div className="text-xs text-slate-400">
              {juegos.length === 0
                ? 'No hay juegos cargados.'
                : 'No hay juegos que coincidan con la fecha o semana seleccionada.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 max-h-[220px] overflow-y-auto">
              {filteredJuegos.map((j) => {
                const l = equipoMap.get(j.equipo_local_id);
                const v = equipoMap.get(j.equipo_visitante_id);
                const selected = activeJuego?.id === j.id;
                const st = getGameSaveStatus(j);
                const cardStyle = st.complete
                  ? selected
                    ? 'border-emerald-500 bg-emerald-50 ring-2 ring-blue-500'
                    : 'border-emerald-400 bg-emerald-50/80 hover:bg-emerald-50'
                  : selected
                  ? 'border-blue-400 bg-blue-50 ring-1 ring-blue-400'
                  : 'border-slate-200 hover:bg-slate-50';
                return (
                  <div
                    key={j.id}
                    onClick={() => openJuego(j)}
                    className={`rounded-lg border p-2.5 text-xs cursor-pointer transition ${cardStyle}`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                      <span>
                        Juego #{j.numero_juego} · {j.fecha} · Sem. {j.semana_calendario}
                      </span>
                      {isScorekeeper && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteJuego(j.id);
                          }}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="font-semibold text-slate-900">
                      {l?.nombre || 'Equipo 1'} vs {v?.nombre || 'Equipo 2'}
                    </div>
                    <div className="mt-1.5">
                      {st.complete ? (
                        <span className="inline-block rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          ✓ Completo (2/2)
                        </span>
                      ) : st.partial ? (
                        <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-300">
                          1/2 guardado
                        </span>
                      ) : (
                        <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                          Pendiente
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Box Score del juego seleccionado */}
        <div>
          {activeJuego ? (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-slate-900">
                      Juego #{activeJuego.numero_juego}:{' '}
                      {equipoMap.get(activeJuego.equipo_local_id)?.nombre} vs{' '}
                      {equipoMap.get(activeJuego.equipo_visitante_id)?.nombre}
                    </h2>
                    {isScorekeeper && !editingMeta && (
                      <button
                        type="button"
                        onClick={() => startEditMeta(activeJuego)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                        title="Editar fecha, semana o número de juego"
                      >
                        <Pencil className="h-3 w-3" />
                        Editar
                      </button>
                    )}
                  </div>
                  {editingMeta ? (
                    <form onSubmit={handleSaveMeta} className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <label className="text-slate-600">
                        N°:
                        <input
                          type="number"
                          min={1}
                          value={editNumJuego}
                          onChange={(e) => setEditNumJuego(e.target.value)}
                          className="ml-1 w-14 rounded border border-slate-300 bg-white px-1.5 py-1"
                        />
                      </label>
                      <label className="text-slate-600">
                        Fecha:
                        <input
                          type="date"
                          value={editFecha}
                          onChange={(e) => setEditFecha(e.target.value)}
                          className="ml-1 rounded border border-slate-300 bg-white px-1.5 py-1"
                        />
                      </label>
                      <label className="text-slate-600">
                        Sem:
                        <input
                          type="number"
                          min={1}
                          value={editSemana}
                          onChange={(e) => setEditSemana(e.target.value)}
                          className="ml-1 w-14 rounded border border-slate-300 bg-white px-1.5 py-1"
                        />
                      </label>
                      <button
                        type="submit"
                        disabled={saving}
                        className="rounded bg-blue-700 px-2.5 py-1 font-semibold text-white hover:bg-blue-800"
                      >
                        Guardar
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingMeta(false)}
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-slate-600 hover:bg-slate-100"
                      >
                        Cancelar
                      </button>
                    </form>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Fecha: {activeJuego.fecha} · Semana {activeJuego.semana_calendario}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setTeamSide('local')}
                      className={`rounded-md px-2.5 py-1 font-medium ${
                        teamSide === 'local' ? 'bg-blue-700 text-white' : 'text-slate-600'
                      }`}
                    >
                      {getGameSaveStatus(activeJuego).hasLocal ? '✓ ' : ''}
                      {equipoMap.get(activeJuego.equipo_local_id)?.nombre || 'Local'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTeamSide('visitante')}
                      className={`rounded-md px-2.5 py-1 font-medium ${
                        teamSide === 'visitante' ? 'bg-blue-700 text-white' : 'text-slate-600'
                      }`}
                    >
                      {getGameSaveStatus(activeJuego).hasVis ? '✓ ' : ''}
                      {equipoMap.get(activeJuego.equipo_visitante_id)?.nombre || 'Visitante'}
                    </button>
                  </div>

                  <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setTab('ofensiva')}
                      className={`rounded-md px-2.5 py-1 font-medium ${
                        tab === 'ofensiva' ? 'bg-slate-800 text-white' : 'text-slate-600'
                      }`}
                    >
                      Ofensiva
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('pitcheo')}
                      className={`rounded-md px-2.5 py-1 font-medium ${
                        tab === 'pitcheo' ? 'bg-slate-800 text-white' : 'text-slate-600'
                      }`}
                    >
                      Pitcheo
                    </button>
                  </div>

                  {isScorekeeper && (
                    <button
                      type="button"
                      onClick={handleSaveBoxScore}
                      disabled={saving}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Guardar
                    </button>
                  )}
                </div>
              </div>

              {boxMsg && (
                <div
                  className={`border-b px-4 py-2 text-xs font-medium ${
                    boxMsg.isError
                      ? 'border-rose-200 bg-rose-50 text-rose-800'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  }`}
                >
                  {boxMsg.text}
                </div>
              )}

              <div className="overflow-x-auto">
                {tab === 'ofensiva' ? (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-600">
                      <tr>
                        <th className="px-3 py-2">Jugador</th>
                        <th className={`px-1.5 py-2 text-center ${thClass('al')}`}>AL</th>
                        {OFENSIVA_NUM_COLS.map((c) => (
                          <th key={c.key} className={`px-1.5 py-2 text-center transition-colors ${thClass(c.key)}`}>
                            {c.label}
                          </th>
                        ))}
                        <th className={`px-1.5 py-2 text-center transition-colors ${thClass('ij_str')}`}>IJ</th>
                        <th className={`px-1.5 py-2 text-center transition-colors ${thClass('pa')}`}>PA</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {currentRoster.length === 0 ? (
                        <tr>
                          <td colSpan={17} className="px-4 py-6 text-center text-slate-500">
                            Este equipo no tiene peloteros en su roster.
                          </td>
                        </tr>
                      ) : (
                        currentRoster.map((jug) => {
                          const d = getPlayerDraft(jug, activeJuego);
                          const al = calcAL(d.vb, d.bb, d.db, d.sf);
                          const rowActive = activeCell?.playerId === jug.id;
                          return (
                            <tr key={jug.id} className={rowActive ? 'bg-blue-50/60' : 'hover:bg-slate-50'}>
                              <td
                                className={`px-3 py-2 font-semibold whitespace-nowrap transition-colors ${
                                  rowActive ? 'bg-blue-100 text-blue-950' : 'text-slate-900'
                                }`}
                              >
                                {jug.numero}. {jug.nombre}
                              </td>
                              <td className={`px-1.5 py-2 text-center font-bold text-blue-700 ${tdClass(jug.id, 'al')}`}>
                                {al}
                              </td>
                              {OFENSIVA_NUM_COLS.map((c) => (
                                <td
                                  key={c.key}
                                  className={`px-1 py-1.5 text-center transition-colors ${tdClass(jug.id, c.key)}`}
                                >
                                  {numInput(jug, activeJuego, c.key, Number(d[c.key]) || 0)}
                                </td>
                              ))}
                              <td className={`px-1 py-1.5 text-center transition-colors ${tdClass(jug.id, 'ij_str')}`}>
                                {inningStepper(jug, activeJuego, 'ij_str', d.ij_str)}
                              </td>
                              <td className={`px-1 py-1.5 text-center transition-colors ${tdClass(jug.id, 'pa')}`}>
                                {isScorekeeper ? (
                                  <select
                                    value={d.pa}
                                    onFocus={() => setActiveCell({ playerId: jug.id, col: 'pa' })}
                                    onChange={(e) =>
                                      updateStatField(jug, activeJuego, 'pa', Number(e.target.value))
                                    }
                                    className="rounded border border-slate-300 bg-white px-1 py-1 text-xs focus:border-blue-600 focus:outline-none"
                                  >
                                    {PA_OPTIONS.map((opt) => (
                                      <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  paToCode(d.pa)
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    {currentRoster.length > 0 && (
                      <tfoot className="border-t-2 border-slate-300 bg-slate-100 font-bold text-slate-900">
                        <tr>
                          <td className="px-3 py-2.5">TOTAL COLECTIVO</td>
                          <td className="px-1.5 py-2.5 text-center text-blue-800">{totalGameAL}</td>
                          {OFENSIVA_NUM_COLS.map((c) => (
                            <td key={c.key} className="px-1.5 py-2.5 text-center">
                              {sumField(c.key)}
                            </td>
                          ))}
                          <td className="px-1.5 py-2.5 text-center">{outsToIp(totalGameIJOuts)}</td>
                          <td className="px-1.5 py-2.5 text-center">—</td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-600">
                      <tr>
                        <th className="px-3 py-2">Lanzador</th>
                        <th className={`px-1.5 py-2 text-center transition-colors ${thClass('ip_str')}`}>IP</th>
                        {PITCHEO_NUM_COLS.map((c) => (
                          <th key={c.key} className={`px-1.5 py-2 text-center transition-colors ${thClass(c.key)}`}>
                            {c.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {currentRoster.length === 0 ? (
                        <tr>
                          <td colSpan={16} className="px-4 py-6 text-center text-slate-500">
                            Este equipo no tiene peloteros en su roster.
                          </td>
                        </tr>
                      ) : (
                        currentRoster.map((jug) => {
                          const d = getPlayerDraft(jug, activeJuego);
                          const rowActive = activeCell?.playerId === jug.id;
                          return (
                            <tr key={jug.id} className={rowActive ? 'bg-blue-50/60' : 'hover:bg-slate-50'}>
                              <td
                                className={`px-3 py-2 font-semibold whitespace-nowrap transition-colors ${
                                  rowActive ? 'bg-blue-100 text-blue-950' : 'text-slate-900'
                                }`}
                              >
                                {jug.numero}. {jug.nombre}
                              </td>
                              <td className={`px-1 py-1.5 text-center transition-colors ${tdClass(jug.id, 'ip_str')}`}>
                                {inningStepper(jug, activeJuego, 'ip_str', d.ip_str)}
                              </td>
                              {PITCHEO_NUM_COLS.map((c) => {
                                const isDecision =
                                  c.key === 'p_g' || c.key === 'p_p' || c.key === 'p_js';
                                const checked = Number(d[c.key]) > 0;
                                const titleMap: Record<string, string> = {
                                  p_g: 'Juego Ganado (1 por juego)',
                                  p_p: 'Juego Perdido (1 por juego)',
                                  p_js: 'Juego Salvado (1 por juego)',
                                };
                                return (
                                  <td
                                    key={c.key}
                                    className={`px-1 py-1.5 text-center transition-colors ${tdClass(jug.id, c.key)}`}
                                  >
                                    {isDecision ? (
                                      isScorekeeper ? (
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onFocus={() => setActiveCell({ playerId: jug.id, col: c.key })}
                                          onChange={(e) =>
                                            togglePitcherDecision(
                                              jug,
                                              activeJuego,
                                              c.key as 'p_g' | 'p_p' | 'p_js',
                                              e.target.checked
                                            )
                                          }
                                          className="h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-700 focus:ring-blue-500"
                                          title={titleMap[c.key]}
                                        />
                                      ) : (
                                        <span>{checked ? '✓' : '0'}</span>
                                      )
                                    ) : (
                                      numInput(jug, activeJuego, c.key, Number(d[c.key]) || 0)
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    {currentRoster.length > 0 && (
                      <tfoot className="border-t-2 border-slate-300 bg-slate-100 font-bold text-slate-900">
                        <tr>
                          <td className="px-3 py-2.5">TOTAL COLECTIVO</td>
                          <td className="px-1.5 py-2.5 text-center text-emerald-800">
                            {outsToIp(totalGameIPOuts)}
                          </td>
                          {PITCHEO_NUM_COLS.map((c) => (
                            <td key={c.key} className="px-1.5 py-2.5 text-center">
                              {sumField(c.key)}
                            </td>
                          ))}
                        </tr>
                      </tfoot>
                    )}
                  </table>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Selecciona un juego de la lista o crea uno nuevo para ver/cargar el box score.
            </div>
          )}
        </div>

        {/* Leyenda de abreviaturas */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 mb-3">
            Leyenda de Abreviaturas
          </h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs text-slate-600">
            <div>
              <div className="font-bold text-blue-800 mb-1.5">Ofensiva</div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                <span><strong>AL:</strong> Apariciones Legales</span>
                <span><strong>VB:</strong> Veces al Bate</span>
                <span><strong>H:</strong> Hit</span>
                <span><strong>2B:</strong> Dobles</span>
                <span><strong>3B:</strong> Triples</span>
                <span><strong>HR:</strong> Home Run</span>
                <span><strong>K:</strong> Ponche</span>
                <span><strong>CA:</strong> Carreras Anotadas</span>
                <span><strong>CI:</strong> Carreras Impulsadas</span>
                <span><strong>BR:</strong> Bases Robadas</span>
                <span><strong>BB:</strong> Bases por Bolas</span>
                <span><strong>DB:</strong> DesBall</span>
                <span><strong>SF:</strong> Sacrificio</span>
                <span><strong>IN:</strong> Interferencia</span>
                <span className="col-span-2">
                  <strong>IJ:</strong> Inning Jugados (colocar siempre un entero y un decimal, ej. <code>2.2</code>)
                </span>
                <span className="col-span-2">
                  <strong>PA:</strong> Participación (<code>A</code>: Ausente, <code>BD</code>: Bateador Designado, <code>R</code>: Retirado)
                </span>
              </div>
            </div>
            <div>
              <div className="font-bold text-emerald-800 mb-1.5">Pitcheo</div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                <span><strong>IP:</strong> Inning Lanzados (ej. <code>2.1</code>)</span>
                <span><strong>VB:</strong> Veces al Bate</span>
                <span><strong>C:</strong> Carreras Permitidas</span>
                <span><strong>CL:</strong> Carreras Limpias</span>
                <span><strong>H:</strong> Hit Permitidos</span>
                <span><strong>2B:</strong> Dobles Permitidos</span>
                <span><strong>3B:</strong> Triples Permitidos</span>
                <span><strong>HR:</strong> Home Run Permitidos</span>
                <span><strong>K:</strong> Ponches Propinados</span>
                <span><strong>BB:</strong> Bases por Bolas</span>
                <span><strong>DB:</strong> DesBall</span>
                <span><strong>W:</strong> Balk</span>
                <span><strong>G:</strong> Juego Ganado</span>
                <span><strong>P:</strong> Juego Perdido</span>
                <span><strong>JS:</strong> Juego Salvado</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
