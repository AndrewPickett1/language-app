/**
 * How advanced a word is (`words.experience_level`, null until tagged) or the level a learner is at
 * (`profiles.experience_level`). Mirrors the database's `experience_level` enum, so keep the two in step.
 */
export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';

export const ExperienceLevelOrder: ExperienceLevel[] = ['beginner', 'intermediate', 'advanced'];

export const ExperienceLevelName: Record<ExperienceLevel, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

/** Reads a level from the database, or null for an untagged word or an unknown value. */
export function toExperienceLevel(value: unknown): ExperienceLevel | null {
  return ExperienceLevelOrder.includes(value as ExperienceLevel) ? (value as ExperienceLevel) : null;
}
