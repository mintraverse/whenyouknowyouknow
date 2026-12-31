/**
 * All the words on the page. Edit freely: nothing else needs to change.
 *
 * phases  the sky's time of day, by the visitor's own clock (24h, decimal hours).
 *         Each phase has 15 sets of two lines (sunset 16), one set a day (scripts/words.ts picks it).
 *         The lines fade in one by one, stay a little while, then fade out.
 *         A `|` marks a place a long line may wrap on a small screen (it is never shown).
 *         Lines only ever wrap at a space or a `|`, never in the middle of a Thai word
 *         (and never before a ๆ, a :) or a ♪, which is drawn: page.ts).
 * wonders short lines behind the hidden stars (night) and cloud sparkles (day).
 *         One is picked at random; none repeats until all have been seen.
 *         There is no counter on purpose: the sky should always feel like it has more.
 */

export interface Phase {
  id: string;
  /** the letter its codes start with */
  code: 'M' | 'A' | 'S' | 'E' | 'L';
  /** starts at this hour (inclusive), until the next phase starts */
  from: number;
  /** [code, first line, second line]: one set a day (words.ts). The codes are for checking only, never shown;
   *  missing numbers were left out on purpose */
  sets: [string, string, string][];
}

export const phases: Phase[] = [
  {
    id: 'morning',
    code: 'M',
    from: 5,
    sets: [
      ['M01', 'อรุณสวัสดิ์ค่ะ คุณคนดี', 'ขอให้วันนี้ใจดีกับคุณนะคะ'],
      ['M02', 'เช้าอีกวันแล้วนะคะ', 'ขอให้วันนี้มีเรื่อง|ให้ยิ้มเยอะ ๆ เลย'],
      ['M03', 'ขอให้เพลงแรก|ที่ได้ฟังวันนี้', 'เป็นเพลงที่คุณชอบนะคะ'],
      ['M05', 'ขอให้เช้านี้เป็นเช้าที่น่ารัก', 'เหมือนรอยยิ้มของคุณเลยค่ะ'],
      ['M06', 'ขอให้ท้องฟ้า|เช้านี้สวยพอ', 'ที่จะทำให้คุณ|อยากหยิบกล้องขึ้นมานะคะ'],
      ['M07', 'พระอาทิตย์|มาทักทายแล้วค่ะ', 'มีเรื่องดี ๆ รอให้ค้นพบ|อีกวันแล้วนะ'],
      ['M08', 'ขอให้กาแฟแก้วแรก|ของวันนี้', 'เติมความสดชื่นให้คุณ|เป็นพิเศษเลยนะคะ'],
      ['M09', 'ขอให้วันนี้คุณได้ตื่นเต้น|กับอะไรสักอย่าง', 'เหมือนตอนได้ยินเพลงโปรด|โดยบังเอิญเลย'],
      ['M10', 'อรุณสวัสดิ์|จากท้องฟ้าผืนเล็ก ๆ ค่ะ', 'วันนี้ขอฝากตัวด้วย|อีกวันนะคะ'],
      ['M11', 'วันนี้มีสีมิ้นต์|อยู่บนท้องฟ้ามั้ย', 'ถ้าเจอ ฝากทักทายด้วยนะคะ'],
      ['M12', 'ขอให้วันนี้|เป็นวันที่เบาสบาย', 'มีเวลาให้ตัวเอง|ได้ยิ้มบ้างน้า'],
      ['M13', 'ขอให้วันนี้ใจดีกับคุณ', 'อย่างที่คุณ|สมควรได้รับเสมอนะคะ'],
      ['M14', 'มอนิ่งค่ะคนดี', 'เมื่อคืนได้นอนเต็มอิ่มมั้ยคะ'],
      ['M15', 'ขอให้เป็นวันที่ดี|ของคุณนะคะ', 'ตั้งแต่ตอนนี้|ไปจนถึงเข้านอนเลย'],
      ['M16', 'วันนี้ลองให้เพลงโปรด|ปลุกคุณดูมั้ย', 'แต่อย่าฟังเพลิน|จนหลับต่อนะคะ'],
    ],
  },
  {
    id: 'afternoon',
    code: 'A',
    from: 11,
    sets: [
      ['A01', 'ขอให้ได้ทำในสิ่งที่รัก และไปถึงสิ่งที่ตั้งใจไว้นะ', 'แล้วก็มีแรงไปดูคอนเสิร์ต|วงโปรดอีกเยอะ ๆ เลย'],
      ['A03', 'ขอให้คุณมีเวลา|ได้ทำในสิ่งที่ชอบ', 'มากพอ ๆ กับสิ่งที่ต้องทำนะคะ'],
      ['A04', 'ขอให้คุณได้เจอ|เพลงโปรดเพลงใหม่', 'ที่อยากเปิดฟังซ้ำ|ไปอีกหลายวันเลย'],
      ['A05', 'แวะพักดูท้องฟ้า|สักแป๊บนึงน้า', 'โลกยังหมุนต่อเองได้ค่ะ ไม่ต้องรีบ'],
      ['A06', 'ขอให้งานวันนี้|ใจดีกับคุณนะคะ', 'เพี้ยง'],
      ['A07', 'พักสายตาจากหน้าจอ|สักนิดนะคะ', 'ลองมองหาเมฆ|หน้าตาน่ารักดูมั้ย'],
      ['A08', 'ขอให้วันนี้มีเรื่อง|ที่ทำให้คุณเผลอยิ้ม', 'โดยไม่ทันรู้ตัว|สักครั้งนะคะ'],
      ['A09', 'ขอให้เพลงที่สุ่มขึ้นมา|ระหว่างทาง', 'เป็นเพลงที่คุณลืมไปแล้ว|ว่าเคยชอบมากแค่ไหน'],
      ['A10', 'วันนี้โลกอนุญาตให้คุณ|ไม่ต้องเก่ง|ทุกเรื่องก็ได้น้า', 'แค่นี้ก็ดีมากแล้วค่ะ คุณคนดี'],
      ['A11', 'ถ้าวันนี้มีเรื่องให้ยิ้มได้ แม้เพียงนิดเดียว', 'ก็นับว่าเป็นเรื่องดี ๆ ของวันแล้วนะคะ'],
      ['A12', 'วันนี้ยิ้มให้ตัวเอง|บ้างหรือยังคะ', 'ไหน ยิ้มให้เค้าดูหน่อยสิ :)'],
      ['A13', 'ถ้าวันนี้มีอะไร|ให้คิดเยอะหน่อย', 'แบ่งมาให้ท้องฟ้า|ช่วยคิดบ้างก็ได้นะ'],
      ['A14', 'คนเก่งอย่าทำงานเพลิน|จนลืมทานข้าวน้า', 'ทานให้อร่อยนะคะ'],
      ['A15', 'แว้บมาส่งกำลังใจค่ะ', 'ขอให้ช่วงที่เหลือของวัน|น่ารักกับคุณนะคะ'],
      ['A16', 'ถ้าข้างนอก|อากาศร้อนไปหน่อย', 'ลองเล่นกับก้อนเมฆในนี้ดูสิคะ เผื่อจะมีลมพัดมา'],
    ],
  },
  {
    id: 'sunset',
    code: 'S',
    from: 16.5,
    sets: [
      ['S01', 'ขอให้คุณยิ้ม|และหัวเราะได้ทุกวัน', 'เพราะเวลาคุณหัวเราะ คุณสดใสมากเลยนะ'],
      ['S02', 'มานั่งข้าง ๆ กัน|ตรงนี้นะคะ', 'พระอาทิตย์กำลังจะ|ลับขอบฟ้าพอดีเลย'],
      ['S03', 'ขอให้มี|พระอาทิตย์ตกสวย ๆ', 'ให้คุณได้หยุดมอง|อยู่บ่อย ๆ นะคะ'],
      ['S04', 'ขอให้วันนี้|มีสักช่วงเวลาหนึ่ง', 'ที่คุณชอบ|จนอยากเก็บไว้ในใจนาน ๆ'],
      ['S05', 'บางวันท้องฟ้า|ก็สวยเป็นพิเศษเนอะ', 'ดีจังที่เรา|ได้เห็นด้วยกัน'],
      ['S06', 'วันนี้ท้องฟ้า|แอบผสมสีอะไรไว้บ้างนะ', 'มีสีโปรดของคุณ|อยู่ในนั้นมั้ยคะ'],
      ['S08', 'ถ้าวันนี้มีฟิล์ม|เหลืออยู่แค่รูปเดียว', 'คุณอยากเก็บภาพอะไรคะ'],
      ['S10', 'สำหรับวันที่|ไม่ได้ออกไปดูท้องฟ้า', 'แวะมาดูตรงนี้|แทนได้นะคะ'],
      ['S11', 'ท้องฟ้าผืนนี้|อาจจะเล็กไปหน่อย', 'แต่ตั้งใจทำมาให้คุณ|ทั้งผืนเลยนะ :)'],
      ['S12', 'ให้ท้องฟ้า|ช่วยแบ่งเบาบ้างนะคะ', 'ผืนนี้กว้างพอ|จะรับไว้ได้อีกเยอะเลย'],
      ['S13', 'ไม่รู้ว่าท้องฟ้า|จะช่วยได้มากแค่ไหน', 'แต่หวังว่า|จะทำให้คุณยิ้มได้บ้างนะคะ'],
      ['S14', 'ขอให้วันนี้คุณได้เจอ|ท้องฟ้าแบบที่ชอบ', 'แล้วก็มีเวลา|ได้ยืนมองมันนาน ๆ นะคะ'],
      ['S15', 'ถ้ากำลังเดินทาง|กลับบ้าน', 'กลับบ้านดี ๆ นะคะคุณ :)'],
      ['S16', 'ท้องฟ้าผืนเดียวกัน', 'พอมองผ่านสายตาคุณ|จะเป็นแบบไหนนะ'],
      ['S17', 'เอาท้องฟ้า|อีกช่วงของวันมาฝากค่ะ', 'เผื่อคุณยังไม่มีเวลา|ได้ออกไปดู'],
      ['S18', 'เธอจะสบายดีไหม ป่านนี้จะเป็นอย่างไร', 'มีความสุขดีใช่ไหม ฉันเป็นห่วง ♪'],
    ],
  },
  {
    id: 'evening',
    code: 'E',
    from: 19,
    sets: [
      ['E01', 'ขอให้คุณมีความสุข|กับการได้เป็นตัวเอง', 'และขอให้โลก|อ่อนโยนกับคุณเสมอนะคะ'],
      ['E02', 'ขอให้คุณ|ได้ฟังเพลงที่ชอบ', 'แล้วก็ร้องตามได้ดัง|เท่าที่อยากร้องเลย'],
      ['E03', 'ขอให้มีคนใจดี|กับคุณเยอะ ๆ', 'รวมถึงตัวคุณเองด้วยน้า'],
      ['E04', 'ขอให้ยังมีเรื่องเล็ก ๆ ในทุกวัน', 'ที่ทำให้คุณรู้สึกว่า|ชีวิตน่ารักดีจัง'],
      ['E05', 'ขอให้ความใจดี|ที่คุณเคยมอบให้ใคร', 'เดินทางกลับมา|หาคุณเสมอนะคะ'],
      ['E06', 'คืนนี้ลองหยิบกีตาร์|มาเล่นสักเพลงมั้ยคะ', 'เอาเพลงที่คุณ|ชอบที่สุดเลยนะ'],
      ['E07', 'ขอให้คุณได้กลับไป|ทำสิ่งที่รัก', 'ที่อาจเผลอ|วางทิ้งไว้นานแล้วนะคะ'],
      ['E08', 'ขอให้มีคืนที่ได้ยืน|ท่ามกลางคนมากมาย', 'แล้วร้องเพลงโปรด|ไปพร้อมกันอีกเยอะ ๆ เลย'],
      ['E09', 'ขอให้คุณยังตื่นเต้น|กับดวงดาว', 'และเรื่องราวของจักรวาล|ไปอีกนาน ๆ นะคะ'],
      ['E11', 'ขอให้รู้ว่ายังมี|ใครบางคนตรงนี้', 'คอยเป็นกำลังใจให้คุณ|อยู่เสมอนะ'],
      ['E12', 'บางครั้งเพลงที่เราชอบ', 'ก็พาเรากลับไป|เจอตัวเองอีกครั้งเนอะ'],
      ['E13', 'เผื่อวันนี้คุณคิดถึงคำนี้', 'เค้ายังอยู่ตรงนี้|เสมอนะคะ :)'],
      ['E14', 'ยังอยู่ตรงนี้', 'ยังมีเพลงของสองเรา|ที่ทำให้รู้สึกดี ♪'],
      ['E15', 'วันนี้ได้ทาน|ของอร่อย ๆ บ้างมั้ยน้า', 'เติมพลังกายแล้ว มาเติมพลังใจ|ตรงนี้นะคะ'],
      ['E16', 'เค้าไม่ค่อยเก่ง|เรื่องคำพูดเท่าไหร่', 'ขอใช้ท้องฟ้าผืนนี้|พูดแทนนะคะ :)'],
    ],
  },
  {
    // late night: for whoever is still awake at 2 or 3 am
    id: 'late-night',
    code: 'L',
    from: 22,
    sets: [
      ['L01', 'วันนี้คนดีเก่งมากแล้วนะ', 'คืนนี้ขอให้หลับฝันดีนะคะ'],
      ['L03', 'ขอให้คืนนี้|หมอนนุ่มกำลังดี', 'ผ้าห่มอุ่นกำลังสบายนะคะ'],
      ['L05', 'พระจันทร์|รับช่วงต่อแล้วค่ะ', 'พักผ่อนได้แล้วนะคะคนดี'],
      ['L06', 'วันนี้มนุษย์โลก|ทำภารกิจ|เรียบร้อยหรือยังคะ', 'ได้เวลากลับมา|ชาร์จพลังพักผ่อนแล้วน้า'],
      ['L07', 'วันนี้มีเรื่องไหน|ที่ทำให้คุณยิ้มได้บ้างนะ', 'พาเรื่องนั้น|ไปฝันต่อด้วยนะคะ'],
      ['L08', 'เรื่องของจักรวาลคืนนี้', 'ปล่อยให้เป็นหน้าที่|ของดวงดาวนะคะ'],
      ['L09', 'ขอให้คืนนี้|คุณได้เข้านอน', 'พร้อมกับความสบายใจเล็ก ๆ สักเรื่องนะคะ'],
      ['L10', 'ถ้าคืนนี้|ยังไม่มีใครบอกคุณ...', 'ฝันดีนะคะ :)'],
      ['L11', 'ไม่ว่าวันนี้จะเป็นยังไง', 'กลับมาหาท้องฟ้าผืนนี้|ได้เสมอนะคะ'],
      ['L13', 'ถ้าคืนนี้คุณยังไม่ง่วง', 'อยู่ดูดาวด้วยกัน|อีกสักพักนะ'],
      ['L14', 'เผื่อวันนี้คุณต้องการ|กอดสักหนึ่งกอด', 'เค้าฝากไว้ตรงนี้นะคะ'],
      ['L15', 'ถ้าวันไหนคุณ|เงยหน้าขึ้นมา|แล้วไม่เจอดาว', 'กลับมาดูที่นี่ได้นะ เค้าเก็บไว้ให้แล้วค่ะ'],
      ['L17', 'แวะมาทักทาย|ก่อนนอนค่ะ', 'ฝันดีนะคะคุณ :)'],
      ['L18', 'วันนี้คุณได้มองดาว|ดวงไหนเป็นพิเศษมั้ย', 'ดวงนั้นยกให้คุณเลยนะคะ'],
      ['L19', 'จากที่ไหนสักแห่ง|บนโลกใบนี้', 'มีคนฝากคำว่าฝันดี|มาให้คุณค่ะ :)'],
    ],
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

/** behind the name "whenyouknowyouknow" in the tag: tap it, any time. Shown in the middle, one line at a time */
export const nameSecret = ['this little sky is still here.', 'and so are all my wishes for you.'];

/** an ordinary day with one small thing in it: on 3 August, at this very minute on the page's own clock, these two lines come
 *  up like the day's words (page.ts). The time in them is always the minute itself. Nothing else is different that day */
export const augThird = {
  month: 8,
  day: 3,
  minute: 17 * 60 + 10,
  name: 'mintra', // in aqua splash, whatever the sky (.line__aqua in base.css)
  lines: (time: string) => [`aug 3rd, ${time}`, 'happy birthday mintra :)'],
};

/** the sets whose words come from a song. While one is up, its song is written beside it in the page's own code (an HTML
 *  comment, for whoever looks there; never on the screen): page.ts */
export const songs: Record<string, string> = {
  S18: 'Dept - ฟ้ามืดทีไร',
  E14: 'Tattoo Colour - เพลงของเรา',
};

/** the little white cloud with two twinkling sparkles, drawn after the name's secret (page.ts; its look: .name-cloud in
 *  base.css). Resting for now (Mintra, 2026-12-25), kept whole for another day: true brings it back */
export const nameCloud: boolean = false;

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
/** and after a while these come in under it, and all three stay together (Mintra, 2026-12-26) */
export const giftWords = ['the stars would be so proud to know', 'their atoms created someone like you.'];

/** tap the moon (full moon nights only): two lines beside it, the second after a little pause */
export const moonLines = ['the moon reminds me of you.', 'beautiful, bright, and far away.'];
