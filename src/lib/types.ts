export interface Categoria {
  id: string;
  nombre: string;
  orden: number;
  innings_categoria: number;
  turnos_estadisticas: number;
  innings_estadisticas: number;
  juego_legal: number;
}

export interface Torneo {
  id: string;
  nombre: string;
  temporada: string;
  activo: boolean;
}

export interface Equipo {
  id: string;
  torneo_id: string;
  categoria_id: string;
  numero: number;
  nombre: string;
}

export interface Jugador {
  id: string;
  equipo_id: string;
  numero: number;
  nombre: string;
  activo: boolean;
}

export interface Juego {
  id: string;
  torneo_id: string;
  categoria_id: string;
  numero_juego: number;
  fecha: string;
  semana_calendario: number;
  equipo_local_id: string;
  equipo_visitante_id: string;
  carreras_local: number;
  carreras_visitante: number;
  estado: 'programado' | 'finalizado';
}

export interface EstadisticaJuego {
  id?: string;
  juego_id: string;
  equipo_id: string;
  jugador_id: string;

  // Ofensiva
  vb: number;
  h: number;
  dobles: number;
  triples: number;
  hr: number;
  k: number;
  ca: number;
  ci: number;
  br: number;
  bb: number;
  db: number;
  sf: number;
  in_interf: number;
  ij_outs: number;
  pa: number;

  // Pitcheo
  ip_outs: number;
  p_vb: number;
  p_c: number;
  p_cl: number;
  p_h: number;
  p_2b: number;
  p_3b: number;
  p_hr: number;
  p_k: number;
  p_bb: number;
  p_db: number;
  p_w: number;
  p_g: number;
  p_p: number;
  p_e: number;
  p_js: number;
  p_part: number;
}

export interface StandingRow {
  equipo: Equipo;
  jj: number;
  jg: number;
  jp: number;
  je: number;
  cf: number;
  cc: number;
  dif: number;
  ptos: number;
}

export interface PlayerSeasonStats {
  jugador: Jugador;
  equipo: Equipo;
  // Ofensiva acumulada
  al: number;
  vb: number;
  h: number;
  dobles: number;
  triples: number;
  hr: number;
  k: number;
  ca: number;
  ci: number;
  br: number;
  bb: number;
  db: number;
  sf: number;
  in_interf: number;
  ij_outs: number;
  pa: number;
  avg: number; // en escala 0..1000 (ej. 428.57)
  slg: number; // en escala 0..4000

  // Pitcheo acumulado
  ip_outs: number;
  p_vb: number;
  p_c: number;
  p_cl: number;
  p_h: number;
  p_2b: number;
  p_3b: number;
  p_hr: number;
  p_k: number;
  p_bb: number;
  p_db: number;
  p_w: number;
  p_g: number;
  p_p: number;
  p_e: number;
  p_js: number;
  p_part: number;
  era: number | null;
}
