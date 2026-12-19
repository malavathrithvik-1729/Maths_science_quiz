-- Add per-round rules images and synchronized answer feedback animation state
alter table public.quiz_state
  add column if not exists rules_images jsonb not null default '["","","",""]'::jsonb,
  add column if not exists feedback_type text check (feedback_type in ('correct', 'wrong')),
  add column if not exists feedback_nonce bigint not null default 0;

-- Update reset_quiz_competition() to also clear feedback & house selection state
create or replace function public.reset_quiz_competition()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Unauthorized: admin privileges required';
  end if;

  delete from public.score_events where id is not null;

  update public.houses
  set score = 0,
      rapid_fire_completed = false
  where id is not null;

  update public.questions
  set status = 'available'
  where id is not null;

  update public.quiz_state
  set status = 'not_started',
      current_round = 1,
      instruction_step = 1,
      intro_page = 1,
      active_question_id = null,
      answering_house = null,
      original_house = null,
      question_type = 'Direct',
      question_revealed = false,
      answer_revealed = false,
      hint_used = false,
      passed_houses = '{}',
      timer_duration = 90,
      timer_status = 'idle',
      timer_started_at = null,
      timer_remaining_when_paused = null,
      rapid_fire_house = null,
      rapid_fire_marks_entered = false,
      feedback_type = null,
      feedback_nonce = 0
  where id = 1;
end;
$$;
