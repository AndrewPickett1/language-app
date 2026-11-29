import { useEffect, useState } from 'react';

import { PersonCodes, Tenses, splitForm, type Conjugation, type PersonCode } from '@/data/conjugations';
import type { Word } from '@/data/words';
import { supabase } from '@/utils/supabase';

type ConjugationRow = { person: string; tense: string; form: string };

// Conjugations don't change while the app runs, so each verb is fetched once. A failed fetch is dropped so it can retry.
const cache = new Map<string, Promise<Conjugation | undefined>>();

/** The verb's rows in `verb_conjugations`, or undefined when it has none (or isn't a database word). */
export function fetchConjugation(word: Word): Promise<Conjugation | undefined> {
  let pending = cache.get(word.id);
  if (!pending) {
    pending = load(word);
    pending.catch(() => cache.delete(word.id));
    cache.set(word.id, pending);
  }
  return pending;
}

async function load(word: Word): Promise<Conjugation | undefined> {
  // Words from the local deck have text ids and no rows.
  if (!/^\d+$/.test(word.id)) return undefined;
  const { data, error } = await supabase
    .from('verb_conjugations')
    .select('person, tense, form')
    .eq('word_id', Number(word.id))
    .overrideTypes<ConjugationRow[], { merge: false }>();
  if (error) throw new Error(error.message);

  const forms: Conjugation['forms'] = {};
  for (const row of data) {
    const tense = Tenses.find((t) => t.id === row.tense.trim().toLowerCase())?.id;
    const slot = PersonCodes.indexOf(row.person as PersonCode);
    if (!tense || slot < 0) continue;
    (forms[tense] ??= Array.from({ length: PersonCodes.length }, () => undefined))[slot] = splitForm(row.form, word.word);
  }
  return Object.keys(forms).length > 0 ? { forms } : undefined;
}

/** One stored row as it is, with the database's own tense name (`passe_compose`, `praeteritum`), which `Tenses` doesn't all cover. */
export type StoredForm = { person: PersonCode; tense: string; form: string };

/**
 * Every stored form of each verb in `verbIds`, in one query, keyed by word id, for Conjugate. Verbs with no rows
 * (or from the local deck, whose ids aren't numbers) are left out.
 */
export async function fetchVerbForms(verbIds: string[]): Promise<Map<string, StoredForm[]>> {
  const ids = verbIds.filter((id) => /^\d+$/.test(id)).map(Number);
  const byVerb = new Map<string, StoredForm[]>();
  if (ids.length === 0) return byVerb;
  const { data, error } = await supabase
    .from('verb_conjugations')
    .select('word_id, person, tense, form')
    .in('word_id', ids)
    .overrideTypes<(ConjugationRow & { word_id: number })[], { merge: false }>();
  if (error) throw new Error(error.message);
  for (const row of data) {
    const form = row.form.trim();
    if (!PersonCodes.includes(row.person as PersonCode) || !form) continue;
    const id = String(row.word_id);
    if (!byVerb.has(id)) byVerb.set(id, []);
    byVerb.get(id)!.push({ person: row.person as PersonCode, tense: row.tense.trim().toLowerCase(), form });
  }
  return byVerb;
}

/** The verb's stored conjugation, undefined while loading, when it has none, or for a non-verb. */
export function useConjugation(word: Word): Conjugation | undefined {
  const verb = word.type === 'Verb';
  const [loaded, setLoaded] = useState<{ id: string; conjugation: Conjugation | undefined }>();

  useEffect(() => {
    if (!verb) return;
    let live = true;
    fetchConjugation(word).then(
      (conjugation) => {
        if (live) setLoaded({ id: word.id, conjugation });
      },
      (e: Error) => console.warn(`Couldn't load the conjugation of ${word.word}: ${e.message}`)
    );
    return () => {
      live = false;
    };
  }, [verb, word]);

  return verb && loaded?.id === word.id ? loaded.conjugation : undefined;
}
