import {checkPrize, formatLNACNumber} from '../engine/prizeChecker.ts';
import {
  GAME_CONFIGS,
  formatDrawDate,
  formatUpdateTimestamp,
  getDrawsForGame,
  getGameConfig,
  loadResultadosDataset,
} from '../services/loteriaService.ts';
import type {
  GameId,
  Jugada,
  PrizeResult,
  ResultadosDataset,
  SavedTicket,
  SorteoCombinacion,
  SorteoLNAC,
} from '../types/loteria.ts';
import {ICONS} from './icons.ts';
import {KOFI_URL} from './kofi.ts';
import {initOfflineIndicator, initPWAInstall} from './pwa.ts';
import {
  type BatchCheckEntry,
  type CheckerFormValues,
  escapeHtml,
  renderCheckerFormHtml,
  renderDrawSummaryHtml,
  renderResultCardHtml,
  renderSavedTicketsPanelHtml,
} from './renderers.ts';
import {
  addSavedTicket,
  deleteSavedTicket,
  exportTicketsJson,
  loadSavedTickets,
  parseImportedTicketsJson,
  updateSavedTicketAlias,
} from './savedTickets.ts';
import {toggleTheme} from './theme.ts';

export class AppController {
  private root: HTMLElement;
  private dataset: ResultadosDataset | null = null;
  private dataSource: 'network' | 'cache' = 'network';
  private activeGame: GameId = 'LNAC';
  private selectedDrawId: string = '';
  private mobileView: 'checker' | 'tickets' = 'checker';

  private formValues: CheckerFormValues = {
    lnacNumero: '',
    lnacDecimos: 1,
    numeros: ['', '', '', '', '', ''],
    extraNumeros: ['', ''],
    singleExtra: '',
    optionalCode: '',
  };

  private validationError: string | null = null;
  private lastCheck: {jugada: Jugada; result: PrizeResult} | null = null;

  private tickets: SavedTicket[] = loadSavedTickets();
  private showSaveAliasForm = false;
  private editingTicketId: string | null = null;
  private confirmDeleteId: string | null = null;
  private batchResults: BatchCheckEntry[] | null = null;
  private ticketStatusMsg: {type: 'ok' | 'err'; text: string} | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  async init(): Promise<void> {
    this.renderShell();
    try {
      const {dataset, source} = await loadResultadosDataset();
      this.dataset = dataset;
      this.dataSource = source;
      this.selectDefaultDrawForGame(this.activeGame);
      this.renderAll();
    } catch (error) {
      this.renderLoadError(
        error instanceof Error ? error.message : 'No se pudieron cargar los resultados.',
      );
    }
  }

  private selectDefaultDrawForGame(gameId: GameId): void {
    if (!this.dataset) return;
    const draws = getDrawsForGame(this.dataset, gameId);
    this.selectedDrawId = draws[0]?.id_sorteo ?? '';
  }

  private getCurrentDraw(): SorteoLNAC | SorteoCombinacion | null {
    if (!this.dataset) return null;
    const draws = getDrawsForGame(this.dataset, this.activeGame);
    return draws.find((d) => d.id_sorteo === this.selectedDrawId) ?? draws[0] ?? null;
  }

