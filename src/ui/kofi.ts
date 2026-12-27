import {ICONS} from './icons.ts';

export const KOFI_URL = 'https://ko-fi.com/U1D02BMLEE';
const INITIAL_DELAY_MS = 120_000; // 2 minutos
const SNOOZE_INTERVAL_MS = 600_000; // 10 minutos

export function initKofiSystem(): void {
  let nextShowAt = Date.now() + INITIAL_DELAY_MS;
  let timerId: number | null = null;
  let toastEl: HTMLElement | null = null;

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && toastEl) {
      hideAndReschedule();
    }
  };

  const scheduleCheck = () => {
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
    const remaining = Math.max(0, nextShowAt - Date.now());
    timerId = window.setTimeout(() => {
      if (document.visibilityState === 'visible') {
        showToast();
      }
    }, remaining);
  };

  const hideAndReschedule = () => {
    if (toastEl) {
      toastEl.remove();
      toastEl = null;
      document.removeEventListener('keydown', onKeyDown);
    }
    nextShowAt = Date.now() + SNOOZE_INTERVAL_MS;
    scheduleCheck();
  };

  const showToast = () => {
    if (toastEl) return;

    const wrapper = document.createElement('aside');
    wrapper.setAttribute('aria-label', 'Apoyar a XivIoT en Ko-fi');
    wrapper.className =
      'fixed bottom-24 lg:bottom-5 left-4 right-4 sm:left-auto sm:right-5 sm:w-96 z-40 rounded-[24px] md-card-border bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] p-4 md-transition shadow-sm';

    wrapper.innerHTML = `
      <div class="flex items-start justify-between gap-3">
        <div class="flex items-start gap-3 min-w-0">
          <div class="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]">
            ${ICONS.kofiCup}
          </div>
          <div class="space-y-1 min-w-0">
            <p class="text-sm font-semibold leading-snug text-[var(--md-on-surface)]">
              ¿Te resulta útil Lotería by XivIoT?
            </p>
            <p class="text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
              Es gratuita, sin anuncios y 100 % offline. Puedes apoyar su mantenimiento con un café.
            </p>
          </div>
        </div>
        <button
          type="button"
          data-kofi-close
          aria-label="Cerrar aviso de donación"
          class="min-h-[44px] min-w-[44px] -mt-2 -mr-2 flex items-center justify-center rounded-full text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-highest)] hover:text-[var(--md-on-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] md-transition shrink-0"
        >
          ${ICONS.close}
        </button>
      </div>
      <div class="mt-3.5 flex items-center justify-end gap-2">
        <button
          type="button"
          data-kofi-later
          class="min-h-[44px] px-4 py-2 rounded-full text-xs font-semibold text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-highest)] hover:text-[var(--md-on-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] md-transition whitespace-nowrap shrink-0"
        >
          Ahora no
        </button>
        <a
          href="${KOFI_URL}"
          target="_blank"
          rel="noopener noreferrer"
          data-kofi-cta
          class="min-h-[44px] inline-flex items-center gap-2 px-5 py-2 rounded-full text-xs font-semibold bg-[var(--md-primary)] text-[var(--md-on-primary)] hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--md-surface-container-high)] md-transition whitespace-nowrap shrink-0"
        >
          ${ICONS.kofiCup}
          <span>Donación</span>
        </a>
      </div>
    `;

    wrapper.querySelector('[data-kofi-close]')?.addEventListener('click', hideAndReschedule);
    wrapper.querySelector('[data-kofi-later]')?.addEventListener('click', hideAndReschedule);
    wrapper.querySelector('[data-kofi-cta]')?.addEventListener('click', () => {
      window.setTimeout(hideAndReschedule, 300);
    });

    document.body.appendChild(wrapper);
    document.addEventListener('keydown', onKeyDown);
    toastEl = wrapper;
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() >= nextShowAt && !toastEl) {
      showToast();
    }
  });

  scheduleCheck();
}
