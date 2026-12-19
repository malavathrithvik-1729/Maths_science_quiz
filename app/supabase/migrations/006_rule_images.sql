-- Add rule_images array (4 slots: Round 1, Round 2, Round 3, Round 4)
alter table public.quiz_state
  add column if not exists rule_images jsonb not null default '["","","",""]'::jsonb;
