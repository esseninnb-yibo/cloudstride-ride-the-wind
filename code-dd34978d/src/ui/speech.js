import { h, icon } from './dom.js';
/** What somebody says, in words, at the bottom of the picture: a small portrait and one or two lines. It takes the place of the hint, so only one of them is there at a time (game/talk.js). */
export class Speech {
  constructor(root) { this.el = h('div.speech', { 'aria-live': 'polite' }); root.append(this.el); }
  show(who, words) {
    const text = h('span', {}, words); this.el.replaceChildren(who === 'narrator' ? h('i.tale', {}, icon('wind')) : h('i.face.' + who), text); this.el.classList.add('on');
    // Two lines are shorter than the room they were given: the frame fits the longer one.
    const r = document.createRange(); r.selectNodeContents(text); const lines = [...r.getClientRects()]; if (lines.length > 1) text.style.width = Math.ceil(Math.max(...lines.map((l) => l.right)) - Math.min(...lines.map((l) => l.left)) + 1) + 'px';
  }
  hide() { this.el.classList.remove('on'); }
}
