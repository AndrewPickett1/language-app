import { splitForm, tenseName } from '@/data/conjugations';

describe('tenseName', () => {
  it('names the stored tenses', () => {
    expect(tenseName('present')).toBe('Present');
    expect(tenseName('passe_compose')).toBe('Passé composé');
    expect(tenseName('konjunktiv_ii')).toBe('Konjunktiv II');
  });

  it('falls back to the stored name, spaced and capitalised', () => {
    expect(tenseName('plus_que_parfait')).toBe('Plus que parfait');
  });
});

describe('splitForm', () => {
  it('splits a regular form at the end of the shared stem', () => {
    expect(splitForm('parlons', 'parler')).toEqual({ stem: 'parl', ending: 'ons' });
    expect(splitForm('allons', 'aller')).toEqual({ stem: 'all', ending: 'ons' });
  });

  it("gives a form that shares nothing with the infinitive no ending", () => {
    expect(splitForm('vais', 'aller')).toEqual({ stem: 'vais', ending: '' });
  });

  it('compares without case but keeps the form as written', () => {
    expect(splitForm('Parlons', ' Parler ')).toEqual({ stem: 'Parl', ending: 'ons' });
  });
});
