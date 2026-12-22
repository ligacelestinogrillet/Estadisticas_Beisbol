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

    const fetchStatsInChunks = async (ids: string[]) => {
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
    };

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
