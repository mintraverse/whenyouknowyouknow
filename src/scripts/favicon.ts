/**
 * The little sky in the browser tab: twilight, a cloud and one star. On 1 January, all day by the date in Thailand
 * (00:00–23:59), its cloud is mother-of-pearl, like the ones in the sky that day (nacreous.ts); the page itself is
 * served with the everyday one. It knows the date only: not the sun on the dial, the weather, the palette or the clouds.
 *
 * The pictures are in public/icons, made from Mintra's originals. To change one, give the file a new name: browsers keep
 * a tab icon for a long time by its address.
 */
import { isFirstDay, thaiDay } from './daily';
import { pretendDay } from './nights';

const DAY = 86400000;
const LOOK = import.meta.env.DEV ? 1000 : 60000; // at least this often: a timer sleeps with the computer

export function mountFavicon() {
  const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[data-sky-icon]'));
  let shown = 'everyday';
  let timer = 0;
  const look = () => {
    const day = (import.meta.env.DEV ? pretendDay() : null) ?? thaiDay();
    const want = isFirstDay(day) ? 'jan01' : 'everyday';
    if (want !== shown) {
      links.forEach((l) => { l.href = l.href.replace(`sky-${shown}-`, `sky-${want}-`); });
      shown = want;
    }
    window.clearTimeout(timer);
    timer = window.setTimeout(look, Math.min(LOOK, DAY - ((Date.now() + 7 * 3600000) % DAY) + 20)); // …or right at midnight in Thailand
  };
  look();
  // back from the background, or from another page
  document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); });
  window.addEventListener('pageshow', look);
}
