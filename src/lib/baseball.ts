import type {
  Categoria,
  Equipo,
  EstadisticaJuego,
  Juego,
  Jugador,
  PlayerSeasonStats,
  StandingRow,
} from './types';

export const PA_OPTIONS = [
  { value: 0, code: '—', label: '—' },
  { value: 1, code: 'A', label: 'A - Ausente' },
  { value: 2, code: 'BD', label: 'BD - Bateador Designado' },
  { value: 3, code: 'R', label: 'R - Retirado' },
] as const;

export function paToCode(pa: number): string {
  return PA_OPTIONS.find((o) => o.value === pa)?.code ?? '—';
}

/**
 * Convierte outs enteros a notación de béisbol (ej. 7 outs -> "2.1", 8 -> "2.2", 9 -> "3.0").
 */
export function outsToIp(outs: number): string {
  const safe = Math.max(0, Math.round(outs));
  const full = Math.floor(safe / 3);
  const rem = safe % 3;
  return `${full}.${rem}`;
}

/**
 * Convierte notación de béisbol (ej. "2.1", 2.2, "3") a outs enteros.
 */
export function ipToOuts(ip: string | number): number {
  const num = typeof ip === 'string' ? parseFloat(ip.replace(',', '.')) : ip;
  if (!Number.isFinite(num) || num <= 0) return 0;
  const full = Math.floor(num);
  const dec = Math.round((num - full) * 10);
  const clampedDec = Math.min(2, Math.max(0, dec));
  return full * 3 + clampedDec;
}

export function calcAL(vb: number, bb: number, db: number, sf: number): number {
  return vb + bb + db + sf;
}

/**
 * Average en escala 0-1000 (como en la hoja Excel: H * 1000 / VB).
 */
export function calcAVG(h: number, vb: number): number {
  if (vb <= 0) return 0;
  return (h * 1000) / vb;
}

/**
 * Slugging siguiendo la fórmula de AuxiliarEstadisticas!AN7: (H + 2B + 3B + 3*HR) * 1000 / VB.
 */
export function calcSLG(h: number, b2: number, b3: number, hr: number, vb: number): number {
  if (vb <= 0) return 0;
  return ((h + b2 + b3 + 3 * hr) * 1000) / vb;
}

/**
 * Efectividad (ERA): (CL * inningsCategoria) / (ipOuts / 3).
 */
export function calcERA(cl: number, ipOuts: number, inningsCategoria: number): number | null {
  if (ipOuts <= 0) return null;
  return (cl * inningsCategoria) / (ipOuts / 3);
}

export function formatAVG(avg1000: number): string {
  return avg1000.toFixed(0).padStart(3, '0');
}

export function formatERA(era: number | null): string {
  if (era === null) return '—';
  return era.toFixed(2);
}

/**
 * Calcula la Tabla de Posición (JJ, JG, JP, JE, Ptos = JG*1000 + JE*300) igual que TablaPosicion en Excel.
 */
export function computeStandings(equipos: Equipo[], juegos: Juego[]): StandingRow[] {
  const map = new Map<string, StandingRow>();
  for (const eq of equipos) {
    map.set(eq.id, {
      equipo: eq,
      jj: 0,
      jg: 0,
      jp: 0,
      je: 0,
      cf: 0,
      cc: 0,
      dif: 0,
      ptos: 0,
    });
  }

  for (const j of juegos) {
    if (j.estado !== 'finalizado') continue;
    const local = map.get(j.equipo_local_id);
    const vis = map.get(j.equipo_visitante_id);
    if (!local || !vis) continue;

    local.jj += 1;
    vis.jj += 1;
    local.cf += j.carreras_local;
    local.cc += j.carreras_visitante;
    vis.cf += j.carreras_visitante;
    vis.cc += j.carreras_local;

    if (j.carreras_local > j.carreras_visitante) {
      local.jg += 1;
      vis.jp += 1;
    } else if (j.carreras_local < j.carreras_visitante) {
      vis.jg += 1;
      local.jp += 1;
    } else {
      local.je += 1;
      vis.je += 1;
    }
  }

  const rows = Array.from(map.values()).map((r) => ({
    ...r,
    dif: r.cf - r.cc,
    ptos: r.jg * 1000 + r.je * 300,
  }));

  rows.sort((a, b) => {
    if (b.ptos !== a.ptos) return b.ptos - a.ptos;
    if (b.jg !== a.jg) return b.jg - a.jg;
    if (b.dif !== a.dif) return b.dif - a.dif;
    return a.equipo.numero - b.equipo.numero;
  });

  return rows;
}

/**
 * Agrega estadísticas individuales de todos los juegos para un conjunto de jugadores/equipos.
 */
