import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { useAuth } from '@/state/auth';
import { supabase } from '@/utils/supabase';

export type Settings = {
  soundEffects: boolean;
  streakReminder: boolean;
  pullAlerts: boolean;
};

type Profile = {
  name: string;
  email: string;
  initials: string;
  settings: Settings;
  setSetting: (key: keyof Settings, on: boolean) => void;
  /** The learner's `profiles.allow_profanity`: null until they've been asked, or while it loads. */
  allowProfanity: boolean | null;
  setAllowProfanity: (on: boolean) => void;
};

const ProfileContext = createContext<Profile | null>(null);

/**
 * The signed-in learner's name and app settings. Only `allowProfanity` is persisted (on their `profiles`
 * row); the other settings aren't yet.
 */
export function ProfileProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [settings, setSettings] = useState<Settings>({ soundEffects: true, streakReminder: true, pullAlerts: false });
  // Kept with the learner it belongs to, so an account switch reads as null until theirs loads.
  const [saved, setSaved] = useState<{ userId: string; on: boolean | null }>();
  const allowProfanity = userId && saved?.userId === userId ? saved.on : null;

  useEffect(() => {
    if (!userId) return;
    let live = true;
    fetchAllowProfanity(userId)
      .then((on) => {
        if (live) setSaved({ userId, on });
      })
      .catch((e: Error) => console.warn(`Couldn't load the profanity setting: ${e.message}`));
    return () => {
      live = false;
    };
  }, [userId]);

  // Switches straight away, then saves it, going back if the save fails.
  const setAllowProfanity = (on: boolean) => {
    if (!userId) return;
    const before = allowProfanity;
    setSaved({ userId, on });
    saveAllowProfanity(userId, on).catch((e: Error) => {
      console.warn(`Couldn't save the profanity setting: ${e.message}`);
      setSaved({ userId, on: before });
    });
  };

  const email = user?.email ?? '';
  // The username chosen at sign-up, or the part of the email before the @.
  const name: string = user?.user_metadata?.username || email.split('@')[0];

  const profile: Profile = {
    name,
    email,
    initials: name.slice(0, 2).toUpperCase(),
    settings,
    setSetting: (key, on) => setSettings((s) => ({ ...s, [key]: on })),
    allowProfanity,
    setAllowProfanity,
  };
  return <ProfileContext value={profile}>{children}</ProfileContext>;
}

export function useProfile() {
  const profile = use(ProfileContext);
  if (!profile) throw new Error('useProfile must be used inside <ProfileProvider>');
  return profile;
}

/** The learner's `allow_profanity`. Null if they haven't been asked or have no profiles row. */
async function fetchAllowProfanity(userId: string): Promise<boolean | null> {
  const { data, error } = await supabase.from('profiles').select('allow_profanity').eq('id', userId).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.allow_profanity ?? null;
}

async function saveAllowProfanity(userId: string, on: boolean) {
  const { data: updated, error } = await supabase
    .from('profiles')
    .update({ allow_profanity: on })
    .eq('id', userId)
    .select('id');
  if (error) throw new Error(error.message);
  // RLS or a missing profile row makes the update match nothing without returning an error.
  if (updated.length === 0) throw new Error('No profiles row was updated.');
}
