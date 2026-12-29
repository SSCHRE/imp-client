import { reducedMotion } from './motion';

const targets = '.btn, .chip.selectable, .segmented button, .mode-toggle button, .chat-bar, .fold-head, .icon-btn, .round-btn';

export function installRipple() {
  document.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || reducedMotion()) return;
    const el = (event.target as Element).closest<HTMLElement>(targets);
    if (!el || el.matches(':disabled')) return;
    const box = el.getBoundingClientRect();
    const reach = Math.hypot(box.width, box.height);
    el.style.setProperty('--x', `${event.clientX - box.left}px`);
    el.style.setProperty('--y', `${event.clientY - box.top}px`);
    el.style.setProperty('--reach', `${reach}px`);
    el.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0)', opacity: 0.35 },
        { transform: 'translate(-50%, -50%) scale(2)', opacity: 0 },
      ],
      { duration: 550, easing: 'ease-out', pseudoElement: '::after' },
    );
  });
}
