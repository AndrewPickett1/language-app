import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { CheckButton, type Feedback } from '@/components/lesson/shared';
import { speak } from '@/components/speak-button';
import { Panel, Sticker } from '@/components/sticker';
import { Txt } from '@/components/text';
import { isRightBuild, type SentenceQuestion } from '@/data/sentence-builder';
import { useLanguage } from '@/state/language';
import { Font } from '@/theme/fonts';
import { Space, Stroke } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Props = {
  question: SentenceQuestion;
  /** A second go at a question answered wrong earlier in the round. */
  retry?: boolean;
  onAnswer: (right: boolean, feedback: Feedback) => void;
};

const TileHeight = 52;
/** The answer area is ruled like a notebook, one line per row of tiles. */
const RowHeight = 64;
const Rows = 3;

/**
 * Build the sentence: the English in a sky bubble, and the sentence's words (with a few wrong ones) in a bank
 * below. Tapping a bank tile says it and puts it on the lines, tapping a placed tile sends it back, and Check
 * compares the order.
 */
export function SentenceBuild({ question: q, retry, onAnswer }: Props) {
  const p = usePalette();
  const { language } = useLanguage();
  // Bank indexes, in the order they were placed, so a repeated word still points at its own tile.
  const [placed, setPlaced] = useState<number[]>([]);
  const [answered, setAnswered] = useState(false);
  const right = answered && isRightBuild(placed.map((i) => q.bank[i]), q.answer);
  const shift = useSharedValue(0);
  const shiftStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shift.get() }] }));

  useEffect(() => {
    if (!answered || right) return;
    shift.set(withSequence(withTiming(-6, { duration: 50 }), withRepeat(withTiming(6, { duration: 100 }), 3, true), withTiming(0, { duration: 50 })));
  }, [answered, right, shift]);

  const check = () => {
    if (placed.length === 0 || answered) return;
    setAnswered(true);
    const isRight = isRightBuild(placed.map((i) => q.bank[i]), q.answer);
    speak(q.sentence.text, language.locale);
    onAnswer(
      isRight,
      isRight
        ? { right: true, title: 'Nicely built!', text: `${q.sentence.text} = ${q.sentence.translation}` }
        : { right: false, title: 'Almost —', text: `it's “${q.sentence.text}”${retry ? '' : " We'll come back to it."}` }
    );
  };

  const placedFill = answered ? (right ? p.leaf : p.pinkSoft) : p.white;

  return (
    <>
      <Txt variant="title" accessibilityRole="header" style={{ fontSize: 26, lineHeight: 30 }}>
        Build it in {language.name}
      </Txt>

      <View style={{ flexDirection: 'row' }}>
        <Panel fill={p.skySoft} radius={26} style={{ maxWidth: '100%', paddingVertical: 14, paddingHorizontal: 18, borderBottomLeftRadius: 8 }}>
          <Txt variant="caption" color={p.onBright}>
            English
          </Txt>
          <Txt color={p.onBright} style={{ fontFamily: Font.display600, fontSize: 22, lineHeight: 28 }}>
            {q.sentence.translation}
          </Txt>
        </Panel>
      </View>

      <Animated.View accessibilityLabel="Your sentence" style={[{ minHeight: RowHeight * Rows }, shiftStyle]}>
        <View aria-hidden pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
          {Array.from({ length: Rows }, (_, i) => (
            <View key={i} style={{ height: RowHeight, borderBottomWidth: Stroke[2], borderColor: p.line, borderStyle: 'dashed', opacity: 0.2 }} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: RowHeight - TileHeight, columnGap: Space[2], paddingTop: 4 }}>
          {placed.map((i) => (
            <Tile
              key={i}
              text={q.bank[i]}
              fill={placedFill}
              label={`Remove ${q.bank[i]}`}
              disabled={answered}
              onPress={() => setPlaced((list) => list.filter((x) => x !== i))}
            />
          ))}
        </View>
      </Animated.View>

      <View style={{ flex: 1, minHeight: 0, justifyContent: 'center' }}>
        <View accessibilityLabel="Word bank" style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: Space[3], columnGap: Space[2] }}>
          {q.bank.map((text, i) =>
            placed.includes(i) ? (
              // The used tile leaves its outline behind, so the bank doesn't reflow.
              <View
                key={i}
                aria-hidden
                style={{ height: TileHeight, justifyContent: 'center', paddingHorizontal: 14, backgroundColor: p.surfaceSunken, borderColor: p.surfaceSunken, borderWidth: Stroke[2], borderRadius: 16 }}>
                <Txt style={{ fontFamily: Font.display600, fontSize: 21, lineHeight: 25, opacity: 0 }}>{text}</Txt>
              </View>
            ) : (
              <Tile
                key={i}
                text={text}
                fill={p.white}
                label={text}
                disabled={answered}
                onPress={() => {
                  setPlaced((list) => [...list, i]);
                  // Each word is said as it's placed, so you hear the sentence come together.
                  speak(text, language.locale);
                }}
              />
            )
          )}
        </View>
      </View>

      <CheckButton enabled={placed.length > 0 && !answered} onPress={check} />
    </>
  );
}

function Tile({ text, fill, label, disabled, onPress }: { text: string; fill: string; label: string; disabled: boolean; onPress: () => void }) {
  const p = usePalette();
  const { language } = useLanguage();
  return (
    <Sticker
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityLanguage={language.locale}
      fill={fill}
      radius={16}
      disabled={disabled}
      onPress={onPress}
      style={{ height: TileHeight, justifyContent: 'center', paddingHorizontal: 14 }}>
      <Txt color={p.onBright} style={{ fontFamily: Font.display600, fontSize: 21, lineHeight: 25 }}>
        {text}
      </Txt>
    </Sticker>
  );
}
