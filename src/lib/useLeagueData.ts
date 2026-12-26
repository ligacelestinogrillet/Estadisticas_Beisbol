'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured, fetchAllPages } from './supabase';
import type { Categoria, Equipo, EstadisticaJuego, Juego, Jugador, Torneo } from './types';

export function useLeagueSelection() {
  const [torneos, setTorneos] = useState<Torneo[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [torneoId, setTorneoId] = useState<string>('');
  const [categoriaId, setCategoriaId] = useState<string>('');
  const [loadingMeta, setLoadingMeta] = useState(true);

  const loadMeta = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoadingMeta(false);
      return;
    }
    setLoadingMeta(true);
    const [{ data: tData }, { data: cData }] = await Promise.all([
      supabase.from('torneos').select('*').order('created_at', { ascending: false }),
      supabase.from('categorias').select('*').order('orden', { ascending: true }),
    ]);
    const tList = (tData as Torneo[]) || [];
    const cList = (cData as Categoria[]) || [];
    setTorneos(tList);
    setCategorias(cList);
    setTorneoId((prev) => prev || tList.find((t) => t.activo)?.id || tList[0]?.id || '');
    setCategoriaId((prev) => prev || cList[0]?.id || '');
    setLoadingMeta(false);
  }, []);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  return {
    torneos,
    categorias,
    torneoId,
    categoriaId,
    setTorneoId,
    setCategoriaId,
    loadingMeta,
    reloadMeta: loadMeta,
  };
}

async function fetchStatsInChunks(ids: string[]): Promise<EstadisticaJuego[]> {
  const chunkSize = 50;
  const allStats: EstadisticaJuego[] = [];
  for (let i = 0; i < ids.length; i += chunkSize) {
    const chunk = ids.slice(i, i + chunkSize);
    const rows = await fetchAllPages<EstadisticaJuego>((from, to) =>
      supabase
        .from('estadisticas_juego')
        .select('*')
        .in('juego_id', chunk)
        .order('id', { ascending: true })
        .range(from, to)
    );
    allStats.push(...rows);
  }
  return allStats;
}

export function useCategoryData(torneoId: string, categoriaId: string) {
  const [equipos, setEquipos] = useState<Equipo[]>([]);
  const [jugadores, setJugadores] = useState<Jugador[]>([]);
  const [juegos, setJuegos] = useState<Juego[]>([]);
  const [stats, setStats] = useState<EstadisticaJuego[]>([]);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (!isSupabaseConfigured || !torneoId || !categoriaId) {
      setEquipos([]);
      setJugadores([]);
      setJuegos([]);
      setStats([]);
      return;
    }
    setLoading(true);
    const [{ data: eqData }, { data: jgData }] = await Promise.all([
      supabase
        .from('equipos')
        .select('*')
        .eq('torneo_id', torneoId)
        .eq('categoria_id', categoriaId)
        .order('numero', { ascending: true }),
      supabase
        .from('juegos')
        .select('*')
        .eq('torneo_id', torneoId)
        .eq('categoria_id', categoriaId)
        .order('fecha', { ascending: false })
        .order('numero_juego', { ascending: false }),
    ]);

    const eqList = (eqData as Equipo[]) || [];
    const jgList = (jgData as Juego[]) || [];
    setEquipos(eqList);
    setJuegos(jgList);

    const eqIds = eqList.map((e) => e.id);
    const jgIds = jgList.map((j) => j.id);

    const [jugList, stList] = await Promise.all([
      eqIds.length > 0
        ? fetchAllPages<Jugador>((from, to) =>
            supabase
              .from('jugadores')
              .select('*')
              .in('equipo_id', eqIds)
              .order('numero', { ascending: true })
              .order('id', { ascending: true })
              .range(from, to)
          )
        : Promise.resolve([]),
      jgIds.length > 0 ? fetchStatsInChunks(jgIds) : Promise.resolve([]),
    ]);

    setJugadores(jugList);
    setStats(stList);
    setLoading(false);
  }, [torneoId, categoriaId]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { equipos, jugadores, juegos, stats, loading, reload };
}

/**
 * Versión optimizada para Estadísticas, Líderes y Equipos:
 * Usa las funciones RPC de PostgreSQL (get_categoria_player_totals y get_juegos_estado)
 * para ahorrar >90% de egresos/ancho de banda. Si aún no se ejecutó el SQL,
 * hace fallback automático a fetchStatsInChunks.
 */