  private renderShell(): void {
    const isDark = document.documentElement.classList.contains('dark');

    this.root.innerHTML = `
      <div class="min-h-screen flex flex-col bg-neutral-50 dark:bg-[#0f0f0f] text-neutral-950 dark:text-neutral-100">
        <header class="sticky top-0 z-30 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/90 dark:bg-[#0f0f0f]/90 backdrop-blur-md pt-safe">
          <div class="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div class="flex items-center gap-3 min-w-0">
              <img
                src="./assets/aistudio/Gemini_Generated_Image_hwgudohwgudohwgu_b0b93ed6.jpeg"
                alt="Logo Lotería by XivIoT"
                width="36"
                height="36"
                referrerpolicy="no-referrer"
                class="h-9 w-9 rounded-lg object-cover border border-neutral-200 dark:border-neutral-700 shrink-0 bg-black"
              />
              <a href="./" class="text-base sm:text-lg font-bold tracking-tight text-neutral-950 dark:text-neutral-100 whitespace-nowrap truncate">
                Lotería by XivIoT
              </a>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <a
                href="https://xiviot.com/"
                class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-neutral-100 hover:bg-neutral-200/60 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0"
              >
                ${ICONS.arrowLeft}
                <span class="hidden sm:inline">Volver a la Suite</span>
                <span class="sm:hidden">Suite</span>
              </a>

              <div id="pwa-install-slot" class="flex items-center"></div>

              <button
                type="button"
                id="theme-toggle-btn"
                aria-label="${isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}"
                title="${isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}"
                class="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors shrink-0"
              >
                ${isDark ? ICONS.sun : ICONS.moon}
              </button>
            </div>
          </div>
        </header>

        <main class="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-6 sm:py-8">
          <div id="offline-indicator" class="hidden mb-4"></div>

          <div class="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h1 class="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950 dark:text-neutral-100" style="text-wrap: balance;">
                Comprobar resultados y premios SELAE
              </h1>
              <p id="dataset-meta" class="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                Cargando últimos sorteos oficiales…
              </p>
            </div>
          </div>

          <div id="mobile-view-tabs" class="lg:hidden mb-5 grid grid-cols-2 gap-1 p-1 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-900">
            <button
              type="button"
              data-mobile-tab="checker"
              class="min-h-[44px] rounded-lg text-xs font-semibold transition-colors"
            >
              Comprobador
            </button>
            <button
              type="button"
              data-mobile-tab="tickets"
              class="min-h-[44px] rounded-lg text-xs font-semibold transition-colors"
            >
              Mis Boletos (<span id="mobile-tickets-count">${this.tickets.length}</span>)
            </button>
          </div>

          <div id="app-content" class="grid grid-cols-1 lg:grid-cols-[minmax(0,1.45fr)_minmax(340px,1fr)] gap-6 items-start">
            <div id="checker-column" class="space-y-5">
              <div class="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 text-sm text-neutral-600 dark:text-neutral-400">
                Cargando sorteos…
              </div>
            </div>
            <aside id="tickets-column" class="hidden lg:block"></aside>
          </div>
        </main>

        <footer class="border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 pb-safe">
          <div class="mx-auto max-w-6xl px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div class="space-y-1 max-w-2xl">
              <p class="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                Aviso legal: Los resultados mostrados tienen carácter meramente informativo. El único documento válido para el cobro de premios es la lista oficial publicada por Loterías y Apuestas del Estado (SELAE).
              </p>
              <p class="text-xs text-neutral-500 dark:text-neutral-500">
                Lotería by XivIoT · Herramienta gratuita y offline · <a href="https://xiviot.com/" class="underline hover:text-neutral-900 dark:hover:text-neutral-200">xiviot.com</a>
              </p>
            </div>
            <a
              href="${KOFI_URL}"
              target="_blank"
              rel="noopener noreferrer"
              class="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-xs font-semibold text-neutral-950 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors whitespace-nowrap shrink-0"
            >
              ${ICONS.kofiCup}
              <span>Donación</span>
            </a>
          </div>
        </footer>
      </div>
    `;

    initPWAInstall(this.root.querySelector('#pwa-install-slot'));
    initOfflineIndicator(this.root.querySelector('#offline-indicator'));

    const themeBtn = this.root.querySelector('#theme-toggle-btn');
    themeBtn?.addEventListener('click', () => {
      const next = toggleTheme();
      themeBtn.innerHTML = next === 'dark' ? ICONS.sun : ICONS.moon;
      const label = next === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
      themeBtn.setAttribute('aria-label', label);
      themeBtn.setAttribute('title', label);
    });

    this.root.querySelectorAll('[data-mobile-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const view = btn.getAttribute('data-mobile-tab') as 'checker' | 'tickets';
        this.mobileView = view;
        this.syncMobileTabs();
      });
    });

    this.syncMobileTabs();
  }

  private syncMobileTabs(): void {
    const checkerCol = this.root.querySelector('#checker-column');
    const ticketsCol = this.root.querySelector('#tickets-column');
    const countEl = this.root.querySelector('#mobile-tickets-count');
    if (countEl) countEl.textContent = String(this.tickets.length);

    this.root.querySelectorAll('[data-mobile-tab]').forEach((btn) => {
      const tab = btn.getAttribute('data-mobile-tab');
      const active = tab === this.mobileView;
      btn.className = `min-h-[44px] rounded-lg text-xs font-semibold transition-colors ${
        active
          ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-neutral-100 shadow-sm'
          : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-100'
      }`;
    });

    if (checkerCol && ticketsCol) {
      if (this.mobileView === 'checker') {
        checkerCol.classList.remove('hidden');
        ticketsCol.classList.add('hidden', 'lg:block');
      } else {
        checkerCol.classList.add('hidden', 'lg:block');
        ticketsCol.classList.remove('hidden');
      }
    }
  }

  private renderLoadError(message: string): void {
    const checkerCol = this.root.querySelector('#checker-column');
    if (checkerCol) {
      checkerCol.innerHTML = `
        <div class="rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-6 text-sm text-red-900 dark:text-red-200">
          <p class="font-semibold">Error al cargar los resultados</p>
          <p class="mt-1 text-xs">${escapeHtml(message)}</p>
        </div>
      `;
    }
  }

  private renderAll(): void {
    this.updateMetaLine();
    this.renderCheckerColumn();
    this.renderTicketsColumn();
    this.syncMobileTabs();
  }

  private updateMetaLine(): void {
    const metaEl = this.root.querySelector('#dataset-meta');
    if (!metaEl || !this.dataset) return;
    const updatedText = formatUpdateTimestamp(this.dataset.ultimaActualizacion);
    const originText = this.dataSource === 'cache' ? 'Caché local sin conexión' : 'Datos SELAE';
    metaEl.innerHTML = `${escapeHtml(originText)} · Última actualización: <span class="font-mono tabular-nums">${escapeHtml(updatedText)}</span>`;
  }

  private renderCheckerColumn(): void {
    const checkerCol = this.root.querySelector('#checker-column');
    if (!checkerCol || !this.dataset) return;

    const draws = getDrawsForGame(this.dataset, this.activeGame);
    const currentDraw = this.getCurrentDraw();
    const config = getGameConfig(this.activeGame);

    const gameTabsHtml = GAME_CONFIGS.map((game) => {
      const isActive = game.id === this.activeGame;
      return `
        <button
          type="button"
          data-select-game="${game.id}"
          class="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            isActive
              ? 'bg-neutral-950 text-white dark:bg-neutral-100 dark:text-neutral-950'
              : 'border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
          }"
        >
          ${escapeHtml(game.shortName)}
        </button>
      `;
    }).join('');

    const drawOptionsHtml = draws
      .map((draw) => {
        const selected = draw.id_sorteo === currentDraw?.id_sorteo ? 'selected' : '';
        const title =
          this.activeGame === 'LNAC' && (draw as SorteoLNAC).titulo
            ? ` · ${(draw as SorteoLNAC).titulo}`
            : '';
        return `<option value="${escapeHtml(draw.id_sorteo)}" ${selected}>${escapeHtml(formatDrawDate(draw.fecha_sorteo, draw.dia_semana))}${escapeHtml(title)}</option>`;
      })
      .join('');

    checkerCol.innerHTML = `
      <nav aria-label="Seleccionar sorteo" class="flex flex-wrap gap-2">
        ${gameTabsHtml}
      </nav>

      <section class="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 sm:p-6 space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-base font-semibold text-neutral-950 dark:text-neutral-100">
              Comprobar ${escapeHtml(config.name)}
            </h2>
            <p class="text-xs text-neutral-600 dark:text-neutral-400">
              ${escapeHtml(config.schedule)} · ${escapeHtml(config.description)}
            </p>
          </div>
          <div class="sm:w-64 shrink-0">
            <label for="draw-date-select" class="sr-only">Fecha del sorteo</label>
            <select
              id="draw-date-select"
              data-select-draw
              class="w-full min-h-[44px] rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 px-3 text-xs font-medium text-neutral-950 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-950 dark:focus:ring-neutral-200"
            >
              ${drawOptionsHtml || '<option value="">Sin sorteos</option>'}
            </select>
          </div>
        </div>

        <form data-checker-form class="space-y-4">
          ${renderCheckerFormHtml(this.activeGame, this.formValues, this.validationError)}

          <div class="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              class="min-h-[48px] px-6 py-2.5 rounded-lg text-sm font-semibold bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-950 dark:hover:bg-neutral-200 transition-colors whitespace-nowrap"
            >
              Comprobar premio
            </button>
            <button
              type="button"
              data-btn-toggle-save
              class="min-h-[48px] inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
            >
              ${ICONS.bookmark}
              <span>Guardar boleto</span>
            </button>
          </div>
        </form>

        ${
          this.showSaveAliasForm
            ? `<form data-save-alias-form class="pt-3 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center gap-2">
                <label for="ticket-alias-input" class="sr-only">Alias del boleto</label>
                <input
                  id="ticket-alias-input"
                  type="text"
                  name="alias"
                  maxlength="40"
                  placeholder="Nombre del boleto (ej. Décimo oficina)"
                  class="min-h-[44px] flex-1 min-w-[200px] rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 px-3 text-xs font-medium text-neutral-950 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-950 dark:focus:ring-neutral-200"
                />
                <button
                  type="submit"
                  class="min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold bg-neutral-950 text-white dark:bg-neutral-100 dark:text-neutral-950 whitespace-nowrap"
                >
                  Confirmar guardado
                </button>
                <button
                  type="button"
                  data-cancel-save-alias
                  class="min-h-[44px] px-3 py-2 rounded-lg text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  Cancelar
                </button>
              </form>`
            : ''
        }
      </section>

      <div id="result-card-slot">
        ${
          this.lastCheck && currentDraw
            ? renderResultCardHtml(this.lastCheck.jugada, currentDraw, this.lastCheck.result)
            : ''
        }
      </div>

      ${renderDrawSummaryHtml(this.activeGame, currentDraw)}
    `;

    this.bindCheckerEvents();
  }

  private bindCheckerEvents(): void {
    const checkerCol = this.root.querySelector('#checker-column');
    if (!checkerCol) return;

    checkerCol.querySelectorAll('[data-select-game]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextGame = btn.getAttribute('data-select-game') as GameId;
        if (nextGame && nextGame !== this.activeGame) {
          this.activeGame = nextGame;
          this.validationError = null;
          this.lastCheck = null;
          this.showSaveAliasForm = false;
          this.resetFormForGame(nextGame);
          this.selectDefaultDrawForGame(nextGame);
          this.renderAll();
        }
      });
    });

    checkerCol.querySelector('[data-select-draw]')?.addEventListener('change', (e) => {
      const target = e.target as HTMLSelectElement;
      this.selectedDrawId = target.value;
      if (this.lastCheck) {
        const currentDraw = this.getCurrentDraw();
        if (currentDraw) {
          this.lastCheck = {
            jugada: this.lastCheck.jugada,
            result: checkPrize(this.lastCheck.jugada, currentDraw),
          };
        }
      }
      this.renderCheckerColumn();
    });

    const lnacInput = checkerCol.querySelector('[data-input-lnac-numero]') as HTMLInputElement | null;
    lnacInput?.addEventListener('input', () => {
      const cleaned = lnacInput.value.replace(/\D/g, '').slice(0, 5);
      lnacInput.value = cleaned;
      this.formValues.lnacNumero = cleaned;
      this.validationError = null;
    });
    lnacInput?.addEventListener('blur', () => {
      if (this.formValues.lnacNumero) {
        this.formValues.lnacNumero = formatLNACNumber(this.formValues.lnacNumero);
        lnacInput.value = this.formValues.lnacNumero;
      }
    });

    checkerCol.querySelector('[data-decimos-minus]')?.addEventListener('click', () => {
      this.formValues.lnacDecimos = Math.max(1, this.formValues.lnacDecimos - 1);
      const valEl = checkerCol.querySelector('[data-decimos-value]');
      if (valEl) valEl.textContent = String(this.formValues.lnacDecimos);
      if (this.lastCheck && this.lastCheck.jugada.gameId === 'LNAC') {
        this.runCheck();
      }
    });

    checkerCol.querySelector('[data-decimos-plus]')?.addEventListener('click', () => {
      this.formValues.lnacDecimos = Math.min(100, this.formValues.lnacDecimos + 1);
      const valEl = checkerCol.querySelector('[data-decimos-value]');
      if (valEl) valEl.textContent = String(this.formValues.lnacDecimos);
      if (this.lastCheck && this.lastCheck.jugada.gameId === 'LNAC') {
        this.runCheck();
      }
    });

    const mainInputs = Array.from(
      checkerCol.querySelectorAll('[data-input-main]'),
    ) as HTMLInputElement[];

    mainInputs.forEach((input, idx) => {
      input.addEventListener('input', () => {
        const maxVal =
          this.activeGame === 'EMIL'
            ? 50
            : this.activeGame === 'ELGR'
              ? 54
              : this.activeGame === 'EDMS'
                ? 40
                : 49;
        let digits = input.value.replace(/\D/g, '').slice(0, 2);
        if (digits !== '' && Number(digits) > maxVal) {
          digits = String(maxVal);
        }
        input.value = digits;
        this.formValues.numeros[idx] = digits;
        this.validationError = null;

        if (digits.length === 2 && idx < mainInputs.length - 1) {
          mainInputs[idx + 1].focus();
        }
      });
    });

    const starInputs = Array.from(
      checkerCol.querySelectorAll('[data-input-star]'),
    ) as HTMLInputElement[];

    starInputs.forEach((input, idx) => {
      input.addEventListener('input', () => {
        let digits = input.value.replace(/\D/g, '').slice(0, 2);
        if (digits !== '' && Number(digits) > 12) {
          digits = '12';
        }
        input.value = digits;
        this.formValues.extraNumeros[idx] = digits;
        this.validationError = null;
        if (digits.length === 2 && idx === 0 && starInputs[1]) {
          starInputs[1].focus();
        }
      });
    });

    const singleExtra = checkerCol.querySelector('[data-input-single-extra]') as HTMLInputElement | null;
    singleExtra?.addEventListener('input', () => {
      let digits = singleExtra.value.replace(/\D/g, '').slice(0, 1);
      if (this.activeGame === 'EDMS' && digits !== '') {
        const n = Number(digits);
        if (n < 1) digits = '1';
        if (n > 5) digits = '5';
      }
      singleExtra.value = digits;
      this.formValues.singleExtra = digits;
      this.validationError = null;
    });

    const optCode = checkerCol.querySelector('[data-input-optional-code]') as HTMLInputElement | null;
    optCode?.addEventListener('input', () => {
      if (this.activeGame === 'LAPR') {
        optCode.value = optCode.value.replace(/\D/g, '').slice(0, 7);
      } else {
        optCode.value = optCode.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 10);
      }
      this.formValues.optionalCode = optCode.value;
    });

    checkerCol.querySelector('[data-btn-clear]')?.addEventListener('click', () => {
      this.resetFormForGame(this.activeGame);
      this.validationError = null;
      this.lastCheck = null;
      this.renderCheckerColumn();
    });

    checkerCol.querySelector('[data-btn-random]')?.addEventListener('click', () => {
      this.fillRandomForGame(this.activeGame);
      this.validationError = null;
      this.renderCheckerColumn();
    });

    checkerCol.querySelector('[data-checker-form]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.runCheck();
    });

    checkerCol.querySelector('[data-btn-toggle-save]')?.addEventListener('click', () => {
      const built = this.buildAndValidateJugada();
      if (!built.ok) {
        this.validationError = built.error;
        this.renderCheckerColumn();
        return;
      }
      this.showSaveAliasForm = !this.showSaveAliasForm;
      this.renderCheckerColumn();
      if (this.showSaveAliasForm) {
        const aliasInput = checkerCol.querySelector('#ticket-alias-input') as HTMLInputElement | null;
        aliasInput?.focus();
      }
    });

    checkerCol.querySelector('[data-cancel-save-alias]')?.addEventListener('click', () => {
      this.showSaveAliasForm = false;
      this.renderCheckerColumn();
    });

    checkerCol.querySelector('[data-save-alias-form]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const built = this.buildAndValidateJugada();
      if (!built.ok) {
        this.validationError = built.error;
        this.renderCheckerColumn();
        return;
      }
      const form = e.target as HTMLFormElement;
      const alias = (new FormData(form).get('alias') as string | null) ?? '';
      this.tickets = addSavedTicket(alias, built.jugada);
      this.showSaveAliasForm = false;
      this.ticketStatusMsg = {type: 'ok', text: 'Boleto guardado en Mis Boletos.'};
      this.batchResults = null;
      this.renderAll();
    });
  }

  private resetFormForGame(gameId: GameId): void {
    this.formValues = {
      lnacNumero: '',
      lnacDecimos: 1,
      numeros: gameId === 'EMIL' || gameId === 'ELGR' ? ['', '', '', '', ''] : ['', '', '', '', '', ''],
      extraNumeros: ['', ''],
      singleExtra: '',
      optionalCode: '',
    };
  }

  private fillRandomForGame(gameId: GameId): void {
    const pickUnique = (count: number, min: number, max: number) => {
      const set = new Set<number>();
      while (set.size < count) {
        set.add(Math.floor(Math.random() * (max - min + 1)) + min);
      }
      return [...set].sort((a, b) => a - b).map((n) => String(n).padStart(2, '0'));
    };

    if (gameId === 'LAPR' || gameId === 'BONO') {
      this.formValues.numeros = pickUnique(6, 1, 49);
      this.formValues.singleExtra = String(Math.floor(Math.random() * 10));
    } else if (gameId === 'EMIL') {
      this.formValues.numeros = pickUnique(5, 1, 50);
      this.formValues.extraNumeros = pickUnique(2, 1, 12);
    } else if (gameId === 'ELGR') {
      this.formValues.numeros = pickUnique(5, 1, 54);
      this.formValues.singleExtra = String(Math.floor(Math.random() * 10));
    } else if (gameId === 'EDMS') {
      this.formValues.numeros = pickUnique(6, 1, 40);
      this.formValues.singleExtra = String(Math.floor(Math.random() * 5) + 1);
    }
  }

  private buildAndValidateJugada():
    | {ok: true; jugada: Jugada}
    | {ok: false; error: string} {
    if (this.activeGame === 'LNAC') {
      const raw = this.formValues.lnacNumero.replace(/\D/g, '');
      if (!raw) {
        return {ok: false, error: 'Introduce un número de décimo de hasta 5 cifras.'};
      }
      const numero = formatLNACNumber(raw);
      this.formValues.lnacNumero = numero;
      return {
        ok: true,
        jugada: {
          gameId: 'LNAC',
          numero,
          decimos: Math.max(1, this.formValues.lnacDecimos),
        },
      };
    }

    const expectedCount = this.activeGame === 'EMIL' || this.activeGame === 'ELGR' ? 5 : 6;
    const maxMain =
      this.activeGame === 'EMIL'
        ? 50
        : this.activeGame === 'ELGR'
          ? 54
          : this.activeGame === 'EDMS'
            ? 40
            : 49;

    const nums: number[] = [];
    for (let i = 0; i < expectedCount; i++) {
      const val = this.formValues.numeros[i]?.trim() ?? '';
      if (!val) {
        return {ok: false, error: `Completa los ${expectedCount} números principales.`};
      }
      const n = Number(val);
      if (!Number.isInteger(n) || n < 1 || n > maxMain) {
        return {ok: false, error: `Todos los números deben estar entre 1 y ${maxMain}.`};
      }
      if (nums.includes(n)) {
        return {ok: false, error: `Número repetido (${n}). No puede haber duplicados.`};
      }
      nums.push(n);
    }
    nums.sort((a, b) => a - b);

    if (this.activeGame === 'LAPR') {
      const rStr = this.formValues.singleExtra.trim();
      const reintegro = rStr === '' ? null : Number(rStr);
      if (reintegro !== null && (reintegro < 0 || reintegro > 9)) {
        return {ok: false, error: 'El reintegro debe estar entre 0 y 9.'};
      }
      const joker = this.formValues.optionalCode.replace(/\D/g, '');
      if (joker && joker.length !== 7) {
        return {ok: false, error: 'El código de El Joker debe tener exactamente 7 cifras.'};
      }
      return {
        ok: true,
        jugada: {
          gameId: 'LAPR',
          numeros: nums,
          reintegro,
          ...(joker ? {joker} : {}),
        },
      };
    }

    if (this.activeGame === 'BONO') {
      const rStr = this.formValues.singleExtra.trim();
      const reintegro = rStr === '' ? null : Number(rStr);
      if (reintegro !== null && (reintegro < 0 || reintegro > 9)) {
        return {ok: false, error: 'El reintegro debe estar entre 0 y 9.'};
      }
      return {ok: true, jugada: {gameId: 'BONO', numeros: nums, reintegro}};
    }

    if (this.activeGame === 'EMIL') {
      const stars: number[] = [];
      for (let i = 0; i < 2; i++) {
        const val = this.formValues.extraNumeros[i]?.trim() ?? '';
        if (!val) {
          return {ok: false, error: 'Introduce las 2 estrellas (1 a 12).'};
        }
        const s = Number(val);
        if (!Number.isInteger(s) || s < 1 || s > 12) {
          return {ok: false, error: 'Las estrellas deben estar entre 1 y 12.'};
        }
        if (stars.includes(s)) {
          return {ok: false, error: `Estrella repetida (${s}). Elige dos estrellas distintas.`};
        }
        stars.push(s);
      }
      stars.sort((a, b) => a - b);
      const elMillon = this.formValues.optionalCode.trim().toUpperCase();
      return {
        ok: true,
        jugada: {
          gameId: 'EMIL',
          numeros: nums,
          estrellas: stars,
          ...(elMillon ? {elMillon} : {}),
        },
      };
    }

    if (this.activeGame === 'ELGR') {
      const cStr = this.formValues.singleExtra.trim();
      const clave = cStr === '' ? null : Number(cStr);
      if (clave === null || clave < 0 || clave > 9) {
        return {ok: false, error: 'Introduce el número clave (0 a 9).'};
      }
      return {ok: true, jugada: {gameId: 'ELGR', numeros: nums, clave}};
    }

    const sStr = this.formValues.singleExtra.trim();
    const sueno = sStr === '' ? null : Number(sStr);
    if (sueno === null || sueno < 1 || sueno > 5) {
      return {ok: false, error: 'Introduce el número Sueño (1 a 5).'};
    }
    return {ok: true, jugada: {gameId: 'EDMS', numeros: nums, sueno}};
  }

  private runCheck(): void {
    const currentDraw = this.getCurrentDraw();
    if (!currentDraw) return;

    const built = this.buildAndValidateJugada();
    if (!built.ok) {
      this.validationError = built.error;
      this.lastCheck = null;
      this.renderCheckerColumn();
      return;
    }

    this.validationError = null;
    const result = checkPrize(built.jugada, currentDraw);
    this.lastCheck = {jugada: built.jugada, result};
    this.renderCheckerColumn();
  }

  private renderTicketsColumn(): void {
    const ticketsCol = this.root.querySelector('#tickets-column');
    if (!ticketsCol) return;

    ticketsCol.innerHTML = renderSavedTicketsPanelHtml(
      this.tickets,
      this.activeGame,
      this.editingTicketId,
      this.confirmDeleteId,
      this.batchResults,
      this.ticketStatusMsg,
    );

    this.bindTicketsEvents();
  }

  private bindTicketsEvents(): void {
    const ticketsCol = this.root.querySelector('#tickets-column');
    if (!ticketsCol) return;

    ticketsCol.querySelector('[data-btn-check-all]')?.addEventListener('click', () => {
      if (!this.dataset) return;
      this.batchResults = this.tickets.map((ticket) => {
        const draws = getDrawsForGame(this.dataset!, ticket.gameId);
        const draw =
          ticket.gameId === this.activeGame
            ? this.getCurrentDraw() ?? draws[0]
            : draws[0];
        if (!draw) {
          return {ticket, result: null, drawLabel: 'Sin datos'};
        }
        return {
          ticket,
          result: checkPrize(ticket.jugada, draw),
          drawLabel: formatDrawDate(draw.fecha_sorteo),
        };
      });
      this.ticketStatusMsg = null;
      this.renderTicketsColumn();
    });

    ticketsCol.querySelectorAll('[data-load-ticket]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-load-ticket');
        const ticket = this.tickets.find((t) => t.id === id);
        if (!ticket) return;
        this.loadTicketIntoChecker(ticket);
      });
    });

    ticketsCol.querySelectorAll('[data-edit-ticket]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.editingTicketId = btn.getAttribute('data-edit-ticket');
        this.confirmDeleteId = null;
        this.renderTicketsColumn();
      });
    });

    ticketsCol.querySelector('[data-cancel-edit]')?.addEventListener('click', () => {
      this.editingTicketId = null;
      this.renderTicketsColumn();
    });

    ticketsCol.querySelectorAll('[data-edit-alias-form]').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = form.getAttribute('data-edit-alias-form') ?? '';
        const alias = (new FormData(form as HTMLFormElement).get('alias') as string | null) ?? '';
        this.tickets = updateSavedTicketAlias(id, alias);
        this.editingTicketId = null;
        this.ticketStatusMsg = {type: 'ok', text: 'Alias actualizado.'};
        this.renderTicketsColumn();
      });
    });

    ticketsCol.querySelectorAll('[data-ask-delete]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.confirmDeleteId = btn.getAttribute('data-ask-delete');
        this.editingTicketId = null;
        this.renderTicketsColumn();
      });
    });

    ticketsCol.querySelector('[data-cancel-delete]')?.addEventListener('click', () => {
      this.confirmDeleteId = null;
      this.renderTicketsColumn();
    });

    ticketsCol.querySelectorAll('[data-confirm-delete]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-confirm-delete') ?? '';
        this.tickets = deleteSavedTicket(id);
        this.confirmDeleteId = null;
        this.batchResults = this.batchResults?.filter((b) => b.ticket.id !== id) ?? null;
        this.ticketStatusMsg = {type: 'ok', text: 'Boleto eliminado.'};
        this.renderAll();
      });
    });

    ticketsCol.querySelector('[data-btn-export-tickets]')?.addEventListener('click', () => {
      exportTicketsJson(this.tickets);
      this.ticketStatusMsg = {type: 'ok', text: 'Copia de seguridad descargada.'};
      this.renderTicketsColumn();
    });

    const importInput = ticketsCol.querySelector(
      '[data-input-import-tickets]',
    ) as HTMLInputElement | null;
    importInput?.addEventListener('change', async () => {
      const file = importInput.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        this.tickets = parseImportedTicketsJson(text);
        this.batchResults = null;
        this.ticketStatusMsg = {type: 'ok', text: 'Boletos importados correctamente.'};
      } catch (err) {
        this.ticketStatusMsg = {
          type: 'err',
          text: err instanceof Error ? err.message : 'Archivo JSON inválido.',
        };
      }
      this.renderAll();
    });
  }

  private loadTicketIntoChecker(ticket: SavedTicket): void {
    this.activeGame = ticket.gameId;
    this.selectDefaultDrawForGame(ticket.gameId);
    this.resetFormForGame(ticket.gameId);
    const j = ticket.jugada;

    if (j.gameId === 'LNAC') {
      this.formValues.lnacNumero = j.numero;
      this.formValues.lnacDecimos = j.decimos;
    } else if (j.gameId === 'LAPR') {
      this.formValues.numeros = j.numeros.map((n) => String(n).padStart(2, '0'));
      this.formValues.singleExtra = j.reintegro !== null ? String(j.reintegro) : '';
      this.formValues.optionalCode = j.joker ?? '';
    } else if (j.gameId === 'BONO') {
      this.formValues.numeros = j.numeros.map((n) => String(n).padStart(2, '0'));
      this.formValues.singleExtra = j.reintegro !== null ? String(j.reintegro) : '';
    } else if (j.gameId === 'EMIL') {
      this.formValues.numeros = j.numeros.map((n) => String(n).padStart(2, '0'));
      this.formValues.extraNumeros = j.estrellas.map((s) => String(s).padStart(2, '0'));
      this.formValues.optionalCode = j.elMillon ?? '';
    } else if (j.gameId === 'ELGR') {
      this.formValues.numeros = j.numeros.map((n) => String(n).padStart(2, '0'));
      this.formValues.singleExtra = j.clave !== null ? String(j.clave) : '';
    } else if (j.gameId === 'EDMS') {
      this.formValues.numeros = j.numeros.map((n) => String(n).padStart(2, '0'));
      this.formValues.singleExtra = j.sueno !== null ? String(j.sueno) : '';
    }

    this.mobileView = 'checker';
    this.runCheck();
    this.syncMobileTabs();
  }
}
