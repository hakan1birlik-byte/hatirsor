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

-- ---------------------------------------------------------------
-- Film Arşivi ile ayrım: Hatır Sor'dan kayıt olanlar (app = 'hatirsor')
-- Film Arşivi yönetici panelindeki üye listesinde görünmez
-- (Film Arşivi'nde filmi olan biri yine görünür).
-- ---------------------------------------------------------------
create or replace function public.admin_members()
returns table (
  id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz,
  confirmed boolean, film_count bigint, series_count bigint, last_watched date
)
language plpgsql stable security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then
    raise exception 'Bu işlem için yönetici yetkisi gerekiyor';
  end if;
  return query
    select u.id, u.email::text, u.created_at, u.last_sign_in_at,
           (u.email_confirmed_at is not null),
           count(m.id),
           count(m.id) filter (where m.genre = 'Dizi'),
           max(m.watched_date)
    from auth.users u
    left join public.movies m on m.user_id = u.id
    where coalesce(u.raw_user_meta_data->>'app', '') <> 'hatirsor'
       or exists (select 1 from public.movies x where x.user_id = u.id)
    group by u.id
    order by u.created_at desc;
end;
$$;
revoke execute on function public.admin_members() from public, anon;
grant execute on function public.admin_members() to authenticated;
