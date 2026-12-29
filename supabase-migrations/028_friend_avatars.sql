-- Arkadaşa kendi seçtiğim görsel: yalnızca seçen kişi görür, arkadaşın profili değişmez.
-- Arkadaşlık bitince seçim de silinir.
create table if not exists public.friend_avatars (
  user_id    uuid not null default auth.uid(),
  friend_id  uuid not null,
  avatar_url text not null check (char_length(avatar_url) <= 1000),
  updated_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  foreign key (user_id, friend_id)
    references public.friends (user_id, friend_id) on delete cascade
);

alter table public.friend_avatars enable row level security;

revoke all on public.friend_avatars from anon, authenticated;
grant select, insert, update, delete on public.friend_avatars to authenticated;

drop policy if exists "Kendi seçtiği arkadaş görsellerini yönetir" on public.friend_avatars;
create policy "Kendi seçtiği arkadaş görsellerini yönetir"
  on public.friend_avatars for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
