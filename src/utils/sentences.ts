import type { Sentence } from '@/data/sentence-builder';
import { supabase } from '@/utils/supabase';

type SentenceRow = { word_id: number; sentences: { id: number; text: string; translation: string } | null };

/**
 * The approved sentences for each word in `wordIds`, in one query, keyed by word id, for Build the sentence.
 * Words with none (or from the local deck, whose ids aren't numbers) are left out. Row-level security only
 * shows learners approved sentences.
 */
export async function fetchSentences(wordIds: string[]): Promise<Map<string, Sentence[]>> {
  const ids = wordIds.filter((id) => /^\d+$/.test(id)).map(Number);
  const byWord = new Map<string, Sentence[]>();
  if (ids.length === 0) return byWord;
  const { data, error } = await supabase
    .from('sentence_words')
    .select('word_id, sentences!inner(id, text, translation)')
    .in('word_id', ids)
    .overrideTypes<SentenceRow[], { merge: false }>();
  if (error) throw new Error(error.message);
  for (const row of data) {
    const s = row.sentences;
    if (!s?.text?.trim() || !s.translation?.trim()) continue;
    const id = String(row.word_id);
    if (!byWord.has(id)) byWord.set(id, []);
    byWord.get(id)!.push({ id: String(s.id), text: s.text.trim(), translation: s.translation.trim() });
  }
  return byWord;
}
