import { getLanguage } from '@/data/languages';
import { buildable, buildSentenceQuestion, isRightBuild, sentenceTiles } from '@/data/sentence-builder';
import { word, words } from '@/test/fixtures';

const French = getLanguage('FR');
const sentence = (text: string, translation = 'English') => ({ id: '1', text, translation });

describe('sentenceTiles', () => {
  it('gives one tile per word and drops punctuation', () => {
    expect(sentenceTiles('Le chat est petit.')).toEqual(['Le', 'chat', 'est', 'petit']);
    expect(sentenceTiles('Oui, merci !')).toEqual(['Oui', 'merci']);
    expect(sentenceTiles('¿Dónde está el perro?')).toEqual(['Dónde', 'está', 'el', 'perro']);
  });

  it('splits French elisions into their own tile', () => {
    expect(sentenceTiles("L'homme est grand.")).toEqual(["L'", 'homme', 'est', 'grand']);
    expect(sentenceTiles('C’est un gros chien.')).toEqual(["C'", 'est', 'un', 'gros', 'chien']);
    expect(sentenceTiles("Je n'aime pas ça.")).toEqual(['Je', "n'", 'aime', 'pas', 'ça']);
  });

  it("keeps words that only contain an apostrophe whole", () => {
    expect(sentenceTiles("Il fait beau aujourd'hui.")).toEqual(['Il', 'fait', 'beau', "aujourd'hui"]);
    expect(sentenceTiles("Quelqu'un chante.")).toEqual(["Quelqu'un", 'chante']);
  });

  it('keeps hyphenated words whole', () => {
    expect(sentenceTiles('Est-ce que tu viens ?')).toEqual(['Est-ce', 'que', 'tu', 'viens']);
  });
});

describe('buildable', () => {
  it('needs two to eight tiles and a translation', () => {
    expect(buildable(sentence('Bonjour.'))).toBe(false);
    expect(buildable(sentence('Je mange.'))).toBe(true);
    expect(buildable(sentence('Un deux trois quatre cinq six sept huit neuf.'))).toBe(false);
    expect(buildable(sentence('Je mange.', ' '))).toBe(false);
  });
});

describe('isRightBuild', () => {
  it('ignores case but not order or accents', () => {
    expect(isRightBuild(['le', 'chat'], ['Le', 'chat'])).toBe(true);
    expect(isRightBuild(['chat', 'Le'], ['Le', 'chat'])).toBe(false);
    expect(isRightBuild(['Le', 'chat'], ['Le', 'chat', 'dort'])).toBe(false);
    expect(isRightBuild(['ou'], ['où'])).toBe(false);
  });
});

describe('buildSentenceQuestion', () => {
  const chat = word({ word: 'Chat', meaning: 'Cat', gender: 'M' });
  const deck = [...words(10, { kind: 'Noun' }), word({ word: 'Grand', kind: 'Adjective' })];

  it('banks every answer tile and up to three wrong ones', () => {
    const q = buildSentenceQuestion(chat, [sentence('Le chat est petit.', 'The cat is small.')], [], deck, French)!;
    expect(q.answer).toEqual(['Le', 'chat', 'est', 'petit']);
    expect(q.bank).toHaveLength(7);
    expect([...q.bank].sort()).toEqual(expect.arrayContaining([...q.answer].sort()));
  });

  it('swaps in the other article, matching its capital', () => {
    const q = buildSentenceQuestion(chat, [sentence('Le chat dort.')], [], deck, French)!;
    expect(q.bank).toContain('La');
  });

  it('never adds a wrong tile that reads like an answer tile', () => {
    const lookalikes = [word({ word: 'Chat', kind: 'Noun' }), word({ word: 'Est', kind: 'Verb' }), word({ word: 'Petit', kind: 'Adjective' })];
    for (let i = 0; i < 20; i++) {
      const q = buildSentenceQuestion(chat, [sentence('Le chat est petit.')], lookalikes, deck, French)!;
      const wrong = q.bank.filter((t) => !q.answer.includes(t));
      for (const tile of wrong) expect(q.answer.map((a) => a.toLowerCase())).not.toContain(tile.toLowerCase());
      expect(new Set(q.bank.map((t) => t.toLowerCase())).size).toBe(q.bank.length);
    }
  });

  it('leaves out phrases, which would be more than one tile', () => {
    const phrases = words(5, { word: 'Bon appétit', kind: 'Noun' });
    const q = buildSentenceQuestion(chat, [sentence('Le chat dort.')], phrases, [], French)!;
    expect(q.bank).not.toContain('bon appétit');
  });

  it('picks only from buildable sentences, and gives up without one', () => {
    expect(buildSentenceQuestion(chat, [sentence('Chat.')], [], deck, French)).toBeUndefined();
    const q = buildSentenceQuestion(chat, [sentence('Chat.'), sentence('Le chat dort.')], [], deck, French)!;
    expect(q.sentence.text).toBe('Le chat dort.');
  });
});
