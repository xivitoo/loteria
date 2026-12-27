import {ICONS} from './icons.ts';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'; platform: string}>;
}

export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./loteria-sw.js').catch(() => {
      // Registro silencioso en entornos sin soporte SW
    });
  });
}

export function initPWAInstall(
  container: HTMLElement | null,
  railContainer: HTMLElement | null = null,
): void {
  if (!container && !railContainer) return;

  const clearSlots = () => {
    if (container) container.innerHTML = '';
    if (railContainer) railContainer.innerHTML = '';
  };

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as {standalone?: boolean}).standalone === true;
  if (isStandalone) {
    clearSlots();
    return;
  }

  let deferredPrompt: BeforeInstallPromptEvent | null = null;
  const userAgent = window.navigator.userAgent.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(userAgent);

  const triggerPrompt = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      deferredPrompt = null;
      clearSlots();
    }
  };

  const renderInstallButton = () => {
    if (deferredPrompt) {
      if (container) {
        container.innerHTML = `
          <button
            type="button"
            data-pwa-install
            aria-label="Instalar aplicación"
            title="Instalar aplicación"
            class="min-h-[44px] inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-full text-xs font-semibold bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] md-transition whitespace-nowrap shrink-0"
          >
            ${ICONS.download}
            <span class="hidden sm:inline">Instalar App</span>
          </button>
        `;
        container.querySelector('[data-pwa-install]')?.addEventListener('click', triggerPrompt);
      }

      if (railContainer) {
        railContainer.innerHTML = `
          <button
            type="button"
            data-pwa-install
            aria-label="Instalar aplicación"
            title="Instalar aplicación"
            class="h-11 w-11 inline-flex items-center justify-center rounded-full bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] md-transition"
          >
            ${ICONS.download}
          </button>
        `;
        railContainer.querySelector('[data-pwa-install]')?.addEventListener('click', triggerPrompt);
      }
      return;
    }

    if (isIOS) {
      if (container) {
        container.innerHTML = `
          <button
            type="button"
            data-ios-install
            aria-label="Cómo instalar en iOS"
            title="Cómo instalar en iOS"
            class="min-h-[44px] inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-full md-card-border bg-[var(--md-surface-container)] text-xs font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] md-transition whitespace-nowrap shrink-0"
          >
            ${ICONS.download}
            <span class="hidden sm:inline">Instalar</span>
          </button>
        `;
        container.querySelector('[data-ios-install]')?.addEventListener('click', showIOSGuideModal);
      }

      if (railContainer) {
        railContainer.innerHTML = `
          <button
            type="button"
            data-ios-install
            aria-label="Cómo instalar en iOS"
            title="Cómo instalar en iOS"
            class="h-11 w-11 inline-flex items-center justify-center rounded-full bg-[var(--md-surface-container)] text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] md-transition"
          >
            ${ICONS.download}
          </button>
        `;
        railContainer.querySelector('[data-ios-install]')?.addEventListener('click', showIOSGuideModal);
      }
      return;
    }

    clearSlots();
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
      'fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--md-scrim)] backdrop-blur-sm sm:p-4';
    modal.innerHTML = `
      <div class="w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] md-card-border bg-[var(--md-surface-container-high)] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-[var(--md-on-surface)] shadow-md">
        <div class="mx-auto mb-4 h-1 w-9 rounded-full bg-[var(--md-outline-variant)] sm:hidden" aria-hidden="true"></div>
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]">
              ${ICONS.download}
            </div>
            <h3 id="ios-guide-title" class="text-base font-bold text-[var(--md-on-surface)]">
              Instalar en iPhone / iPad
            </h3>
          </div>
          <button
            type="button"
            data-close-ios
            aria-label="Cerrar instrucciones"
            class="min-h-[44px] min-w-[44px] -mt-1 -mr-1 flex items-center justify-center rounded-full text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-highest)] hover:text-[var(--md-on-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] md-transition shrink-0"
          >
            ${ICONS.close}
          </button>
        </div>
        <ol class="mt-4 space-y-2.5 text-sm leading-relaxed text-[var(--md-on-surface-variant)] list-decimal list-inside">
          <li>Pulsa el botón <strong class="text-[var(--md-on-surface)]">Compartir</strong> en la barra inferior de Safari.</li>
          <li>Desliza y selecciona <strong class="text-[var(--md-on-surface)]">Añadir a pantalla de inicio</strong>.</li>
          <li>Confirma pulsando <strong class="text-[var(--md-on-surface)]">Añadir</strong> para usarla sin conexión.</li>
        </ol>
        <button
          type="button"
          data-close-ios
          class="mt-6 w-full min-h-[48px] rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-sm font-semibold hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--md-surface-container-high)] md-transition"
        >
          Entendido
        </button>
      </div>
    `;

    const closeModal = () => {
      document.removeEventListener('keydown', onKeyDown);
      modal.remove();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal();
    };

    modal.querySelectorAll('[data-close-ios]').forEach((btn) => {
      btn.addEventListener('click', closeModal);
    });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
    document.addEventListener('keydown', onKeyDown);
    document.body.appendChild(modal);
  };

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    renderInstallButton();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    clearSlots();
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
        <div role="status" class="inline-flex items-center gap-2 rounded-2xl bg-[var(--md-warning-container)] text-[var(--md-on-warning-container)] px-4 py-2.5 text-xs font-semibold">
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
