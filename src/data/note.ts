/**
 * A Little Note: one small note left in the sky for a special day.
 *
 * Only one note at a time. `note = null` means no envelope at all: the page is exactly as it was.
 * While it is read, a small peach heart appears beside the signature at the bottom of the page.
 * A new `id` is a new letter: the envelope comes back sealed (unread), even if the last one was read.
 *
 *   id      any short unique name, e.g. '2027-01-03'
 *   lines   the note, line by line; '' leaves a little gap between paragraphs. Thai and English both fine;
 *           long lines wrap on their own
 *   start   optional 'YYYY-MM-DD': the envelope appears from this day (visitor's own calendar)
 *   end     optional 'YYYY-MM-DD': the last day it shows
 *
 * Never put the real note text here before it is meant to be public: this file ships in the public repo.
 */
export type Note = {
  id: string;
  lines: string[];
  start?: string;
  end?: string;
};

// the first note (Mintra, 2026-12-18): up until the end of 24 Dec; on 25 Dec the envelope is gone and the tree says hello
export const note: Note | null = {
  id: '2026-12-hug',
  lines: ['เผื่อวันนี้คุณต้องการกอดเพิ่มอีกสักหนึ่งกอด', 'เค้าฝากไว้ตรงนี้นะคะ ♡'],
  end: '2026-12-24',
};
