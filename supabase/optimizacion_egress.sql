-- =============================================================================
-- Optimización de Egress (Ancho de Banda) en Supabase
-- Ejecutar en el SQL Editor de Supabase cuando el proyecto esté activo.
-- Suma las estadísticas en PostgreSQL para enviar solo 1 fila por jugador
-- en lugar de miles de filas de todos los juegos.
-- =============================================================================

create or replace function public.get_categoria_player_totals(
  p_torneo_id uuid,
  p_categoria_id uuid
)
returns table (
  jugador_id uuid,
  equipo_id uuid,
  juegos_jugados bigint,
  vb bigint,
  h bigint,
  dobles bigint,
  triples bigint,
  hr bigint,
  k bigint,
  ca bigint,
  ci bigint,
  br bigint,
  bb bigint,
  db bigint,
  sf bigint,
  in_interf bigint,
  ij_outs bigint,
  pa bigint,
  ip_outs bigint,
  p_vb bigint,
  p_c bigint,
  p_cl bigint,
  p_h bigint,
  p_2b bigint,
  p_3b bigint,
  p_hr bigint,
  p_k bigint,
  p_bb bigint,
  p_db bigint,
  p_w bigint,
  p_g bigint,
  p_p bigint,
  p_e bigint,
  p_js bigint,
  p_part bigint
)
language sql
stable
as $$
  select
    j.id as jugador_id,
    j.equipo_id,
    count(distinct s.juego_id) as juegos_jugados,
    coalesce(sum(s.vb), 0) as vb,
    coalesce(sum(s.h), 0) as h,
    coalesce(sum(s.dobles), 0) as dobles,
    coalesce(sum(s.triples), 0) as triples,
    coalesce(sum(s.hr), 0) as hr,
    coalesce(sum(s.k), 0) as k,
    coalesce(sum(s.ca), 0) as ca,
    coalesce(sum(s.ci), 0) as ci,
    coalesce(sum(s.br), 0) as br,
    coalesce(sum(s.bb), 0) as bb,
    coalesce(sum(s.db), 0) as db,
    coalesce(sum(s.sf), 0) as sf,
    coalesce(sum(s.in_interf), 0) as in_interf,
    coalesce(sum(s.ij_outs), 0) as ij_outs,
    coalesce(sum(s.pa), 0) as pa,
    coalesce(sum(s.ip_outs), 0) as ip_outs,
    coalesce(sum(s.p_vb), 0) as p_vb,
    coalesce(sum(s.p_c), 0) as p_c,
    coalesce(sum(s.p_cl), 0) as p_cl,
    coalesce(sum(s.p_h), 0) as p_h,
    coalesce(sum(s.p_2b), 0) as p_2b,
    coalesce(sum(s.p_3b), 0) as p_3b,
    coalesce(sum(s.p_hr), 0) as p_hr,
    coalesce(sum(s.p_k), 0) as p_k,
    coalesce(sum(s.p_bb), 0) as p_bb,
    coalesce(sum(s.p_db), 0) as p_db,
    coalesce(sum(s.p_w), 0) as p_w,
    coalesce(sum(s.p_g), 0) as p_g,
    coalesce(sum(s.p_p), 0) as p_p,
    coalesce(sum(s.p_e), 0) as p_e,
    coalesce(sum(s.p_js), 0) as p_js,
    coalesce(sum(s.p_part), 0) as p_part
  from public.jugadores j
  inner join public.equipos e on e.id = j.equipo_id
  left join public.estadisticas_juego s on s.jugador_id = j.id
  where e.torneo_id = p_torneo_id
    and e.categoria_id = p_categoria_id
  group by j.id, j.equipo_id;
$$;

create or replace function public.get_juegos_estado(
  p_torneo_id uuid,
  p_categoria_id uuid
)
returns table (
  juego_id uuid,
  equipo_id uuid
)
language sql
stable
as $$
  select distinct
    s.juego_id,
    s.equipo_id
  from public.estadisticas_juego s
  inner join public.juegos j on j.id = s.juego_id
  where j.torneo_id = p_torneo_id
    and j.categoria_id = p_categoria_id;
$$;
