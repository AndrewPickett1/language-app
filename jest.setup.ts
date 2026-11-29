// The pure modules in src/data import helpers from files that create the Supabase client (word-progress,
// gender-nouns), which would pull in AsyncStorage and the .env keys. Tests never talk to Supabase.
jest.mock('@/utils/supabase', () => ({ supabase: {} }));
