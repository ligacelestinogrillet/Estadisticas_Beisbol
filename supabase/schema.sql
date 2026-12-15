-- =============================================================================
-- Esquema de Base de Datos - Estadísticas Béisbol Menor (Criollitos de Venezuela)
-- Ejecutar en el SQL Editor del nuevo proyecto en Supabase.
-- =============================================================================

-- 1. Categorías (7 categorías oficiales de Criollitos de Venezuela)
create table if not exists public.categorias (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  orden int not null default 1,
  innings_categoria int not null default 5,
  turnos_estadisticas int not null default 27,
  innings_estadisticas numeric(6,2) not null default 18,
  juego_legal int not null default 3,
  created_at timestamptz not null default now()
);

-- Semilla inicial de las 7 categorías
insert into public.categorias (nombre, orden, innings_categoria, turnos_estadisticas, innings_estadisticas, juego_legal)
values
  ('PreParatorio Primer Nivel (PrePre)', 1, 5, 27, 18, 3),
  ('PreParatorio Segundo Nivel (PreParatorio)', 2, 5, 27, 18, 3),
  ('PreInfantil', 3, 6, 30, 20, 4),
  ('Infantil', 4, 6, 30, 20, 4),
  ('PreJunior', 5, 7, 35, 24, 5),
  ('Junior', 6, 7, 35, 24, 5),
  ('Juvenil', 7, 7, 35, 24, 5)
on conflict (nombre) do nothing;

-- 2. Torneos / Ligas
create table if not exists public.torneos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  temporada text not null default '',
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

-- Torneo inicial de ejemplo (editable desde Configuración)
insert into public.torneos (nombre, temporada, activo)
select 'Liga Principal', '2026', true
where not exists (select 1 from public.torneos);

-- 3. Equipos por Torneo y Categoría
create table if not exists public.equipos (
  id uuid primary key default gen_random_uuid(),
  torneo_id uuid not null references public.torneos(id) on delete cascade,
  categoria_id uuid not null references public.categorias(id) on delete restrict,
  numero int not null default 1,
  nombre text not null,
  created_at timestamptz not null default now(),
  unique (torneo_id, categoria_id, nombre)
);

-- 4. Jugadores (Roster por equipo)
create table if not exists public.jugadores (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references public.equipos(id) on delete cascade,
  numero int not null default 1,
  nombre text not null,
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5. Juegos
create table if not exists public.juegos (
  id uuid primary key default gen_random_uuid(),
  torneo_id uuid not null references public.torneos(id) on delete cascade,
  categoria_id uuid not null references public.categorias(id) on delete restrict,
  numero_juego int not null default 1,
  fecha date not null default current_date,
  semana_calendario int not null default 1,
  equipo_local_id uuid not null references public.equipos(id) on delete restrict,
  equipo_visitante_id uuid not null references public.equipos(id) on delete restrict,
  carreras_local int not null default 0,
  carreras_visitante int not null default 0,
  estado text not null default 'finalizado' check (estado in ('programado', 'finalizado')),
  created_at timestamptz not null default now(),
  check (equipo_local_id <> equipo_visitante_id)
);

-- 6. Estadísticas por Jugador y Juego (Ofensiva + Pitcheo)
-- Nota: ij_outs e ip_outs se almacenan en OUTS enteros (1 inning = 3 outs, ej. 2.1 IP = 7 outs)
create table if not exists public.estadisticas_juego (
  id uuid primary key default gen_random_uuid(),
  juego_id uuid not null references public.juegos(id) on delete cascade,
  equipo_id uuid not null references public.equipos(id) on delete cascade,
  jugador_id uuid not null references public.jugadores(id) on delete cascade,

  -- Ofensiva
  vb int not null default 0,
  h int not null default 0,
  dobles int not null default 0,
  triples int not null default 0,
  hr int not null default 0,
  k int not null default 0,
  ca int not null default 0,
  ci int not null default 0,
  br int not null default 0,
  bb int not null default 0,
  db int not null default 0,
  sf int not null default 0,
  in_interf int not null default 0,
  ij_outs int not null default 0,
  pa int not null default 0,

  -- Pitcheo
  ip_outs int not null default 0,
  p_vb int not null default 0,
  p_c int not null default 0,
  p_cl int not null default 0,
  p_h int not null default 0,
  p_2b int not null default 0,
  p_3b int not null default 0,
  p_hr int not null default 0,
  p_k int not null default 0,
  p_bb int not null default 0,
  p_db int not null default 0,
  p_w int not null default 0,
  p_g int not null default 0,
  p_p int not null default 0,
  p_e int not null default 0,
  p_js int not null default 0,
  p_part int not null default 0,

  created_at timestamptz not null default now(),
  unique (juego_id, jugador_id)
);

-- Índices para consultas rápidas
create index if not exists idx_equipos_torneo_cat on public.equipos(torneo_id, categoria_id);
create index if not exists idx_jugadores_equipo on public.jugadores(equipo_id);
create index if not exists idx_juegos_torneo_cat on public.juegos(torneo_id, categoria_id);
create index if not exists idx_stats_juego on public.estadisticas_juego(juego_id);
create index if not exists idx_stats_jugador on public.estadisticas_juego(jugador_id);

-- =============================================================================
-- Row Level Security (RLS)
-- Público: solo lectura (reemplaza las celdas bloqueadas para espectadores)
-- Anotadores autenticados: lectura y escritura completa
-- =============================================================================

alter table public.categorias enable row level security;
alter table public.torneos enable row level security;
alter table public.equipos enable row level security;
alter table public.jugadores enable row level security;
alter table public.juegos enable row level security;
alter table public.estadisticas_juego enable row level security;

-- Políticas de lectura pública
create policy "Lectura publica categorias" on public.categorias for select using (true);
create policy "Lectura publica torneos" on public.torneos for select using (true);
create policy "Lectura publica equipos" on public.equipos for select using (true);
create policy "Lectura publica jugadores" on public.jugadores for select using (true);
create policy "Lectura publica juegos" on public.juegos for select using (true);
create policy "Lectura publica estadisticas" on public.estadisticas_juego for select using (true);

-- Políticas de escritura solo para usuarios autenticados (anotadores/admin)
create policy "Escritura auth categorias" on public.categorias for all to authenticated using (true) with check (true);
create policy "Escritura auth torneos" on public.torneos for all to authenticated using (true) with check (true);
create policy "Escritura auth equipos" on public.equipos for all to authenticated using (true) with check (true);
create policy "Escritura auth jugadores" on public.jugadores for all to authenticated using (true) with check (true);
create policy "Escritura auth juegos" on public.juegos for all to authenticated using (true) with check (true);
create policy "Escritura auth estadisticas" on public.estadisticas_juego for all to authenticated using (true) with check (true);
