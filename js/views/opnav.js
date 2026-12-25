// The local bar of a toolpath: its name and the same four places on every toolpath.
import { html, raw } from '../util.js';
import { nm } from '../i18n.js';
import { opById } from '../data/lite.js';

export function lnav(id, cur) {
  const op = opById[id];
  const tab = (k, href, label, short) => html`<a href="${href}" ${k === cur ? raw('aria-current="page"') : ''}><span class="lg">${label}</span><span class="sm">${short || label}</span></a>`;
  return html`<nav class="lnav" aria-label="${op.name}">
    <a class="lnav-name" href="#/op/${id}">${nm(op)}</a>
    <div class="lnav-tabs">
      ${tab('overview', `#/op/${id}`, 'Overview')}
      ${op.guide ? tab('select', `#/op/${id}/select`, 'How to select', 'Select') : ''}
      ${op.dialog ? tab('window', `#/op/${id}/window`, 'Mastercam window', 'Window') : ''}
      ${op.live ? '' : tab('pages', `#/op/${id}/${op.main}`, 'Settings')}
      ${tab('quiz', `#/quiz/${id}`, 'Quiz')}
    </div>
  </nav>`;
}
