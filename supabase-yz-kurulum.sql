-- Hatır Sor: yapay zekâ ile mesaj önerisi için günlük kullanım sayacı
-- Supabase → SQL Editor'da bir kez çalıştırın. Politika yok: yalnızca sunucu fonksiyonu okur/yazar.
create table if not exists public.hatirsor_yz (
  user_id uuid not null references auth.users(id) on delete cascade,
  gun     date not null,
  sayi    int  not null default 0,
  primary key (user_id, gun)
);
alter table public.hatirsor_yz enable row level security;
