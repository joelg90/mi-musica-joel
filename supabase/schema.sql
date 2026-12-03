-- Base mínima para la segunda etapa: subida real solo para Joel.
-- Revisar y adaptar las políticas antes de usar en producción.

create extension if not exists pgcrypto;

create table if not exists public.tracks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  slug text not null unique,
  title text not null,
  genre text,
  description text,
  audio_path text not null,
  cover_path text,
  is_published boolean not null default false,
  play_count bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.tracks enable row level security;

create policy "Public can read published tracks"
  on public.tracks
  for select
  using (is_published = true);

create policy "Owner can read own tracks"
  on public.tracks
  for select
  to authenticated
  using (auth.uid() = owner_id);

create policy "Owner can insert own tracks"
  on public.tracks
  for insert
  to authenticated
  with check (auth.uid() = owner_id);

create policy "Owner can update own tracks"
  on public.tracks
  for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "Owner can delete own tracks"
  on public.tracks
  for delete
  to authenticated
  using (auth.uid() = owner_id);

-- Crear además un bucket público de Storage llamado "music".
-- Las políticas de Storage deben permitir lectura pública y escritura
-- únicamente al usuario propietario autenticado.
