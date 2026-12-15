-- =============================================================================
-- Migración: Roles de Usuario (Administrador y Anotadores)
-- Ejecutar en el SQL Editor de Supabase.
-- =============================================================================

create table if not exists public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  nombre_completo text not null default '',
  rol text not null default 'anotador' check (rol in ('admin', 'anotador')),
  created_at timestamptz not null default now()
);

alter table public.perfiles enable row level security;

create policy "Lectura autenticada perfiles"
  on public.perfiles for select to authenticated using (true);

create policy "Escritura autenticada perfiles"
  on public.perfiles for all to authenticated using (true) with check (true);

-- =============================================================================
-- IMPORTANTE: Cómo crear tu primer Administrador
-- 1. En Supabase -> Authentication -> Users -> Add user, crea el usuario del Administrador.
-- 2. Luego ejecuta estas líneas cambiando 'admin@tudominio.com' por ese correo:
--
-- insert into public.perfiles (id, email, nombre_completo, rol)
-- select id, email, 'Administrador del Sistema', 'admin'
-- from auth.users
-- where email = 'admin@tudominio.com'
-- on conflict (id) do update set rol = 'admin';
-- =============================================================================
