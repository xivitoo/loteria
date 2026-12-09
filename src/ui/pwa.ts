import {ICONS} from './icons.ts';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'; platform: string}>;
}

export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Registro silencioso en entornos sin soporte SW
    });
  });
}

export function initPWAInstall(container: HTMLElement | null): void {
  if (!container) return;

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as {standalone?: boolean}).standalone === true;
  if (isStandalone) {
    container.innerHTML = '';
    return;
  }

  let deferredPrompt: BeforeInstallPromptEvent | null = null;
  const userAgent = window.navigator.userAgent.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(userAgent);

  const renderInstallButton = () => {
    if (deferredPrompt) {
      container.innerHTML = `
        <button
          type="button"
          data-pwa-install
          class="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-950 dark:hover:bg-neutral-200 transition-colors whitespace-nowrap shrink-0"
        >
          ${ICONS.download}
          <span>Instalar App</span>
        </button>
      `;
      container.querySelector('[data-pwa-install]')?.addEventListener('click', async () => {
        if (!deferredPrompt) return;
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          deferredPrompt = null;
          container.innerHTML = '';
        }
      });
      return;
    }

    if (isIOS) {
      container.innerHTML = `
        <button
          type="button"
          data-ios-install
          class="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0"
        >
          ${ICONS.download}
          <span>Instalar en iOS</span>
        </button>
      `;
      container.querySelector('[data-ios-install]')?.addEventListener('click', showIOSGuideModal);
      return;
    }

    container.innerHTML = '';
  };

  const showIOSGuideModal = () => {
    const existing = document.querySelector('[data-ios-modal]');
    if (existing) return;

    const modal = document.createElement('div');
    modal.setAttribute('data-ios-modal', 'true');
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'ios-guide-title');
    modal.className =
      'fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4';
    modal.innerHTML = `
      <div class="w-full max-w-sm rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 shadow-xl text-neutral-950 dark:text-neutral-100">
        <div class="flex items-start justify-between gap-3">
          <h3 id="ios-guide-title" class="text-base font-semibold">Instalar en iPhone / iPad</h3>
          <button
            type="button"
            data-close-ios
            aria-label="Cerrar instrucciones"
            class="min-h-[44px] min-w-[44px] -mt-2 -mr-2 flex items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            ${ICONS.close}
          </button>
        </div>
        <ol class="mt-3 space-y-2 text-sm text-neutral-600 dark:text-neutral-300 list-decimal list-inside">
          <li>Pulsa el botón <strong>Compartir</strong> en la barra inferior de Safari.</li>
          <li>Desliza y selecciona <strong>Añadir a pantalla de inicio</strong>.</li>
          <li>Confirma pulsando <strong>Añadir</strong> para usarla sin conexión.</li>
        </ol>
        <button
          type="button"
          data-close-ios
          class="mt-5 w-full min-h-[44px] rounded-lg bg-neutral-950 text-white dark:bg-neutral-100 dark:text-neutral-950 text-sm font-medium hover:opacity-90 transition-opacity"
        >
          Entendido
        </button>
      </div>
    `;
    modal.querySelectorAll('[data-close-ios]').forEach((btn) => {
      btn.addEventListener('click', () => modal.remove());
    });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });
    document.body.appendChild(modal);
  };

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    renderInstallButton();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    container.innerHTML = '';
  });

  renderInstallButton();
}

export function initOfflineIndicator(container: HTMLElement | null): void {
  if (!container) return;

  const update = () => {
    if (navigator.onLine) {
      container.innerHTML = '';
      container.classList.add('hidden');
    } else {
      container.classList.remove('hidden');
      container.innerHTML = `
        <div class="inline-flex items-center gap-2 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 px-3 py-1.5 text-xs font-medium text-amber-900 dark:text-amber-200">
          ${ICONS.wifiOff}
          <span>Modo sin conexión · Usando datos guardados localmente</span>
        </div>
      `;
    }
  };

  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  update();
}
