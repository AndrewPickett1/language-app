import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { Capsule } from '@/components/art/capsule';
import { LottoMascot } from '@/components/art/lotto-mascot';
import { ChoiceQuiz } from '@/components/lesson/choice-quiz';
import { ConceptLesson } from '@/components/lesson/concept-lesson';
import { ConceptLessons } from '@/components/lesson/concepts';
import { FormPick } from '@/components/lesson/form-pick';
import { GenderPick } from '@/components/lesson/gender-pick';
import { MatchPairs } from '@/components/lesson/match-pairs';
import { MeetWord } from '@/components/lesson/meet-word';
import { ModuleDone, PullOrLater } from '@/components/lesson/module-done';
import { FeedbackSheet, type Feedback } from '@/components/lesson/shared';
import { VerbIntro } from '@/components/lesson/verb-intro';
import { MasteryMoment } from '@/components/mastery/mastery-moment';
import { WordsGrew } from '@/components/mastery/words-grew';
import { goBack, Screen, ScreenHeader } from '@/components/screen';
import { StreakPopup } from '@/components/streak-popup';
import { PillButton } from '@/components/sticker';
import { Txt } from '@/components/text';
import type { LanguageCode } from '@/data/languages';
import { buildLesson, RetryKinds, withoutListening, type LessonWord, type Step } from '@/data/lesson';
import { hasChanged, masteryRewards } from '@/data/mastery';
import { Pronouns } from '@/data/pronouns';
import { buildVerbLesson, isVerbModule, verbDrill, type VerbDrill } from '@/data/verb-lesson';
import { useLanguage } from '@/state/language';
import { useMyWords } from '@/state/my-words';
import { useStreak } from '@/state/streak';
import { Font } from '@/theme/fonts';
import { Radius, Space, Stroke } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';
import { fetchConjugation } from '@/utils/conjugations';
import { fetchLesson, fetchLessonDeck, useFinishModule, type Lesson } from '@/utils/modules';
import { sendWordResults, type AnswerKind, type WordResult } from '@/utils/word-stats';

type Loaded = { id: string; lesson: Lesson | null; deck: LessonWord[]; drills: VerbDrill[]; error: string | null };

/**
 * A module whose words are all verbs drills their conjugations (unless it opts out with `drillConjugations`),
 * so it needs each verb's stored forms. Verbs without enough of them are left out, and with none left the
 * module runs as an ordinary word lesson.
 */
async function fetchDrills(lesson: Lesson, language: LanguageCode): Promise<VerbDrill[]> {
  if (lesson.type !== 'Exercise' || !lesson.drillConjugations || !isVerbModule(lesson.words)) return [];
  const conjugations = await Promise.all(lesson.words.map((w) => fetchConjugation(w).catch(() => undefined)));
  return lesson.words.flatMap((verb, i) => {
    const forms = verbDrill(verb, conjugations[i], Pronouns[language]);
    return forms.length > 0 ? [{ verb, forms }] : [];
  });
}

/**
 * A Learn module, opened from the level map. An Exercise module teaches its words through the Level 1
 * exercise types. A Lesson module walks through a concept on slides instead.
 */
export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { language } = useLanguage();
  const [loaded, setLoaded] = useState<Loaded>();

  useEffect(() => {
    let live = true;
    // The deck only supplies wrong answers and gender practice, so a lesson still runs without it.
    const lessonWithDrills = fetchLesson(id).then(async (lesson) => ({ lesson, drills: await fetchDrills(lesson, language.code) }));
    Promise.all([lessonWithDrills, fetchLessonDeck(language.name).catch((): LessonWord[] => [])])
      .then(([{ lesson, drills }, deck]): Loaded => ({ id, lesson, deck, drills, error: null }))
      .catch((e: Error): Loaded => ({ id, lesson: null, deck: [], drills: [], error: e.message }))
      .then((next) => {
        if (live) setLoaded(next);
      });
    return () => {
      live = false;
    };
  }, [id, language.name, language.code]);

  const current = loaded?.id === id ? loaded : undefined;
  if (!current) return <LessonMessage title="Opening the capsule…" detail="Getting your lesson ready." loading />;
  if (!current.lesson) return <LessonMessage title="Couldn't load" detail={`We couldn't open this module. ${current.error ?? ''}`} />;
  if (current.lesson.type === 'Lesson') {
    const slides = current.lesson.lessonKey ? ConceptLessons[current.lesson.lessonKey] : undefined;
    if (!slides) return <LessonMessage title="Nothing here yet" detail="This lesson isn't in this version of the app yet." />;
    return <ConceptLesson lesson={current.lesson} slides={slides} />;
  }
  if (current.lesson.words.length === 0) return <LessonMessage title="Nothing here yet" detail="This module doesn't have any words yet." />;
  // Built once, so nothing reshuffles mid-lesson.
  return <LessonSession lesson={current.lesson} deck={current.deck} drills={current.drills} />;
}

