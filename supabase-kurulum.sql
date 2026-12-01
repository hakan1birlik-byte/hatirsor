-- Hatır Sor – Supabase kurulumu ("ne izledim" projesi)
-- Supabase Dashboard → SQL Editor → New query → bu metni yapıştır → Run. Bir kez çalıştırman yeter.
-- Film Arşivi'nin "movies" tablosuna dokunmaz; yalnızca yeni bir "hatirsor" tablosu ekler.

create table if not exists public.hatirsor (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  kisiler    jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.hatirsor enable row level security;

-- Herkes yalnızca kendi kişi listesini görür ve değiştirir
drop policy if exists "hatirsor_select" on public.hatirsor;
drop policy if exists "hatirsor_insert" on public.hatirsor;
drop policy if exists "hatirsor_update" on public.hatirsor;
drop policy if exists "hatirsor_delete" on public.hatirsor;

create policy "hatirsor_select" on public.hatirsor for select to authenticated using (auth.uid() = user_id);
create policy "hatirsor_insert" on public.hatirsor for insert to authenticated with check (auth.uid() = user_id);
create policy "hatirsor_update" on public.hatirsor for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "hatirsor_delete" on public.hatirsor for delete to authenticated using (auth.uid() = user_id);

grant select, insert, update, delete on public.hatirsor to authenticated;
