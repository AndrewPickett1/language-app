-- Experience levels, so the app can tailor what it shows to each learner.
--
-- words.experience_level is how advanced a word is. It's null until the word has been tagged, so an
-- untagged word is never mistaken for a beginner one.
-- profiles.experience_level is the level the learner is at. Everyone starts as a beginner, and the
-- learner can change it from the app.

do $$ begin
  create type public.experience_level as enum ('beginner', 'intermediate', 'advanced');
exception when duplicate_object then null;
end $$;

alter table public.words add column if not exists experience_level public.experience_level;

alter table public.profiles add column if not exists experience_level public.experience_level
  not null default 'beginner';

comment on type public.experience_level is 'How advanced a word is, or the level a learner is at.';
comment on column public.words.experience_level is 'How advanced the word is. Null until it''s been tagged.';
comment on column public.profiles.experience_level is 'The level the learner is at. Starts at beginner; the learner can change it.';

-- profiles has column grants (see daily_word_add), so the new column needs its own.
grant insert (experience_level), update (experience_level) on public.profiles to authenticated;
