-- 1. Allow 'Audience' in quiz_state.answering_house by dropping the strict houses FK
alter table public.quiz_state
  drop constraint if exists quiz_state_answering_house_fkey;

-- 2. Allow 'intro' status in quiz_state.status
alter table public.quiz_state
  drop constraint if exists quiz_state_status_check;

alter table public.quiz_state
  add constraint quiz_state_status_check
  check (status in ('not_started', 'intro', 'instructions', 'active', 'rapid_fire', 'completed'));

-- 3. Add 4-page intro screens & school logo URL to quiz_state
alter table public.quiz_state
  add column if not exists intro_page int not null default 1 check (intro_page in (1, 2, 3, 4)),
  add column if not exists intro_images jsonb not null default '["","","",""]'::jsonb,
  add column if not exists school_logo_url text;
