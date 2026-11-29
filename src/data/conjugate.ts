import type { PersonCode } from '@/data/conjugations';
import { shuffle } from '@/data/lesson';
import { withPronoun } from '@/data/verb-lesson';
import type { Word } from '@/data/words';
import type { StoredForm } from '@/utils/conjugations';

/** One Conjugate question: "tu" + passé composé of être, answered by picking "as été" from four forms. */
export type ConjugateQuestion = {
  key: string;
  verb: Word;
  tense: string;
  /** The pronoun as it's written before this form: "tu", or "j'" when it elides. */
  pronoun: string;
  form: string;
  /** The pronoun and form together, "j'ai été", for the feedback and speech. */
  phrase: string;
  options: string[];
};

const OptionCount = 4;

/**
 * A question per verb in `verbs` (in order, repeats allowed), each on a random person and a random tense that
 * verb has a form for. A verb asked again gets a person and tense it hasn't had this round, while it has any.
 * The wrong answers are the same verb's forms across every tense: one for the same person in another tense and
 * one for another person in the same tense where there are any, so neither the tense nor the pronoun alone gives
 * it away, then random ones. A verb with too few forms is topped up from the other verbs' forms in that tense.
 */
export function buildConjugateRound(verbs: Word[], formsByVerb: Map<string, StoredForm[]>, pronouns: Record<PersonCode, string>): ConjugateQuestion[] {
  const asked = new Set<string>();
  const questions: ConjugateQuestion[] = [];
  verbs.forEach((verb, i) => {
    const forms = formsByVerb.get(verb.id) ?? [];
    const fresh = forms.filter((f) => !asked.has(`${verb.id}-${f.person}-${f.tense}`));
    const pick = (fresh.length > 0 ? fresh : forms)[Math.floor(Math.random() * (fresh.length || forms.length))];
    if (!pick) return;
    asked.add(`${verb.id}-${pick.person}-${pick.tense}`);

    const others = distinct(forms.filter((f) => f.form !== pick.form));
    const samePerson = shuffle(others.filter((f) => f.person === pick.person && f.tense !== pick.tense));
    const sameTense = shuffle(others.filter((f) => f.tense === pick.tense && f.person !== pick.person));
    const wrong = new Set<string>();
    for (const f of [samePerson[0], sameTense[0], ...shuffle(others)]) {
      if (f && wrong.size < OptionCount - 1) wrong.add(f.form);
    }
    if (wrong.size < OptionCount - 1) {
      const elsewhere = [...formsByVerb.entries()].flatMap(([id, fs]) => (id === verb.id ? [] : fs.filter((f) => f.tense === pick.tense)));
      for (const f of shuffle(elsewhere)) if (wrong.size < OptionCount - 1 && f.form !== pick.form) wrong.add(f.form);
    }

    const alternatives = pronouns[pick.person].split(' / ');
    const phrase = withPronoun(alternatives[Math.floor(Math.random() * alternatives.length)].toLowerCase(), pick.form);
    questions.push({
      key: `${verb.id}-${pick.person}-${pick.tense}-${i}`,
      verb,
      tense: pick.tense,
      pronoun: phrase.slice(0, phrase.length - pick.form.length).trim(),
      form: pick.form,
      phrase,
      options: shuffle([pick.form, ...wrong]),
    });
  });
  return questions;
}

/** One of each spelling: je parle and il parle share "parle". */
function distinct(forms: StoredForm[]) {
  const seen = new Set<string>();
  return forms.filter((f) => !seen.has(f.form) && seen.add(f.form));
}
