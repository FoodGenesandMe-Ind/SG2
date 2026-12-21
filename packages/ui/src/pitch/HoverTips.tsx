import { useEffect } from 'react';

const DELAY_MS = 200;

/**
 * Shows the same text as the native title, sooner than the browser tooltip.
 * The browser delay cannot be changed, so this replaces it while the pointer stays.
 */
export function HoverTips() {
  useEffect(() => {
    const tip = document.createElement('div');
    tip.setAttribute('role', 'tooltip');
    tip.className = 'pointer-events-none fixed z-[80] max-w-xs rounded-md border border-line-strong bg-surface-raised px-2 py-1 text-xs text-fg';
    tip.style.boxShadow = 'var(--sgp-shadow-overlay)';
    tip.style.display = 'none';
    document.body.appendChild(tip);

    let timer = 0;
    let host: HTMLElement | null = null;
    let saved = '';

    const hide = () => {
      window.clearTimeout(timer);
      timer = 0;
      if (host && saved) host.setAttribute('title', saved);
      host = null;
      saved = '';
      tip.style.display = 'none';
      tip.textContent = '';
    };

    const show = (element: HTMLElement, text: string) => {
      const box = element.getBoundingClientRect();
      tip.textContent = text;
      tip.style.display = 'block';
      const tipBox = tip.getBoundingClientRect();
      const left = Math.min(Math.max(8, box.left), window.innerWidth - tipBox.width - 8);
      const below = box.bottom + 6;
      const top = below + tipBox.height > window.innerHeight - 8 ? Math.max(8, box.top - tipBox.height - 6) : below;
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
    };

    const onOver = (event: PointerEvent) => {
      const next = (event.target as Element | null)?.closest?.('[title]') as HTMLElement | null;
      if (!next || next === host) return;
      hide();
      const text = next.getAttribute('title')?.trim();
      if (!text) return;
      host = next;
      saved = text;
      next.removeAttribute('title');
      timer = window.setTimeout(() => show(next, text), DELAY_MS);
    };

    const onOut = (event: PointerEvent) => {
      if (!host) return;
      const related = event.relatedTarget as Node | null;
      if (related && host.contains(related)) return;
      hide();
    };

    document.addEventListener('pointerover', onOver);
    document.addEventListener('pointerout', onOut);
    document.addEventListener('pointerdown', hide);
    window.addEventListener('scroll', hide, true);
    return () => {
      hide();
      tip.remove();
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('pointerout', onOut);
      document.removeEventListener('pointerdown', hide);
      window.removeEventListener('scroll', hide, true);
    };
  }, []);
  return null;
}
