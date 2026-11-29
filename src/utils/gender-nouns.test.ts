import { getLanguage, type LanguageCode } from '@/data/languages';
import { word } from '@/test/fixtures';
import { bareNoun, genderTip, withArticle, type GenderNoun } from '@/utils/gender-nouns';

const lang = (code: LanguageCode) => getLanguage(code);
const noun = (text: string, gender: 'M' | 'F'): GenderNoun => ({ ...word({ word: text, gender }), gender, language: null });

describe('bareNoun', () => {
  it('lower-cases the stored noun, except in German', () => {
    expect(bareNoun(noun('Maison', 'F'), lang('FR'))).toBe('maison');
    expect(bareNoun(noun('Haus', 'M'), lang('DE'))).toBe('Haus');
  });
});

describe('withArticle', () => {
  it("uses each language's definite articles", () => {
    expect(withArticle(noun('Perro', 'M'), lang('ES'))).toBe('el perro');
    expect(withArticle(noun('Casa', 'F'), lang('ES'))).toBe('la casa');
    expect(withArticle(noun('Hund', 'M'), lang('DE'))).toBe('der Hund');
    expect(withArticle(noun('Katze', 'F'), lang('DE'))).toBe('die Katze');
    expect(withArticle(noun('Gato', 'M'), lang('PT'))).toBe('o gato');
    expect(withArticle(noun('Casa', 'F'), lang('PT'))).toBe('a casa');
  });

  it("elides French le/la before a vowel or a silent h, but not an aspirated one", () => {
    expect(withArticle(noun('Ami', 'M'), lang('FR'))).toBe("l'ami");
    expect(withArticle(noun('École', 'F'), lang('FR'))).toBe("l'école");
    expect(withArticle(noun('Homme', 'M'), lang('FR'))).toBe("l'homme");
    expect(withArticle(noun('Haricot', 'M'), lang('FR'))).toBe('le haricot');
    expect(withArticle(noun('Hibou', 'M'), lang('FR'))).toBe('le hibou');
    expect(withArticle(noun('Maison', 'F'), lang('FR'))).toBe('la maison');
  });

  it("uses Italian l' before a vowel and lo before s + consonant, z, gn and ps", () => {
    expect(withArticle(noun('Amico', 'M'), lang('IT'))).toBe("l'amico");
    expect(withArticle(noun('Isola', 'F'), lang('IT'))).toBe("l'isola");
    expect(withArticle(noun('Zaino', 'M'), lang('IT'))).toBe('lo zaino');
    expect(withArticle(noun('Studente', 'M'), lang('IT'))).toBe('lo studente');
    expect(withArticle(noun('Gnomo', 'M'), lang('IT'))).toBe('lo gnomo');
    expect(withArticle(noun('Psicologo', 'M'), lang('IT'))).toBe('lo psicologo');
    expect(withArticle(noun('Sole', 'M'), lang('IT'))).toBe('il sole');
    expect(withArticle(noun('Zebra', 'F'), lang('IT'))).toBe('la zebra');
  });
});

describe('genderTip', () => {
  it('flags Spanish, Italian and Portuguese nouns that break the -o/-a rule', () => {
    expect(genderTip(noun('Día', 'M'), lang('ES'))).toBe('Día ends in -a but is masculine. One to remember.');
    expect(genderTip(noun('Mano', 'F'), lang('ES'))).toBe('Mano ends in -o but is feminine.');
    expect(genderTip(noun('Problema', 'M'), lang('IT'))).toMatch(/masculine/);
    expect(genderTip(noun('Foto', 'F'), lang('PT'))).toMatch(/feminine/);
  });

  it('flags feminine French -age nouns', () => {
    expect(genderTip(noun('Plage', 'F'), lang('FR'))).toBe('Most -age words are masculine, but plage is feminine.');
    expect(genderTip(noun('Fromage', 'M'), lang('FR'))).toBeNull();
  });

  it('says nothing for nouns that follow the rule', () => {
    expect(genderTip(noun('Perro', 'M'), lang('ES'))).toBeNull();
    expect(genderTip(noun('Casa', 'F'), lang('ES'))).toBeNull();
    expect(genderTip(noun('Tisch', 'M'), lang('DE'))).toBeNull();
    // The -o/-a rule is only checked in Spanish, Italian and Portuguese.
    expect(genderTip(noun('Radio', 'F'), lang('FR'))).toBeNull();
  });
});
