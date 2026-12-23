
create extension if not exists "pgcrypto";

create table if not exists public.songs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  artist text not null,
  category text not null,
  audio_url text not null,
  cover_url text,
  created_at timestamptz default now()
);

alter table public.songs enable row level security;

create policy "Anyone can view songs"
on public.songs
for select
to anon, authenticated
using (true);

create policy "Admins can add songs"
on public.songs
for insert
to authenticated
with check (true);

create policy "Admins can update songs"
on public.songs
for update
to authenticated
using (true)
with check (true);

create policy "Admins can delete songs"
on public.songs
for delete
to authenticated
using (true);

insert into storage.buckets (id, name, public)
values ('music', 'music', true)
on conflict (id) do nothing;

create policy "Public can view music files"
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'music');

create policy "Authenticated users can upload music"
on storage.objects
for insert
to authenticated
with check (bucket_id = 'music');

create policy "Authenticated users can update music"
on storage.objects
for update
to authenticated
using (bucket_id = 'music')
with check (bucket_id = 'music');

create policy "Authenticated users can delete music"
on storage.objects
for delete
to authenticated
using (bucket_id = 'music');
