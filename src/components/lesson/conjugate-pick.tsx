import { useState } from 'react';
import { View } from 'react-native';

import { AnswerTile, CheckButton, MascotPrompt, type Feedback, type TileState } from '@/components/lesson/shared';
import { speak } from '@/components/speak-button';
import { Panel } from '@/components/sticker';
import { Txt } from '@/components/text';
import type { ConjugateQuestion } from '@/data/conjugate';
import { tenseName } from '@/data/conjugations';
import { gloss, lowerFirst } from '@/data/lesson';
import { RarityInfo } from '@/data/rarity';
import { useLanguage } from '@/state/language';
import { Font } from '@/theme/fonts';
import { Radius, Space, Stroke } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Props = {
  question: ConjugateQuestion;
  /** A second go at a question answered wrong earlier in the round. */
  retry?: boolean;
  onAnswer: (right: boolean, feedback: Feedback) => void;
};

/** Conjugate: the verb's card with a tense and a pronoun, and four of its forms (from every tense) to pick from. */
export function ConjugatePick({ question: q, retry, onAnswer }: Props) {
  const p = usePalette();
  const { language } = useLanguage();
  const [sel, setSel] = useState<string | null>(null);
  const [answered, setAnswered] = useState(false);
  const right = answered && sel === q.form;
  const tense = tenseName(q.tense);
  // German keeps its capitals; the others read lower-case.
  const infinitive = language.code === 'DE' ? q.verb.word : lowerFirst(q.verb.word);
  // An elided pronoun (j') runs straight into the blank.
  const joined = q.pronoun.endsWith("'");

  const check = () => {
    if (sel === null || answered) return;
    setAnswered(true);
    const isRight = sel === q.form;
    speak(q.phrase, language.locale);
    onAnswer(
      isRight,
      isRight
        ? { right: true, title: 'Nice!', text: `${q.phrase} · ${tense.toLowerCase()} of ${infinitive}` }
        : { right: false, title: 'Almost —', text: `it's ${q.phrase} in the ${tense.toLowerCase()}.${retry ? '' : " We'll come back to it."}` }
    );
  };

  const stateOf = (o: string): TileState => {
    if (!answered) return sel === o ? 'selected' : 'idle';
    if (o === q.form) return 'right';
    return sel === o ? 'wrong' : 'faded';
  };

  return (
    <>
      <MascotPrompt text="Pick the right form!" pose="think" />

      <View style={{ flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Panel fill={RarityInfo[q.verb.rarity].color} radius={28} style={{ width: 290, maxWidth: '100%', padding: 10 }}>
          <View
            style={{
              alignItems: 'center',
              gap: Space[1],
              paddingTop: 18,
              paddingHorizontal: 14,
              paddingBottom: 20,
              backgroundColor: p.paper,
              borderColor: p.line,
              borderWidth: Stroke[2],
              borderRadius: 20,
            }}>
            <View style={{ paddingVertical: 2, paddingHorizontal: 10, backgroundColor: p.white, borderColor: p.line, borderWidth: Stroke[1], borderRadius: Radius.pill }}>
              <Txt color={p.onBright} style={{ fontFamily: Font.body900, fontSize: 11, lineHeight: 14, letterSpacing: 0.66 }}>
                {tense.toUpperCase()}
              </Txt>
            </View>
            <Txt
              color={p.onBright}
              numberOfLines={1}
              adjustsFontSizeToFit
              accessibilityLanguage={language.locale}
              style={{ marginTop: 6, fontFamily: Font.display600, fontSize: 40, lineHeight: 44, textAlign: 'center' }}>
              {infinitive}
            </Txt>
            <Txt color={p.onBrightMuted} style={{ fontFamily: Font.body800, fontSize: 15, lineHeight: 20 }}>
              {gloss(q.verb).toLowerCase()}
            </Txt>
            <View aria-hidden style={{ alignSelf: 'stretch', marginTop: Space[3], marginBottom: 14, borderTopWidth: Stroke[2], borderColor: p.line, borderStyle: 'dashed', opacity: 0.25 }} />
            <View
              accessible
              accessibilityLabel={answered ? q.phrase : `${q.pronoun}, blank`}
              accessibilityLanguage={language.locale}
              style={{ flexDirection: 'row', alignItems: 'center', gap: joined ? 4 : 10 }}>
              <View style={{ paddingVertical: 6, paddingHorizontal: 14, backgroundColor: p.grape, borderColor: p.line, borderWidth: Stroke[2], borderRadius: Radius.pill }}>
                <Txt color={p.onBright} style={{ fontFamily: Font.display600, fontSize: 24, lineHeight: 28 }}>
                  {q.pronoun}
                </Txt>
              </View>
              <View
                style={{
                  flexShrink: 1,
                  minWidth: 110,
                  height: 44,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: 12,
                  backgroundColor: answered ? (right ? p.leaf : p.sunshine) : sel === null ? p.white : p.pinkSoft,
                  borderColor: p.line,
                  borderWidth: Stroke[2],
                  borderStyle: sel === null && !answered ? 'dashed' : 'solid',
                  borderRadius: 14,
                }}>
                <Txt
                  color={sel === null && !answered ? p.inkMuted : p.onBright}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={{ fontFamily: Font.display600, fontSize: 24, lineHeight: 28 }}>
                  {answered ? q.form : (sel ?? '?')}
                </Txt>
              </View>
            </View>
          </View>
        </Panel>
      </View>

      <View accessibilityRole="radiogroup" accessibilityLabel="Answers" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Space[3] }}>
        {q.options.map((o) => (
          <AnswerTile key={o} label={o} french state={stateOf(o)} disabled={answered} height={64} style={{ width: '47%', flexGrow: 1 }} onPress={() => setSel(o)} />
        ))}
      </View>

      <CheckButton enabled={sel !== null && !answered} onPress={check} />
    </>
  );
}
