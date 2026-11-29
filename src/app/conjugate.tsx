import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { LottoMascot } from '@/components/art/lotto-mascot';
import { ConjugatePick } from '@/components/lesson/conjugate-pick';
import { FeedbackSheet, type Feedback } from '@/components/lesson/shared';
import { PullEarnedPopup } from '@/components/pull-earned-popup';
import { Screen, ScreenHeader, goBack } from '@/components/screen';
import { StreakPopup } from '@/components/streak-popup';
import { PillButton } from '@/components/sticker';
import { Txt } from '@/components/text';
import { buildConjugateRound, type ConjugateQuestion } from '@/data/conjugate';
import { Pronouns } from '@/data/pronouns';
import { selectStudyWords } from '@/data/study-words';
import type { Word } from '@/data/words';
import { useGame } from '@/state/game';
import { useLanguage } from '@/state/language';
import { useLotto } from '@/state/lotto';
import { useMyWords } from '@/state/my-words';
import { useStreak } from '@/state/streak';
import { Font } from '@/theme/fonts';
import { Radius, Space, Stroke } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';
import { fetchVerbForms, type StoredForm } from '@/utils/conjugations';
import type { BonusPullRow } from '@/utils/lotto';

type Loaded = { key: string; forms: Map<string, StoredForm[]>; error: string | null };

/** Conjugate: a verb from the learner's words, a pronoun and a tense, and the right form to pick from four. */
export default function ConjugateScreen() {
  const { language } = useLanguage();
  const myWords = useMyWords();
  const [loaded, setLoaded] = useState<Loaded>();
  const [round, setRound] = useState(0);
  const verbs = myWords.words.filter((w) => w.type === 'Verb');
  const ids = verbs.map((w) => w.id).join(',');
  // A fresh round each time, so every session draws new verbs, persons and tenses.
  const key = `${language.code}-${ids}-${round}`;

  useEffect(() => {
    if (myWords.loading) return;
    let live = true;
    fetchVerbForms(ids ? ids.split(',') : []).then(
      (forms) => live && setLoaded({ key, forms, error: null }),
      (e: Error) => live && setLoaded({ key, forms: new Map(), error: e.message })
    );
    return () => {
      live = false;
    };
  }, [ids, key, myWords.loading]);

  const current = loaded?.key === key ? loaded : undefined;
  if (!current || myWords.loading) return <ConjugateMessage title="Warming up…" detail={`Getting your ${language.name} verbs ready.`} loading />;
  if (current.error) return <ConjugateMessage title="Couldn't load" detail={`We couldn't load your verbs. ${current.error}`} />;
  const pool = verbs.filter((w) => current.forms.has(w.id));
  if (pool.length === 0) {
    return <ConjugateMessage title="No verbs yet" detail={`Pull a capsule or finish a lesson to get some ${language.name} verbs to conjugate.`} />;
  }
  return <ConjugateSession key={key} pool={pool} forms={current.forms} onAgain={() => setRound((r) => r + 1)} />;
}

type Stats = { combo: number; right: number; total: number };
/** A question, and whether it's the second go at one answered wrong. */
type Asked = { question: ConjugateQuestion; retry?: boolean };

