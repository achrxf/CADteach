// A picture that becomes the live 3D view when you ask for it: nothing heavy loads, and nothing on the page
// changes, until you press the button.
import { html, raw } from '../util.js';

const play = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 5.6v12.8a.8.8 0 0 0 1.2.7l10.3-6.4a.8.8 0 0 0 0-1.4L9.2 4.9A.8.8 0 0 0 8 5.6z" fill="currentColor"/></svg>';
const cube = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zm0 9l8-4.5M12 12L4 7.5M12 12v9" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
export const poster = (src, label, kind = 'cube', alt = '') => html`<button type="button" class="poster"><img src="${src}" alt="${alt}"><span class="poster-go">${raw(kind === 'play' ? play : cube)}<b>${label}</b></span></button>`;

// start() returns a promise that settles when the view is drawn
export function armPoster(box, start) {
  const btn = box?.querySelector('.poster');
  if (!btn) return () => {};
  const lab = btn.querySelector('b'), say = lab.textContent;
  let busy = false;
  const go = async () => {
    if (busy) return;
    busy = true; btn.classList.add('busy'); lab.textContent = 'Loading';
    box.classList.add('live');
    try {
      await start();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); // the first frame is on screen
      btn.classList.add('gone');
      setTimeout(() => { btn.hidden = true; }, 260);
    } catch (e) {
      console.warn(e);
      box.classList.remove('live'); btn.classList.remove('busy'); btn.disabled = true;
      lab.textContent = '3D is not available in this browser';
      setTimeout(() => { lab.textContent = say; btn.disabled = false; busy = false; }, 4000);
    }
  };
  btn.addEventListener('click', go);
  return go;
}
