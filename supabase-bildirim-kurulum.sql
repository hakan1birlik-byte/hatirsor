-- Hatır Sor – her sabah 09:00 (Türkiye) bildirim kurulumu. Bir kez çalıştırman yeter.

-- 1) Telefonların bildirim abonelikleri (her kullanıcı yalnızca kendininkini görür)
create table if not exists public.hatirsor_push (
  endpoint     text primary key,
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at   timestamptz not null default now(),
  son_gonderim date
);
alter table public.hatirsor_push enable row level security;
drop policy if exists "hatirsor_push_select" on public.hatirsor_push;
drop policy if exists "hatirsor_push_insert" on public.hatirsor_push;
drop policy if exists "hatirsor_push_update" on public.hatirsor_push;
drop policy if exists "hatirsor_push_delete" on public.hatirsor_push;
create policy "hatirsor_push_select" on public.hatirsor_push for select to authenticated using (auth.uid() = user_id);
create policy "hatirsor_push_insert" on public.hatirsor_push for insert to authenticated with check (auth.uid() = user_id);
create policy "hatirsor_push_update" on public.hatirsor_push for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "hatirsor_push_delete" on public.hatirsor_push for delete to authenticated using (auth.uid() = user_id);
grant select, insert, update, delete on public.hatirsor_push to authenticated;

-- 2) Sunucu ayarları (bildirim imza anahtarı). Politika yok: uygulamadan kimse okuyamaz, yalnızca sunucu fonksiyonu.
create table if not exists public.hatirsor_ayar (
  anahtar text primary key,
  deger   jsonb not null
);
alter table public.hatirsor_ayar enable row level security;

-- 3) Zamanlayıcı: her gün 06:00 UTC = 09:00 Türkiye saatinde fonksiyonu çağırır
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule(jobid) from cron.job where jobname = 'hatirsor-gunluk';
select cron.schedule(
  'hatirsor-gunluk',
  '0 6 * * *',
  $$ select net.http_post(
       url := 'https://cbbqkkqqkabnragkbpao.supabase.co/functions/v1/hatirsor-hatirlat',
       headers := '{"Content-Type":"application/json"}'::jsonb,
       body := '{}'::jsonb,
       timeout_milliseconds := 60000
     ); $$
);