function ConjugateSession({ pool, forms, onAgain }: { pool: Word[]; forms: Map<string, StoredForm[]>; onAgain: () => void }) {
  const p = usePalette();
  const { language } = useLanguage();
  const game = useGame();
  const lotto = useLotto();
  const streak = useStreak();
  const myWords = useMyWords();
  const [bonus, setBonus] = useState<BonusPullRow | null>(null);
  // Built once, so a refresh of My words mid-round doesn't reshuffle the questions.
  const [questions, setQuestions] = useState<Asked[]>(() =>
    buildConjugateRound(selectStudyWords('conjugate', pool, myWords.progress), forms, Pronouns[language.code]).map((question) => ({ question }))
  );
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [stats, setStats] = useState<Stats>({ combo: 0, right: 0, total: 0 });

  if (index >= questions.length) {
    return (
      <>
        <ConjugateMessage title="Session done!" detail={`You got ${stats.right} of ${stats.total} right.`} onAgain={onAgain} />
        {streak.streakPopup ? (
          <StreakPopup reason={streak.streakPopup} streak={streak.streak} onClose={streak.closeStreakPopup} />
        ) : (
          bonus && <PullEarnedPopup source="study" pulls={bonus.current_lotto_pulls} maxPulls={bonus.max_lotto_pulls} onClose={() => setBonus(null)} />
        )}
      </>
    );
  }

  const { question, retry } = questions[index];
  const done = index + (feedback ? 1 : 0);

  // Answers count toward the verb itself. A wrong one comes back once at the end of the round.
  const answer = (right: boolean, next: Feedback) => {
    Haptics.notificationAsync(right ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
    game.recordAnswer(question.verb.id, right);
    setStats((s) => ({ combo: right ? s.combo + 1 : 0, right: s.right + (right ? 1 : 0), total: s.total + 1 }));
    if (!right && !retry) setQuestions((qs) => [...qs, { question: { ...question, key: `${question.key}-retry` }, retry: true }]);
    setFeedback(next);
  };

  const advance = () => {
    setFeedback(null);
    const next = index + 1;
    setIndex(next);
    if (next < questions.length) return;
    lotto
      .claimBonus('study')
      .then((row) => row.granted && setBonus(row))
      .catch((e: Error) => console.warn(`Couldn't claim the bonus pull: ${e.message}`));
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen style={{ gap: Space[4] }}>
        <ScreenHeader
          kind="close"
          backLabel="Quit study session"
          fallback="/exercises"
          center={
            <View
              accessibilityRole="progressbar"
              accessibilityLabel="Session progress"
              accessibilityValue={{ min: 0, max: questions.length, now: done }}
              style={{ flex: 1, height: 22, padding: 3, backgroundColor: p.surfaceSunken, borderColor: p.line, borderWidth: Stroke[2], borderRadius: Radius.pill }}>
              <View style={{ height: '100%', width: `${(done / questions.length) * 100}%`, minWidth: 10, backgroundColor: p.pink, borderRadius: Radius.pill }} />
            </View>
          }
          trailing={
            <Txt variant="label" accessibilityLabel={`${stats.combo} in a row`} style={{ fontFamily: Font.body900, fontSize: 15, lineHeight: 20 }}>
              ×{stats.combo}
            </Txt>
          }
        />

        <ConjugatePick key={question.key} question={question} retry={retry} onAnswer={answer} />
      </Screen>

      {feedback && <FeedbackSheet feedback={{ ...feedback, cta: index + 1 >= questions.length ? 'Finish' : undefined }} onNext={advance} />}
    </View>
  );
}

function ConjugateMessage({ title, detail, loading = false, onAgain }: { title: string; detail: string; loading?: boolean; onAgain?: () => void }) {
  const p = usePalette();
  return (
    <Screen style={{ alignItems: 'center', justifyContent: 'center', gap: Space[6] }}>
      <LottoMascot line={p.line} width={180} />
      <View style={{ alignItems: 'center', gap: Space[2] }}>
        <Txt variant="displayXl" accessibilityRole="header" style={{ textAlign: 'center' }}>
          {title}
        </Txt>
        <Txt variant="bodyLg" style={{ textAlign: 'center' }}>
          {detail}
        </Txt>
      </View>
      {!loading && (
        <View style={{ alignSelf: 'stretch', flexDirection: 'row', gap: 10 }}>
          <PillButton label={onAgain ? 'Done' : 'Back to Study'} fill={onAgain ? p.white : p.leaf} style={{ flex: 1 }} onPress={() => goBack('/exercises')} />
          {onAgain && <PillButton label="Play again" fill={p.leaf} style={{ flex: 1.4 }} onPress={onAgain} />}
        </View>
      )}
    </Screen>
  );
}
