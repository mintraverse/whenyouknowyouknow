/**
 * All the words on the page. Edit freely: nothing else needs to change.
 *
 * phases  the sky's time of day, by the visitor's own clock (24h, decimal hours).
 *         Each phase's lines fade in one by one, stay a little while, then fade out.
 *         A `|` marks a place a long line may wrap on a small screen (it is never shown).
 *         Lines only ever wrap at a space or a `|`, never in the middle of a Thai word
 *         (and never before a ๆ).
 * wonders short lines behind the hidden stars (night) and cloud sparkles (day).
 *         One is picked at random; none repeats until all have been seen.
 *         There is no counter on purpose: the sky should always feel like it has more.
 */

export interface Phase {
  id: string;
  /** starts at this hour (inclusive), until the next phase starts */
  from: number;
  lines: string[];
}

export const phases: Phase[] = [
  {
    id: 'morning',
    from: 5,
    lines: ['อรุณสวัสดิ์ค่ะ คุณคนดี', 'ขอให้วันนี้ใจดีกับคุณนะคะ'],
  },
  {
    id: 'afternoon',
    from: 11,
    lines: ['ขอให้ได้ทำในสิ่งที่รัก และไปถึงสิ่งที่ตั้งใจไว้นะ', 'แล้วก็มีแรงไปดูคอนเสิร์ต|วงโปรดอีกเยอะ ๆ เลย'],
  },
  {
    id: 'sunset',
    from: 16.5,
    lines: ['ขอให้คุณยิ้ม|และหัวเราะได้ทุกวัน', 'เพราะเวลาคุณหัวเราะ คุณสดใสมากเลยนะ'],
  },
  {
    id: 'evening',
    from: 19,
    lines: ['ขอให้คุณมีความสุข|กับการได้เป็นตัวเอง', 'และขอให้โลก|อ่อนโยนกับคุณเสมอนะคะ'],
  },
  {
    // late night: for whoever is still awake at 2 or 3 am
    id: 'late-night',
    from: 22,
    lines: ['วันนี้คนดีเก่งมากแล้วนะ', 'คืนนี้ขอให้หลับฝันดีนะคะ'],
  },
];

export const wonders: string[] = [
  "you're doing better than you think.",
  'hope life is being gentle with you.',
  'rest counts too.',
  'you have a really nice laugh.',
  'go see that band again. sing too loud.',
  'the world is a little softer with you in it.',
  'drink some water :)',
  'hope your hot chocolate is just the right kind of warm.',
  'quietly proud of you.',
  'thanks for bringing me back to the piano.',
  // for the tired days
  "you don't have to have it all figured out.",
  'some days, getting through the day is enough.',
  'be a little kinder to yourself, too.',
  "it's okay to have a quiet day.",
  // for someone who loves music
  'i hope they play your favourite song.',
  'hope you never run out of songs to love.',
  'may there always be a guitar within reach.',
  // for someone who used to share the sky
  'did you look up today?',
  'a little sky, in case you missed it.',
  'i hope the sky is beautiful|where you are.', // | = where it breaks if it needs two lines
  'two cities, one sky.', // a little secret (Mintra, 2026-12-22): the weather under the dial is for these two
  'even on cloudy days,|i saved a little light for you.',
  'even the source code|has something to say. :)', // a hint: the hidden note at the top of index.astro (view source)
  // and one more, especially
  'i hope something unexpectedly lovely happens to you today.',
  // for the days they doubt themselves
  'you deserve good things, too.',
  "you don't have to be strong every day.",
  "i hope you're proud of how far you've come.",
  "it's okay to take the long way home.",
  // for what they're working towards
  "i hope the things you're working towards work out.",
  'may you find joy along the way, too.',
  'i hope life surprises you in all the right ways.',
  // little everyday happiness
  'hope your favourite team wins tonight.', // forza Juve
  'may your coffee breaks be a little longer.',
  'hope you catch a sunset worth stopping for.',
  'i hope laughter finds you often.',
  'may your favourite song find you on a difficult day.',
  // things Mintra admires in them
  'i love the way you see the world.',
  'you make ordinary things interesting.',
  'i hope you never lose your curiosity.',
  "there's something lovely about the way you talk about things you love.",
  // for two humans as small as stardust
  "isn't it lovely that we get to see all this?",
  "there's still so much of the universe to discover.",
  'hope you get to see a shooting star tonight.',
  // for being themselves
  'i hope you always feel at home being yourself.',
  'stay wonderfully you.',
  'you are enough, just as you are.',
  'the world is lucky to have someone like you.',
  'i hope you never feel the need to be anyone else.',
  'being you is a lovely thing to be.',
];

/** only a cloud sparkle (daytime) can say this one; it joins the bag when a sparkle is tapped */
export const cloudOnly = 'even the clouds make a little room for your smile.';

/** said every time someone manages to tap a shooting star while it's still crossing */
export const wish = ['make a wish.', "this one's yours."];

/** behind the name "whenyouknowyouknow" in the tag: tap it, any time. Shown in the middle; a little cloud is drawn after it (page.ts) */
export const nameSecret = ['where is your cloud?'];

/**
 * Asked once per visit, after the first lines have gone and the sky has been quiet a moment,
 * only if the smile below hasn't been tapped yet. Never asked twice.
 * PAUSED for now (Mintra, 2026-12-23): see "NUDGE PAUSED" in page.ts.
 */
export const nudge = 'แล้วคุณล่ะคะ ยิ้มได้หรือยัง :)';

/** the champagne star on top of the little Christmas tree (nights of 24 and 25 Dec only) */
export const treetop = 'may all your little wishes come true.';

/** the first words on 25 December, every visit, any time of day */
export const christmas = 'merry christmas'; // a thin mint tree with a champagne star follows it (page.ts)

/** the first words on 1 January, every visit, any time of day (two tiny fireworks follow the last line: page.ts) */
export const newYear = ['another year, another sky.', 'happy new year'];

/** the first words on 15 December (the mission log's day), every visit, any time of day (two shooting stars follow: page.ts) */
export const missionDay = ['our little sky.', 'two shooting stars.'];

/** the gift day: said once after the gift has opened. Like every special day, it stands in for the day's own words */
export const giftDay = 'happy birthday :)';

/** tap the moon (full moon nights only): two lines beside it, the second after a little pause */
export const moonLines = ['the moon reminds me of you.', 'beautiful, bright, and far away.'];
