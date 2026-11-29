-- Profane words, which the Lotto only gives learners who allow them.
--
-- words.profane marks a word as profanity or otherwise dirty. pick_lotto_word leaves profane words out
-- unless the learner's profiles.allow_profanity is true (null, false or no profiles row all leave them out).

alter table public.words
  add column profane boolean not null default false;

comment on column public.words.profane is 'Profanity or a dirtier word. The Lotto only picks it for learners whose profiles.allow_profanity is true.';

-- Same as 20261111120000_lotto_guarantees.sql, plus the profane filter on every query, so a guarantee
-- never falls back to a rarity whose only words the learner can't get.
create or replace function public.pick_lotto_word(p_user uuid, p_language_id bigint, p_rarity public.rarity default null)
returns bigint
language plpgsql
volatile
security definer
set search_path to ''
as $$
declare
  tier    public.rarity := p_rarity;
  tiers   public.rarity[] := enum_range(null::public.rarity);
  allowed boolean := coalesce((select p.allow_profanity from public.profiles p where p.id = p_user), false);
  picked  bigint;
begin
  if tier is not null and not exists (
    select 1 from public.words w
     where w.language_id = p_language_id and w.lotto_eligible and (allowed or not w.profane) and w.rarity = tier
  ) then
    select w.rarity into tier
      from public.words w
     where w.language_id = p_language_id and w.lotto_eligible and (allowed or not w.profane)
     group by w.rarity
     order by abs(array_position(tiers, w.rarity) - array_position(tiers, p_rarity)), w.rarity desc
     limit 1;
  end if;

  -- Owned words sort last, so they only come up once every word is owned. Within each group, a weighted
  -- random pick: the smallest -ln(u)/weight wins with probability weight / total.
  select w.id into picked
    from public.words w
   where w.language_id = p_language_id
     and w.lotto_eligible
     and (allowed or not w.profane)
     and (tier is null or w.rarity = tier)
   order by exists (select 1 from public.user_words uw where uw.user_id = p_user and uw.word_id = w.id),
            -ln(1 - random()) / public.lotto_rarity_weight(w.rarity)
   limit 1;

  return picked;
end;
$$;

revoke all on function public.pick_lotto_word(uuid, bigint, public.rarity) from public, anon, authenticated;
