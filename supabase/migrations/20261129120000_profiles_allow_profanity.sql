-- Whether the learner wants profanity and dirtier words.
--
-- Null until they're asked (nothing asks yet), then true or false. Unlike last_word_added_on this is
-- the learner's own preference, so the client writes it directly, like currently_selected_language.

alter table public.profiles
  add column allow_profanity boolean;

comment on column public.profiles.allow_profanity is 'Whether the learner wants profanity and dirtier words. Null until they are asked. The learner can change it.';

-- 20261028053528_daily_word_add.sql narrowed profiles to column grants, so the client needs this one too.
grant update (allow_profanity) on public.profiles to authenticated;
