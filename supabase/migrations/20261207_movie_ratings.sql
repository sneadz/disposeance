-- Notation des séances
-- Les films sont parfois supprimés après la séance : on garde un instantané
-- (titre, affiche, date) pour que les notes restent visibles sur les profils.
-- movie_id n'est donc PAS une clé étrangère : il sert seulement à regrouper les notes d'une même séance.

alter table movies add column if not exists rating_cancelled_at timestamptz;

create table if not exists movie_ratings (
  id uuid primary key default gen_random_uuid(),
  movie_id uuid not null,
  user_id uuid not null references profiles(id) on delete cascade,
  rating numeric(2,1) not null
    check (rating >= 0.5 and rating <= 5 and rating * 2 = floor(rating * 2)),
  title text not null,
  poster_url text,
  seance_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (movie_id, user_id)
);

create index if not exists movie_ratings_user_idx on movie_ratings (user_id, seance_at desc);
create index if not exists movie_ratings_movie_idx on movie_ratings (movie_id);

alter table movie_ratings enable row level security;

create policy "movie_ratings_readable_by_everyone" on movie_ratings
  for select using (true);

create policy "movie_ratings_insert_own" on movie_ratings
  for insert with check (auth.uid() = user_id);

create policy "movie_ratings_update_own" on movie_ratings
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Un admin peut annuler la notation d'une séance pour tout le monde
create policy "movie_ratings_delete_own_or_admin" on movie_ratings
  for delete using (
    auth.uid() = user_id
    or exists (select 1 from profiles where id = auth.uid() and is_admin = true)
  );