type Stats = { combo: number; best: number; right: number; total: number };

function LessonSession({ lesson, deck, drills }: { lesson: Lesson; deck: LessonWord[]; drills: VerbDrill[] }) {
  const p = usePalette();
  const { language } = useLanguage();
  const streak = useStreak();
  const { finish, earnedPull, growth } = useFinishModule(lesson.id);
  const myWords = useMyWords();
  // After Module done: how the words grew, with a mastery moment for each newly mastered word.
  const [showGrowth, setShowGrowth] = useState(false);
  const [moments, setMoments] = useState<{ queue: string[]; at: number; fromRow?: boolean } | null>(null);
  const [steps, setSteps] = useState<Step[]>(() => (drills.length > 0 ? buildVerbLesson(drills) : buildLesson(lesson.words, deck, language)));
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [stats, setStats] = useState<Stats>({ combo: 0, best: 0, right: 0, total: 0 });
  const teachesArticles = lesson.words.some((w) => w.kind === 'Article');
  const firstGender = steps.findIndex((s) => s.kind === 'gender');
  // Answers for user_words. The module's words only become the learner's when it's finished, so they're
  // sent then (or, for words already owned, when the learner quits). Meet the word isn't a question, so it sends nothing.
  const seen = useRef<WordResult[]>([]);

  useEffect(() => {
    const pending = seen.current;
    return () => {
      sendWordResults(pending.splice(0));
    };
  }, []);

  // A conjugated form's answers count toward its verb. Listen & pick is recall; every other step picks
  // from options, so it's recognition. TODO: send 'production' from typing steps once a lesson has them.
  const record = (right: boolean, word: LessonWord, kind: AnswerKind = 'recognition') => {
    seen.current.push({ wordId: word.formOf ?? word.id, correct: right, kind });
    setStats((s) => {
      const combo = right ? s.combo + 1 : 0;
      return { combo, best: Math.max(s.best, combo), right: s.right + (right ? 1 : 0), total: s.total + 1 };
    });
  };

  // A wrong answer comes back once at the end of the lesson.
  const answer = (right: boolean, next: Feedback) => {
    const step = steps[index];
    if (step.kind === 'gender') record(right, step.noun);
    else if (step.kind === 'listen') record(right, step.word, 'recall');
    else if (step.kind === 'meaning' || step.kind === 'pick' || step.kind === 'form') record(right, step.word);
    if (!right && !step.retry && RetryKinds.includes(step.kind)) {
      setSteps((s) => [...s, { ...step, key: `${step.key}-retry`, retry: true }]);
    }
    setFeedback(next);
  };

  const accuracy = stats.total ? Math.round((stats.right / stats.total) * 100) : null;

  const advance = () => {
    setFeedback(null);
    const next = index + 1;
    setIndex(next);
    // Finishing records the module as done and keeps the streak. The first time, it also earns a pull.
    if (next >= steps.length) finish(accuracy, seen.current.splice(0));
  };

  if (index >= steps.length) {
    const changes = growth?.words.filter(hasChanged) ?? [];
    const mastered = changes.filter((c) => c.newlyMastered).map((c) => c.wordId);
    const rewards = growth ? masteryRewards(mastered, growth) : {};
    const wordFor = (id: string) => lesson.words.find((w) => w.id === id) ?? deck.find((w) => w.id === id) ?? myWords.words.find((w) => w.id === id);
    const momentId = moments?.queue[moments.at];
    const momentWord = momentId ? wordFor(momentId) : undefined;

    return (
      <>
        {showGrowth ? (
          <WordsGrew
            heading={`Level ${lesson.unit} · ${lesson.title}`}
            changes={changes}
            wordFor={wordFor}
            onOpenMastery={(id) => setMoments({ queue: [id], at: 0, fromRow: true })}
            footer={earnedPull ? <PullOrLater /> : <PillButton label="Continue" fill={p.pink} style={{ minHeight: 60 }} onPress={() => goBack('/level-map')} />}
          />
        ) : (
          <ModuleDone
            unit={lesson.unit}
            title={lesson.title}
            words={lesson.words}
            bestCombo={stats.best}
            accuracy={accuracy}
            earnedPull={earnedPull}
            onContinue={
              changes.length > 0
                ? () => {
                    setShowGrowth(true);
                    if (mastered.length > 0) setMoments({ queue: mastered, at: 0 });
                  }
                : undefined
            }
          />
        )}
        {!showGrowth && streak.streakPopup && <StreakPopup reason={streak.streakPopup} streak={streak.streak} onClose={streak.closeStreakPopup} />}
        {moments && momentId && momentWord && (
          <MasteryMoment
            key={momentId}
            word={momentWord}
            progress={myWords.progress}
            reward={rewards[momentId] ?? { pull: false, guarantee: false, total: growth?.masteredTotal ?? 0 }}
            position={moments.queue.length > 1 ? `${moments.at + 1} of ${moments.queue.length}` : undefined}
            nextLabel={moments.at + 1 < moments.queue.length ? 'Next word' : moments.fromRow ? 'Back to your words' : 'See how your words grew'}
            onNext={() => setMoments(moments.at + 1 < moments.queue.length ? { ...moments, at: moments.at + 1 } : null)}
          />
        )}
      </>
    );
  }

  const step = steps[index];
  const done = index + (feedback ? 1 : 0);

  return (
    <View style={{ flex: 1 }}>
      <Screen style={{ gap: 14 }}>
        <ScreenHeader
          kind="close"
          backLabel="Quit lesson"
          fallback="/level-map"
          center={
            <View
              accessibilityRole="progressbar"
              accessibilityLabel="Lesson progress"
              accessibilityValue={{ min: 0, max: steps.length, now: done }}
              style={{ flex: 1, height: 22, padding: 3, backgroundColor: p.surfaceSunken, borderColor: p.line, borderWidth: Stroke[2], borderRadius: Radius.pill }}>
              <View style={{ height: '100%', width: `${(done / steps.length) * 100}%`, minWidth: 10, backgroundColor: p.pink, borderRadius: Radius.pill }} />
            </View>
          }
          trailing={step.kind === 'meet' || step.kind === 'verb' ? <NewBadge /> : <ComboChip combo={stats.combo} />}
        />

        {step.kind === 'meet' && (
          <MeetWord key={step.key} word={step.word} onDone={advance} />
        )}
        {step.kind === 'verb' && (
          <VerbIntro key={step.key} verb={step.verb} onDone={advance} />
        )}
        {(step.kind === 'meaning' || step.kind === 'pick' || step.kind === 'listen') && (
          <ChoiceQuiz key={step.key} kind={step.kind} word={step.word} options={step.options} retry={step.retry} onAnswer={answer} onCantListen={() => setSteps((s) => withoutListening(s, index))} />
        )}
        {step.kind === 'gender' && (
          <GenderPick key={step.key} noun={step.noun} indefinite={step.indefinite} ruleFirst={teachesArticles && index === firstGender} onAnswer={answer} />
        )}
        {step.kind === 'form' && (
          <FormPick key={step.key} word={step.word} pronoun={step.pronoun} form={step.form} options={step.options} retry={step.retry} onAnswer={answer} />
        )}
        {step.kind === 'match' && (
          <MatchPairs
            key={step.key}
            words={step.words}
            onTry={(right, id) => {
              const word = step.words.find((w) => w.id === id);
              if (word) record(right, word);
            }}
            onDone={setFeedback}
          />
        )}
      </Screen>

      {feedback && <FeedbackSheet feedback={feedback} onNext={advance} />}
    </View>
  );
}

