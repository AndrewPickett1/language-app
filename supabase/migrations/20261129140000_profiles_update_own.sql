-- Lets learners update their own profiles row.
--
-- profiles has row level security with only select and insert policies, so every client update matched
-- no rows: the Allow Profanity switch and the selected language were never saved. The column grants
-- (allow_profanity, currently_selected_language, experience_level) still decide which columns they can
-- change, so server-only ones like last_word_added_on stay out of reach.

create policy "profiles: update own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
