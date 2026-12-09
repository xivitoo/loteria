import {ICONS} from './icons.ts';

export const KOFI_URL = 'https://ko-fi.com/U1D02BMLEE';
const INITIAL_DELAY_MS = 120_000; // 2 minutos
const SNOOZE_INTERVAL_MS = 600_000; // 10 minutos

export function initKofiSystem(): void {
  let nextShowAt = Date.now() + INITIAL_DELAY_MS;
  let timerId: number | null = null;
  let toastEl: HTMLElement | null = null;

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
    }
    nextShowAt = Date.now() + SNOOZE_INTERVAL_MS;
    scheduleCheck();
  };

  const showToast = () => {
    if (toastEl) return;

    const wrapper = document.createElement('aside');
    wrapper.setAttribute('aria-label', 'Apoyar a XivIoT en Ko-fi');
    wrapper.className =
      'fixed bottom-4 right-4 z-40 max-w-sm w-[calc(100%-2rem)] sm:w-96 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-neutral-950 dark:text-neutral-100 shadow-lg p-4 transition-opacity duration-200';

    wrapper.innerHTML = `
      <div class="flex items-start justify-between gap-3">
        <div class="flex items-start gap-3">
          <div class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100">
            ${ICONS.kofiCup}
          </div>
          <div class="space-y-1">
            <p class="text-sm font-semibold leading-snug text-neutral-950 dark:text-neutral-100">
              ¿Te resulta útil Lotería by XivIoT?
            </p>
            <p class="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
              Es gratuita, sin anuncios y 100 % offline. Puedes apoyar su mantenimiento con un café.
            </p>
          </div>
        </div>
        <button
          type="button"
          data-kofi-close
          aria-label="Cerrar aviso de donación"
          class="min-h-[44px] min-w-[44px] -mt-2 -mr-2 flex items-center justify-center rounded-lg text-neutral-500 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
        >
          ${ICONS.close}
        </button>
      </div>
      <div class="mt-3 flex items-center justify-end gap-2">
        <button
          type="button"
          data-kofi-later
          class="min-h-[44px] px-4 py-2 rounded-lg text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0"
        >
          Ahora no
        </button>
        <a
          href="${KOFI_URL}"
          target="_blank"
          rel="noopener noreferrer"
          data-kofi-cta
          class="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-950 dark:hover:bg-neutral-200 transition-colors whitespace-nowrap shrink-0"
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
    toastEl = wrapper;
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() >= nextShowAt && !toastEl) {
      showToast();
    }
  });

  scheduleCheck();
}