export function aggregatePlayerStats(
  jugadores: Jugador[],
  equipos: Equipo[],
  stats: EstadisticaJuego[],
  categoria: Categoria
): PlayerSeasonStats[] {
  const equipoMap = new Map(equipos.map((e) => [e.id, e]));
  const playerMap = new Map<string, PlayerSeasonStats>();

  for (const j of jugadores) {
    const eq = equipoMap.get(j.equipo_id);
    if (!eq) continue;
    playerMap.set(j.id, {
      jugador: j,
      equipo: eq,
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
      avg: 0,
      slg: 0,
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
      era: null,
    });
  }

  for (const s of stats) {
    const row = playerMap.get(s.jugador_id);
    if (!row) continue;

    row.vb += s.vb;
    row.h += s.h;
    row.dobles += s.dobles;
    row.triples += s.triples;
    row.hr += s.hr;
    row.k += s.k;
    row.ca += s.ca;
    row.ci += s.ci;
    row.br += s.br;
    row.bb += s.bb;
    row.db += s.db;
    row.sf += s.sf;
    row.in_interf += s.in_interf;
    row.ij_outs += s.ij_outs;
    row.pa += s.pa;

    row.ip_outs += s.ip_outs;
    row.p_vb += s.p_vb;
    row.p_c += s.p_c;
    row.p_cl += s.p_cl;
    row.p_h += s.p_h;
    row.p_2b += s.p_2b;
    row.p_3b += s.p_3b;
    row.p_hr += s.p_hr;
    row.p_k += s.p_k;
    row.p_bb += s.p_bb;
    row.p_db += s.p_db;
    row.p_w += s.p_w;
    row.p_g += s.p_g;
    row.p_p += s.p_p;
    row.p_e += s.p_e;
    row.p_js += s.p_js;
    row.p_part += s.p_part;
  }

  return Array.from(playerMap.values()).map((r) => ({
    ...r,
    al: calcAL(r.vb, r.bb, r.db, r.sf),
    avg: calcAVG(r.h, r.vb),
    slg: calcSLG(r.h, r.dobles, r.triples, r.hr, r.vb),
    era: calcERA(r.p_cl, r.ip_outs, categoria.innings_categoria),
  }));
}

export type ParticipationStatus = 'incumple' | 'cumple' | 'ausente' | 'normal';

export interface ParticipationEvalRow {
  jugador: Jugador;
  j1: { al: number; ijOuts: number; pa: number };
  j2: { al: number; ijOuts: number; pa: number };
  regla: string;
  detalle: string;
  status: ParticipationStatus;
}

/**
 * Evalúa las reglas de participación entre dos juegos consecutivos de un equipo:
 * 1) Si no jugó en J1 (AL=0, IJ=0, PA≠Ausente), en J2 debe jugar al menos hasta juego_legal.
 * 2) Si fue Bateador Designado (PA=BD) en J1, en J2 debe jugar al menos hasta juego_legal y no repetir BD.
 */
export function evaluateParticipationRules(
  roster: Jugador[],
  statsJ1: EstadisticaJuego[],
  statsJ2: EstadisticaJuego[],
  juegoLegalInnings: number
): ParticipationEvalRow[] {
  const legalOuts = Math.max(1, juegoLegalInnings) * 3;
  const mapJ1 = new Map(statsJ1.map((s) => [s.jugador_id, s]));
  const mapJ2 = new Map(statsJ2.map((s) => [s.jugador_id, s]));

  const rows: ParticipationEvalRow[] = roster.map((jugador) => {
    const s1 = mapJ1.get(jugador.id);
    const s2 = mapJ2.get(jugador.id);

    const al1 = s1 ? calcAL(s1.vb, s1.bb, s1.db, s1.sf) : 0;
    const ij1Outs = s1?.ij_outs ?? 0;
    const pa1 = s1?.pa ?? 0;

    const al2 = s2 ? calcAL(s2.vb, s2.bb, s2.db, s2.sf) : 0;
    const ij2Outs = s2?.ij_outs ?? 0;
    const pa2 = s2?.pa ?? 0;

    let regla = 'Participó en J1';
    let detalle = 'Sin novedad';
    let status: ParticipationStatus = 'normal';

    if (pa1 === 2) {
      // Regla 2: Fue Bateador Designado (BD) en J1
      regla = 'Fue BD en Juego 1';
      if (pa2 === 1) {
        status = 'ausente';
        detalle = 'Ausente en Juego 2';
      } else if (ij2Outs >= legalOuts && pa2 !== 2) {
        status = 'cumple';
        detalle = `Jugó ${outsToIp(ij2Outs)} inn. (≥ ${juegoLegalInnings}.0)`;
      } else {
        status = 'incumple';
        detalle =
          pa2 === 2
            ? 'Repitió como BD en Juego 2'
            : `Solo jugó ${outsToIp(ij2Outs)} inn. (mín. ${juegoLegalInnings}.0)`;
      }
    } else if (al1 === 0 && ij1Outs === 0 && pa1 !== 1) {
      // Regla 1: No jugó en J1 (AL=0, IJ=0, y no estuvo Ausente)
      regla = 'No jugó en Juego 1 (AL=0)';
      if (pa2 === 1) {
        status = 'ausente';
        detalle = 'Ausente en Juego 2';
      } else if (ij2Outs >= legalOuts) {
        status = 'cumple';
        detalle = `Jugó ${outsToIp(ij2Outs)} inn. (≥ ${juegoLegalInnings}.0)`;
      } else {
        status = 'incumple';
        detalle = `Solo jugó ${outsToIp(ij2Outs)} inn. (mín. ${juegoLegalInnings}.0)`;
      }
    } else if (pa1 === 1) {
      regla = 'Ausente en Juego 1 (PA=A)';
      detalle = 'Informativo (ausente en J1)';
      status = 'ausente';
    }

    return {
      jugador,
      j1: { al: al1, ijOuts: ij1Outs, pa: pa1 },
      j2: { al: al2, ijOuts: ij2Outs, pa: pa2 },
      regla,
      detalle,
      status,
    };
  });

  const order: Record<ParticipationStatus, number> = {
    incumple: 0,
    ausente: 1,
    cumple: 2,
    normal: 3,
  };

  return rows.sort(
    (a, b) => order[a.status] - order[b.status] || a.jugador.numero - b.jugador.numero
  );
}