export function useCategorySummary(torneoId: string, categoriaId: string) {
  const [equipos, setEquipos] = useState<Equipo[]>([]);
  const [jugadores, setJugadores] = useState<Jugador[]>([]);
  const [juegos, setJuegos] = useState<Juego[]>([]);
  const [stats, setStats] = useState<EstadisticaJuego[]>([]);
  const [gamesCountByTeam, setGamesCountByTeam] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (!isSupabaseConfigured || !torneoId || !categoriaId) {
      setEquipos([]);
      setJugadores([]);
      setJuegos([]);
      setStats([]);
      setGamesCountByTeam(new Map());
      return;
    }
    setLoading(true);
    const [{ data: eqData }, { data: jgData }] = await Promise.all([
      supabase
        .from('equipos')
        .select('*')
        .eq('torneo_id', torneoId)
        .eq('categoria_id', categoriaId)
        .order('numero', { ascending: true }),
      supabase
        .from('juegos')
        .select('*')
        .eq('torneo_id', torneoId)
        .eq('categoria_id', categoriaId)
        .order('fecha', { ascending: false })
        .order('numero_juego', { ascending: false }),
    ]);

    const eqList = (eqData as Equipo[]) || [];
    const jgList = (jgData as Juego[]) || [];
    setEquipos(eqList);
    setJuegos(jgList);

    const eqIds = eqList.map((e) => e.id);
    const jgIds = jgList.map((j) => j.id);

    const [jugList, totalsRes, estadoRes] = await Promise.all([
      eqIds.length > 0
        ? fetchAllPages<Jugador>((from, to) =>
            supabase
              .from('jugadores')
              .select('*')
              .in('equipo_id', eqIds)
              .order('numero', { ascending: true })
              .order('id', { ascending: true })
              .range(from, to)
          )
        : Promise.resolve([]),
      supabase.rpc('get_categoria_player_totals', {
        p_torneo_id: torneoId,
        p_categoria_id: categoriaId,
      }),
      supabase.rpc('get_juegos_estado', {
        p_torneo_id: torneoId,
        p_categoria_id: categoriaId,
      }),
    ]);

    setJugadores(jugList);

    if (!totalsRes.error && !estadoRes.error && totalsRes.data && estadoRes.data) {
      const rpcRows = totalsRes.data as Array<
        Omit<EstadisticaJuego, 'juego_id'> & { juegos_jugados: number }
      >;
      setStats(
        rpcRows.map((r) => ({
          ...r,
          juego_id: r.jugador_id,
          vb: Number(r.vb) || 0,
          h: Number(r.h) || 0,
          dobles: Number(r.dobles) || 0,
          triples: Number(r.triples) || 0,
          hr: Number(r.hr) || 0,
          k: Number(r.k) || 0,
          ca: Number(r.ca) || 0,
          ci: Number(r.ci) || 0,
          br: Number(r.br) || 0,
          bb: Number(r.bb) || 0,
          db: Number(r.db) || 0,
          sf: Number(r.sf) || 0,
          in_interf: Number(r.in_interf) || 0,
          ij_outs: Number(r.ij_outs) || 0,
          pa: Number(r.pa) || 0,
          ip_outs: Number(r.ip_outs) || 0,
          p_vb: Number(r.p_vb) || 0,
          p_c: Number(r.p_c) || 0,
          p_cl: Number(r.p_cl) || 0,
          p_h: Number(r.p_h) || 0,
          p_2b: Number(r.p_2b) || 0,
          p_3b: Number(r.p_3b) || 0,
          p_hr: Number(r.p_hr) || 0,
          p_k: Number(r.p_k) || 0,
          p_bb: Number(r.p_bb) || 0,
          p_db: Number(r.p_db) || 0,
          p_w: Number(r.p_w) || 0,
          p_g: Number(r.p_g) || 0,
          p_p: Number(r.p_p) || 0,
          p_e: Number(r.p_e) || 0,
          p_js: Number(r.p_js) || 0,
          p_part: Number(r.p_part) || 0,
        }))
      );

      const countMap = new Map<string, number>();
      for (const row of estadoRes.data as Array<{ juego_id: string; equipo_id: string }>) {
        countMap.set(row.equipo_id, (countMap.get(row.equipo_id) ?? 0) + 1);
      }
      setGamesCountByTeam(countMap);
    } else {
      // Fallback si aún no se ejecutó optimizacion_egress.sql
      const stList = jgIds.length > 0 ? await fetchStatsInChunks(jgIds) : [];
      setStats(stList);
      const teamGamesSet = new Map<string, Set<string>>();
      for (const s of stList) {
        if (!teamGamesSet.has(s.equipo_id)) teamGamesSet.set(s.equipo_id, new Set());
        teamGamesSet.get(s.equipo_id)!.add(s.juego_id);
      }
      const countMap = new Map<string, number>();
      teamGamesSet.forEach((set, eqId) => countMap.set(eqId, set.size));
      setGamesCountByTeam(countMap);
    }

    setLoading(false);
  }, [torneoId, categoriaId]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { equipos, jugadores, juegos, stats, gamesCountByTeam, loading, reload };
}
