-- Venture Bazaar 2026 jury app
-- Paste this whole file into Supabase > SQL Editor > New query > Run.

create table if not exists public.evaluations (
  id               uuid primary key default gen_random_uuid(),
  judge_code       text not null,
  startup_id       text not null,
  evaluator        text,                          -- which teacher, for a shared code
  innovation       smallint not null check (innovation between 0 and 15),
  fit              smallint not null check (fit between 0 and 10),
  team             smallint not null check (team between 0 and 10),
  look             smallint not null check (look between 0 and 15),
  executed         smallint not null check (executed between 0 and 15),
  model            smallint not null check (model between 0 and 15),
  pitch            smallint not null check (pitch between 0 and 10),
  impact           smallint not null check (impact between 0 and 10),
  total            smallint not null check (total between 0 and 100),
  comments         jsonb not null default '[]'::jsonb,
  booth            text,
  members_present  text,
  strengths        text,
  improvements     text,
  advice           text,
  recommendation   smallint not null check (recommendation between 0 and 2),
  declared         boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (judge_code, startup_id)                 -- one score per jury code per startup; re-submit = update
);

create table if not exists public.settings (
  key   text primary key,
  value jsonb not null
);

insert into public.settings (key, value) values ('locked', 'false'::jsonb)
on conflict (key) do nothing;

-- Lock the tables down. The app talks to them only from the server with the service role key,
-- so no public (anon) access is needed at all.
alter table public.evaluations enable row level security;
alter table public.settings enable row level security;