function NewBadge() {
  const p = usePalette();
  return (
    <View style={{ paddingVertical: 3, paddingHorizontal: 10, backgroundColor: p.tangerine, borderColor: p.line, borderWidth: Stroke[2], borderRadius: Radius.pill }}>
      <Txt variant="caption" color={p.onBright} style={{ fontFamily: Font.body900 }}>
        New
      </Txt>
    </View>
  );
}

/** Answers in a row, on a little capsule. */
function ComboChip({ combo }: { combo: number }) {
  const p = usePalette();
  return (
    <View
      accessibilityLabel={`${combo} in a row`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 2, paddingLeft: 4, paddingRight: 9, backgroundColor: p.white, borderColor: p.line, borderWidth: Stroke[2], borderRadius: Radius.pill }}>
      <Capsule color={p.pink} line={p.line} size={22} shine={false} stroke={5} />
      <Txt style={{ fontFamily: Font.body900, fontSize: 15, lineHeight: 20 }}>×{combo}</Txt>
    </View>
  );
}

function LessonMessage({ title, detail, loading = false }: { title: string; detail: string; loading?: boolean }) {
  const p = usePalette();
  return (
    <Screen style={{ alignItems: 'center', justifyContent: 'center', gap: Space[6] }}>
      <LottoMascot line={p.line} width={180} pose={loading ? 'wave' : 'think'} />
      <View style={{ alignItems: 'center', gap: Space[2] }}>
        <Txt variant="displayLg" accessibilityRole="header" style={{ textAlign: 'center' }}>
          {title}
        </Txt>
        <Txt variant="bodyLg" style={{ textAlign: 'center' }}>
          {detail}
        </Txt>
      </View>
      {!loading && <PillButton label="Back to the map" fill={p.pink} style={{ alignSelf: 'stretch' }} onPress={() => goBack('/level-map')} />}
    </Screen>
  );
}
