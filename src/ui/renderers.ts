import {formatEuros} from '../engine/prizeChecker.ts';
import {formatDrawDate, getGameConfig} from '../services/loteriaService.ts';
import type {
  GameId,
  Jugada,
  PrizeResult,
  SavedTicket,
  SorteoCombinacion,
  SorteoLNAC,
} from '../types/loteria.ts';
import {ICONS} from './icons.ts';
import {formatTicketSummary} from './savedTickets.ts';

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface CheckerFormValues {
  lnacNumero: string;
  lnacDecimos: number;
  numeros: string[];
  extraNumeros: string[];
  singleExtra: string;
  optionalCode: string;
}

export interface BatchCheckEntry {
  ticket: SavedTicket;
  result: PrizeResult | null;
  drawLabel: string;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)]';

export function renderDrawSummaryHtml(
  gameId: GameId,
  sorteo: SorteoLNAC | SorteoCombinacion | null,
): string {
  if (!sorteo) {
    return `
      <div class="rounded-[24px] md-card-border bg-[var(--md-surface-container-low)] p-6 text-sm text-[var(--md-on-surface-variant)]">
        No hay sorteos disponibles para este juego.
      </div>
    `;
  }

  const config = getGameConfig(gameId);
  const dateLabel = formatDrawDate(sorteo.fecha_sorteo, sorteo.dia_semana);

  if (gameId === 'LNAC') {
    const lnac = sorteo as SorteoLNAC;
    const mayorPrizes = [
      {label: '1er Premio', val: lnac.primerPremio, primary: true},
      {label: '2º Premio', val: lnac.segundoPremio, primary: false},
      ...(lnac.tercerPremio ? [{label: '3er Premio', val: lnac.tercerPremio, primary: false}] : []),
    ];

    const mayorColsClass =
      mayorPrizes.length >= 3
        ? 'sm:grid-cols-3'
        : mayorPrizes.length === 2
          ? 'sm:grid-cols-2'
          : 'sm:grid-cols-1';

    return `
      <section class="rounded-[24px] md-card-border bg-[var(--md-surface-container-low)] p-5 sm:p-6">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <div class="min-w-0">
            <h2 class="text-base font-bold text-[var(--md-on-surface)]">
              ${escapeHtml(lnac.titulo || config.name)}
            </h2>
            <p class="mt-0.5 text-xs text-[var(--md-on-surface-variant)] tabular-nums">
              ${escapeHtml(dateLabel)}${lnac.precioDecimo ? ` · Décimo ${formatEuros(lnac.precioDecimo)}` : ''}
            </p>
          </div>
          <span class="text-xs font-mono tabular-nums text-[var(--md-secondary)] font-semibold">
            Reintegros: ${lnac.reintegros.map((r) => escapeHtml(r)).join(', ') || '—'}
          </span>
        </div>

        <div class="mt-4 grid grid-cols-1 ${mayorColsClass} gap-3">
          ${mayorPrizes
            .map(
              (item) => `
            <div class="rounded-2xl ${
              item.primary
                ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                : 'md-card-border bg-[var(--md-surface-container)] text-[var(--md-on-surface)]'
            } px-4 py-3.5 flex items-center justify-between sm:block">
              <span class="text-xs font-semibold ${
                item.primary
                  ? 'text-[var(--md-on-primary-container)]'
                  : 'text-[var(--md-on-surface-variant)]'
              }">${escapeHtml(item.label)}</span>
              <div class="sm:mt-1 font-mono tabular-nums text-2xl font-bold tracking-wider">
                ${escapeHtml(item.val.padStart(5, '0'))}
              </div>
            </div>
          `,
            )
            .join('')}
        </div>

        ${
          lnac.cuartosPremios.length > 0 || lnac.quintosPremios.length > 0
            ? `
          <div class="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            ${
              lnac.cuartosPremios.length > 0
                ? `<div class="text-[var(--md-on-surface-variant)]">
                    <span class="font-semibold text-[var(--md-on-surface)]">Cuartos premios:</span>
                    <span class="font-mono tabular-nums ml-1">${lnac.cuartosPremios.map(escapeHtml).join(' · ')}</span>
                  </div>`
                : ''
            }
            ${
              lnac.quintosPremios.length > 0
                ? `<div class="text-[var(--md-on-surface-variant)]">
                    <span class="font-semibold text-[var(--md-on-surface)]">Quintos premios:</span>
                    <span class="font-mono tabular-nums ml-1">${lnac.quintosPremios.map(escapeHtml).join(' · ')}</span>
                  </div>`
                : ''
            }
          </div>
        `
            : ''
        }

        <div class="mt-4 pt-3.5 border-t border-[var(--md-outline-variant)]/40 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-[var(--md-on-surface-variant)]">
          <div>
            <span class="font-semibold text-[var(--md-on-surface)]">4 cifras:</span>
            <span class="font-mono tabular-nums ml-1">${lnac.extraccionesDeCuatroCifras.map(escapeHtml).join(', ') || '—'}</span>
          </div>
          <div>
            <span class="font-semibold text-[var(--md-on-surface)]">3 cifras:</span>
            <span class="font-mono tabular-nums ml-1">${lnac.extraccionesDeTresCifras.map(escapeHtml).join(', ') || '—'}</span>
          </div>
          <div>
            <span class="font-semibold text-[var(--md-on-surface)]">2 cifras:</span>
            <span class="font-mono tabular-nums ml-1">${lnac.extraccionesDeDosCifras.map(escapeHtml).join(', ') || '—'}</span>
          </div>
        </div>

        ${renderEscrutinioDetails(lnac.escrutinio, true)}
      </section>
    `;
  }

  const comb = sorteo as SorteoCombinacion;
  const mainBalls = comb.numeros
    .map(
      (n) => `
      <span class="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] font-mono tabular-nums text-sm font-bold">
        ${String(n).padStart(2, '0')}
      </span>
    `,
    )
    .join('');

  let extrasHtml = '';
  if (gameId === 'LAPR' || gameId === 'BONO') {
    extrasHtml = `
      ${
        comb.complementario !== null && comb.complementario !== undefined
          ? `<div class="flex items-center gap-1.5">
              <span class="text-xs font-semibold text-[var(--md-on-surface-variant)]">C</span>
              <span class="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] font-mono tabular-nums text-sm font-bold">
                ${String(comb.complementario).padStart(2, '0')}
              </span>
            </div>`
          : ''
      }
      ${
        comb.reintegro !== null && comb.reintegro !== undefined
          ? `<div class="flex items-center gap-1.5">
              <span class="text-xs font-semibold text-[var(--md-on-surface-variant)]">R</span>
              <span class="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--md-tertiary-container)] text-[var(--md-on-tertiary-container)] font-mono tabular-nums text-sm font-bold">
                ${comb.reintegro}
              </span>
            </div>`
          : ''
      }
    `;
  } else if (gameId === 'EMIL') {
    extrasHtml = (comb.estrellas ?? [])
      .map(
        (s) => `
        <span class="inline-flex h-10 w-10 items-center justify-center gap-0.5 rounded-full bg-[var(--md-tertiary-container)] text-[var(--md-on-tertiary-container)] font-mono tabular-nums text-sm font-bold" title="Estrella">
          ${ICONS.star}<span>${String(s).padStart(2, '0')}</span>
        </span>
      `,
      )
      .join('');
  } else if (gameId === 'ELGR' && comb.clave !== null && comb.clave !== undefined) {
    extrasHtml = `
      <div class="flex items-center gap-1.5">
        <span class="text-xs font-semibold text-[var(--md-on-surface-variant)]">Clave</span>
        <span class="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--md-tertiary-container)] text-[var(--md-on-tertiary-container)] font-mono tabular-nums text-sm font-bold">
          ${comb.clave}
        </span>
      </div>
    `;
  } else if (gameId === 'EDMS' && comb.sueno !== null && comb.sueno !== undefined) {
    extrasHtml = `
      <div class="flex items-center gap-1.5">
        <span class="text-xs font-semibold text-[var(--md-on-surface-variant)]">Sueño</span>
        <span class="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--md-tertiary-container)] text-[var(--md-on-tertiary-container)] font-mono tabular-nums text-sm font-bold">
          ${comb.sueno}
        </span>
      </div>
    `;
  }

  const secondarySpecial =
    gameId === 'LAPR' && comb.joker
      ? `<p class="mt-3.5 text-xs text-[var(--md-on-surface-variant)]">El Joker: <span class="font-mono tabular-nums font-bold text-[var(--md-on-surface)]">${escapeHtml(comb.joker)}</span></p>`
      : gameId === 'EMIL' && comb.elMillon
        ? `<p class="mt-3.5 text-xs text-[var(--md-on-surface-variant)]">El Millón: <span class="font-mono tabular-nums font-bold text-[var(--md-on-surface)]">${escapeHtml(comb.elMillon)}</span></p>`
        : '';

  return `
    <section class="rounded-[24px] md-card-border bg-[var(--md-surface-container-low)] p-5 sm:p-6">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 class="text-base font-bold text-[var(--md-on-surface)]">
            Combinación ganadora · ${escapeHtml(config.name)}
          </h2>
          <p class="mt-0.5 text-xs text-[var(--md-on-surface-variant)] tabular-nums">
            ${escapeHtml(dateLabel)}${comb.bote ? ` · Bote ${formatEuros(comb.bote)}` : ''}
          </p>
        </div>
      </div>

      <div class="mt-4 flex flex-wrap items-center gap-2.5">
        ${mainBalls}
        ${extrasHtml ? `<span class="mx-1 h-6 w-px bg-[var(--md-outline-variant)]/60" aria-hidden="true"></span>${extrasHtml}` : ''}
      </div>

      ${secondarySpecial}
      ${renderEscrutinioDetails(comb.escrutinio, false)}
    </section>
  `;
}

function renderEscrutinioDetails(
  escrutinio: SorteoLNAC['escrutinio'],
  isLNAC: boolean,
): string {
  if (!escrutinio || escrutinio.length === 0) return '';

  return `
    <details class="mt-4 pt-3 border-t border-[var(--md-outline-variant)]/40 group">
      <summary class="min-h-[44px] flex cursor-pointer list-none items-center justify-between rounded-2xl px-2 -mx-2 text-xs font-semibold text-[var(--md-secondary)] hover:bg-[var(--md-surface-container)] hover:text-[var(--md-on-surface)] ${FOCUS_RING} md-transition">
        <span>Tabla de escrutinio y premios (${escrutinio.length} categorías)</span>
        <span class="transition-transform duration-150 group-open:rotate-180">${ICONS.chevronDown}</span>
      </summary>
      <div class="mt-2.5 overflow-x-auto md-scrollbar rounded-2xl md-card-border bg-[var(--md-surface-container-lowest)]">
        <table class="w-full text-left text-xs border-collapse">
          <thead>
            <tr class="border-b border-[var(--md-outline-variant)]/40 bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)]">
              <th class="py-2.5 px-3.5 font-semibold">Categoría</th>
              ${!isLNAC ? '<th class="py-2.5 px-3 text-right font-semibold">Acertantes</th>' : ''}
              <th class="py-2.5 px-3.5 text-right font-semibold">${isLNAC ? 'Por décimo' : 'Premio'}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[var(--md-outline-variant)]/25">
            ${escrutinio
              .map(
                (row) => `
              <tr class="hover:bg-[var(--md-surface-container-low)] md-transition">
                <td class="py-2.5 px-3.5 text-[var(--md-on-surface)]">${escapeHtml(row.tipo)}</td>
                ${
                  !isLNAC
                    ? `<td class="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--md-on-surface-variant)]">${new Intl.NumberFormat('es-ES').format(row.ganadores)}</td>`
                    : ''
                }
                <td class="py-2.5 px-3.5 text-right font-mono tabular-nums font-semibold text-[var(--md-on-surface)] whitespace-nowrap">
                  ${row.premio > 0 ? formatEuros(row.premio) : 'Bote'}
                </td>
              </tr>
            `,
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </details>
  `;
}

export function renderCheckerFormHtml(
  gameId: GameId,
  values: CheckerFormValues,
  validationError: string | null,
): string {
  const errorBanner = validationError
    ? `<div role="alert" class="rounded-2xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold">
        ${ICONS.info}
        <span>${escapeHtml(validationError)}</span>
      </div>`
    : '';

  if (gameId === 'LNAC') {
    return `
      <div class="space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] gap-4 items-end">
          <div>
            <label for="lnac-numero-input" class="block text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1.5">
              Número del décimo (5 cifras)
            </label>
            <input
              id="lnac-numero-input"
              type="text"
              inputmode="numeric"
              pattern="[0-9]*"
              maxlength="5"
              autocomplete="off"
              placeholder="Ej. 48291"
              value="${escapeHtml(values.lnacNumero)}"
              data-input-lnac-numero
              class="w-full min-h-[52px] rounded-2xl md-card-border bg-[var(--md-surface-container-lowest)] px-4 py-2 font-mono tabular-nums text-2xl font-bold tracking-[0.22em] text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-variant)]/55 placeholder:tracking-normal placeholder:text-base placeholder:font-normal ${FOCUS_RING} md-transition"
            />
          </div>

          <div>
            <span class="block text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1.5">
              Décimos jugados
            </span>
            <div class="inline-flex items-center rounded-full md-card-border bg-[var(--md-surface-container)] p-0.5">
              <button
                type="button"
                data-decimos-minus
                aria-label="Restar un décimo"
                class="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-full text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-highest)] ${FOCUS_RING} md-transition"
              >
                ${ICONS.minus}
              </button>
              <span
                data-decimos-value
                class="min-w-[3.25rem] text-center font-mono tabular-nums text-base font-bold text-[var(--md-on-surface)]"
              >
                ${values.lnacDecimos}
              </span>
              <button
                type="button"
                data-decimos-plus
                aria-label="Sumar un décimo"
                class="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-full text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-highest)] ${FOCUS_RING} md-transition"
              >
                ${ICONS.plus}
              </button>
            </div>
          </div>
        </div>
        ${errorBanner}
      </div>
    `;
  }

  const mainCount = gameId === 'EMIL' || gameId === 'ELGR' ? 5 : 6;
  const maxMain =
    gameId === 'EMIL' ? 50 : gameId === 'ELGR' ? 54 : gameId === 'EDMS' ? 40 : 49;

  const mainInputs = Array.from({length: mainCount}, (_, idx) => {
    const val = values.numeros[idx] ?? '';
    return `
      <input
        type="text"
        inputmode="numeric"
        pattern="[0-9]*"
        maxlength="2"
        aria-label="Número ${idx + 1} (1 a ${maxMain})"
        placeholder="${String(idx + 1).padStart(2, '0')}"
        value="${escapeHtml(val)}"
        data-input-main="${idx}"
        class="h-12 w-full rounded-2xl md-card-border bg-[var(--md-surface-container-lowest)] text-center font-mono tabular-nums text-base font-bold text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-variant)]/50 ${FOCUS_RING} md-transition"
      />
    `;
  }).join('');

  let extraInputsHtml = '';
  if (gameId === 'LAPR' || gameId === 'BONO') {
    extraInputsHtml = `
      <div>
        <label for="extra-reintegro" class="block text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1.5">
          Reintegro (0–9)
        </label>
        <input
          id="extra-reintegro"
          type="text"
          inputmode="numeric"
          pattern="[0-9]*"
          maxlength="1"
          placeholder="0-9"
          value="${escapeHtml(values.singleExtra)}"
          data-input-single-extra
          class="h-12 w-24 rounded-2xl md-card-border bg-[var(--md-surface-container-lowest)] text-center font-mono tabular-nums text-base font-bold text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-variant)]/50 ${FOCUS_RING} md-transition"
        />
      </div>
      ${
        gameId === 'LAPR'
          ? `
        <div class="flex-1 min-w-[180px]">
          <label for="optional-joker" class="block text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1.5">
            El Joker (opcional, 7 cifras)
          </label>
          <input
            id="optional-joker"
            type="text"
            inputmode="numeric"
            pattern="[0-9]*"
            maxlength="7"
            placeholder="Ej. 4829105"
            value="${escapeHtml(values.optionalCode)}"
            data-input-optional-code
            class="h-12 w-full rounded-2xl md-card-border bg-[var(--md-surface-container-lowest)] px-3.5 font-mono tabular-nums text-base font-semibold text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-variant)]/50 placeholder:text-sm placeholder:font-normal ${FOCUS_RING} md-transition"
          />
        </div>
      `
          : ''
      }
    `;
  } else if (gameId === 'EMIL') {
    extraInputsHtml = `
      <div>
        <span class="block text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1.5">
          Estrellas (1–12)
        </span>
        <div class="flex items-center gap-2">
          ${[0, 1]
            .map(
              (idx) => `
            <input
              type="text"
              inputmode="numeric"
              pattern="[0-9]*"
              maxlength="2"
              aria-label="Estrella ${idx + 1} (1 a 12)"
              placeholder="★"
              value="${escapeHtml(values.extraNumeros[idx] ?? '')}"
              data-input-star="${idx}"
              class="h-12 w-16 rounded-2xl md-card-border bg-[var(--md-surface-container-lowest)] text-center font-mono tabular-nums text-base font-bold text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-variant)]/50 ${FOCUS_RING} md-transition"
            />
          `,
            )
            .join('')}
        </div>
      </div>
      <div class="flex-1 min-w-[180px]">
        <label for="optional-millon" class="block text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1.5">
          Código El Millón (opcional)
        </label>
        <input
          id="optional-millon"
          type="text"
          maxlength="10"
          placeholder="Ej. KLM48291"
          value="${escapeHtml(values.optionalCode)}"
          data-input-optional-code
          class="h-12 w-full uppercase rounded-2xl md-card-border bg-[var(--md-surface-container-lowest)] px-3.5 font-mono tabular-nums text-base font-semibold text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-variant)]/50 placeholder:normal-case placeholder:text-sm placeholder:font-normal ${FOCUS_RING} md-transition"
        />
      </div>
    `;
  } else if (gameId === 'ELGR') {
    extraInputsHtml = `
      <div>
        <label for="extra-clave" class="block text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1.5">
          Número Clave (0–9)
        </label>
        <input
          id="extra-clave"
          type="text"
          inputmode="numeric"
          pattern="[0-9]*"
          maxlength="1"
          placeholder="0-9"
          value="${escapeHtml(values.singleExtra)}"
          data-input-single-extra
          class="h-12 w-24 rounded-2xl md-card-border bg-[var(--md-surface-container-lowest)] text-center font-mono tabular-nums text-base font-bold text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-variant)]/50 ${FOCUS_RING} md-transition"
        />
      </div>
    `;
  } else if (gameId === 'EDMS') {
    extraInputsHtml = `
      <div>
        <label for="extra-sueno" class="block text-xs font-semibold text-[var(--md-on-surface-variant)] mb-1.5">
          Número Sueño (1–5)
        </label>
        <input
          id="extra-sueno"
          type="text"
          inputmode="numeric"
          pattern="[0-9]*"
          maxlength="1"
          placeholder="1-5"
          value="${escapeHtml(values.singleExtra)}"
          data-input-single-extra
          class="h-12 w-24 rounded-2xl md-card-border bg-[var(--md-surface-container-lowest)] text-center font-mono tabular-nums text-base font-bold text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-variant)]/50 ${FOCUS_RING} md-transition"
        />
      </div>
    `;
  }

  return `
    <div class="space-y-4">
      <div>
        <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          <span class="text-xs font-semibold text-[var(--md-on-surface-variant)]">
            Tu combinación (${mainCount} números del 1 al ${maxMain})
          </span>
          <div class="flex items-center gap-1">
            <button
              type="button"
              data-btn-random
              class="min-h-[40px] px-3 py-1.5 rounded-full text-xs font-semibold text-[var(--md-secondary)] hover:bg-[var(--md-surface-container-high)] hover:text-[var(--md-on-surface)] inline-flex items-center gap-1.5 ${FOCUS_RING} md-transition whitespace-nowrap"
            >
              ${ICONS.shuffle}
              <span>Aleatorio</span>
            </button>
            <button
              type="button"
              data-btn-clear
              class="min-h-[40px] px-3 py-1.5 rounded-full text-xs font-semibold text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-high)] hover:text-[var(--md-on-surface)] ${FOCUS_RING} md-transition whitespace-nowrap"
            >
              Limpiar
            </button>
          </div>
        </div>
        <div class="grid ${mainCount === 5 ? 'grid-cols-5' : 'grid-cols-6'} gap-2">
          ${mainInputs}
        </div>
      </div>

      <div class="flex flex-wrap items-end gap-4">
        ${extraInputsHtml}
      </div>

      ${errorBanner}
    </div>
  `;
}

export function renderResultCardHtml(
  jugada: Jugada,
  sorteo: SorteoLNAC | SorteoCombinacion,
  result: PrizeResult,
): string {
  const bannerClasses = result.premiado
    ? 'bg-[var(--md-success-container)] text-[var(--md-on-success-container)] md-card-border'
    : 'bg-[var(--md-surface-container)] text-[var(--md-on-surface)] md-card-border';

  let ballsComparisonHtml = '';

  if (jugada.gameId === 'LNAC') {
    const lnac = sorteo as SorteoLNAC;
    const digits = jugada.numero.padStart(5, '0').split('');
    const p1 = lnac.primerPremio.padStart(5, '0').split('');
    const isExactMajor =
      jugada.numero === lnac.primerPremio ||
      jugada.numero === lnac.segundoPremio ||
      jugada.numero === lnac.tercerPremio;

    ballsComparisonHtml = `
      <div class="flex flex-wrap items-center gap-2">
        ${digits
          .map((d, i) => {
            const matchFirst = d === p1[i];
            const isLastMatch = i === 4 && result.aciertoReintegro;
            const highlight = isExactMajor || isLastMatch || (matchFirst && result.premiado);
            return `
              <span class="inline-flex h-11 w-10 items-center justify-center rounded-2xl font-mono tabular-nums text-lg font-bold ${
                highlight
                  ? 'bg-[var(--md-success)] text-[var(--md-on-success)]'
                  : 'md-card-border bg-[var(--md-surface-container-lowest)] text-[var(--md-on-surface)]'
              }">
                ${escapeHtml(d)}
              </span>
            `;
          })
          .join('')}
        <span class="ml-2 text-xs font-mono tabular-nums ${
          result.premiado
            ? 'text-[var(--md-on-success-container)]'
            : 'text-[var(--md-on-surface-variant)]'
        }">
          ${jugada.decimos} ${jugada.decimos === 1 ? 'décimo' : 'décimos'}
        </span>
      </div>
    `;
  } else {
    const comb = sorteo as SorteoCombinacion;
    const hitSet = new Set(result.aciertosPrincipales);
    const mainBalls = jugada.numeros
      .map((n) => {
        const isHit = hitSet.has(n);
        const isComp =
          (jugada.gameId === 'LAPR' || jugada.gameId === 'BONO') &&
          comb.complementario === n;
        const cls = isHit
          ? 'bg-[var(--md-success)] text-[var(--md-on-success)]'
          : isComp
            ? 'bg-[var(--md-warning-container)] text-[var(--md-on-warning-container)] md-card-border'
            : 'md-card-border bg-[var(--md-surface-container-lowest)] text-[var(--md-on-surface)]';
        return `
          <span class="inline-flex h-10 w-10 items-center justify-center rounded-full font-mono tabular-nums text-sm font-bold ${cls}">
            ${String(n).padStart(2, '0')}
          </span>
        `;
      })
      .join('');

    let extraBalls = '';
    if (jugada.gameId === 'LAPR' || jugada.gameId === 'BONO') {
      if (jugada.reintegro !== null) {
        const cls = result.aciertoReintegro
          ? 'bg-[var(--md-success)] text-[var(--md-on-success)]'
          : 'md-card-border bg-[var(--md-surface-container-lowest)] text-[var(--md-on-surface)]';
        extraBalls = `<span class="text-xs font-semibold opacity-80 ml-1">R</span>
          <span class="inline-flex h-10 w-10 items-center justify-center rounded-full font-mono tabular-nums text-sm font-bold ${cls}">${jugada.reintegro}</span>`;
      }
    } else if (jugada.gameId === 'EMIL') {
      const starHitSet = new Set(result.aciertosExtra);
      extraBalls = jugada.estrellas
        .map((s) => {
          const isHit = starHitSet.has(s);
          const cls = isHit
            ? 'bg-[var(--md-success)] text-[var(--md-on-success)]'
            : 'md-card-border bg-[var(--md-surface-container-lowest)] text-[var(--md-on-surface)]';
          return `<span class="inline-flex h-10 w-10 items-center justify-center gap-0.5 rounded-full font-mono tabular-nums text-sm font-bold ${cls}">${ICONS.star}<span>${String(s).padStart(2, '0')}</span></span>`;
        })
        .join('');
    } else if (jugada.gameId === 'ELGR' && jugada.clave !== null) {
      const cls = result.aciertoReintegro
        ? 'bg-[var(--md-success)] text-[var(--md-on-success)]'
        : 'md-card-border bg-[var(--md-surface-container-lowest)] text-[var(--md-on-surface)]';
      extraBalls = `<span class="text-xs font-semibold opacity-80 ml-1">Clave</span>
        <span class="inline-flex h-10 w-10 items-center justify-center rounded-full font-mono tabular-nums text-sm font-bold ${cls}">${jugada.clave}</span>`;
    } else if (jugada.gameId === 'EDMS' && jugada.sueno !== null) {
      const cls =
        result.aciertosExtra.length > 0
          ? 'bg-[var(--md-success)] text-[var(--md-on-success)]'
          : 'md-card-border bg-[var(--md-surface-container-lowest)] text-[var(--md-on-surface)]';
      extraBalls = `<span class="text-xs font-semibold opacity-80 ml-1">Sueño</span>
        <span class="inline-flex h-10 w-10 items-center justify-center rounded-full font-mono tabular-nums text-sm font-bold ${cls}">${jugada.sueno}</span>`;
    }

    ballsComparisonHtml = `
      <div class="flex flex-wrap items-center gap-2">
        ${mainBalls}
        ${extraBalls ? `<span class="mx-1 h-6 w-px bg-[var(--md-outline-variant)]/60" aria-hidden="true"></span>${extraBalls}` : ''}
      </div>
    `;
  }

  return `
    <section class="rounded-[24px] ${bannerClasses} p-5 sm:p-6 md-transition">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="flex items-start gap-3">
          <div class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl ${
            result.premiado
              ? 'bg-[var(--md-success)] text-[var(--md-on-success)]'
              : 'bg-[var(--md-surface-container-highest)] text-[var(--md-on-surface-variant)]'
          }">
            ${result.premiado ? ICONS.checkCircle : ICONS.info}
          </div>
          <div>
            <h3 class="text-base font-bold">
              ${result.premiado ? '¡Premiado!' : 'Sin premio en este sorteo'}
            </h3>
            <p class="mt-0.5 text-sm ${
              result.premiado
                ? 'text-[var(--md-on-success-container)]'
                : 'text-[var(--md-on-surface-variant)]'
            }">
              ${escapeHtml(result.resumen)}
            </p>
            ${
              result.aciertoEspecialTexto
                ? `<p class="mt-1 text-xs font-semibold text-[var(--md-on-success-container)]">${escapeHtml(result.aciertoEspecialTexto)}</p>`
                : ''
            }
          </div>
        </div>

        ${
          result.premiado
            ? `<div class="text-left sm:text-right">
                <span class="text-xs font-semibold text-[var(--md-on-success-container)]">Premio total</span>
                <div class="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[var(--md-on-success-container)]">
                  ${result.esPremioEspecialMensual ? `${formatEuros(result.importeTotal)} / mes` : formatEuros(result.importeTotal)}
                </div>
                ${
                  result.unidades > 1
                    ? `<span class="text-xs font-mono tabular-nums text-[var(--md-on-success-container)]/85">(${formatEuros(result.importePorUnidad)} × ${result.unidades} décimos)</span>`
                    : ''
                }
              </div>`
            : ''
        }
      </div>

      <div class="mt-4 pt-4 border-t ${
        result.premiado
          ? 'border-[var(--md-on-success-container)]/15'
          : 'border-[var(--md-outline-variant)]/40'
      }">
        ${ballsComparisonHtml}
      </div>

      ${
        result.desglose.length > 0
          ? `<ul class="mt-4 space-y-1.5 text-xs">
              ${result.desglose
                .map(
                  (d) => `
                <li class="flex items-center justify-between gap-2 text-[var(--md-on-success-container)]">
                  <span>${escapeHtml(d.concepto)}</span>
                  <span class="font-mono tabular-nums font-semibold">${formatEuros(d.importe)}</span>
                </li>
              `,
                )
                .join('')}
            </ul>`
          : ''
      }
    </section>
  `;
}

export function renderSavedTicketsPanelHtml(
  tickets: SavedTicket[],
  activeGameId: GameId,
  editingId: string | null,
  confirmDeleteId: string | null,
  batchResults: BatchCheckEntry[] | null,
  statusMsg: {type: 'ok' | 'err'; text: string} | null,
): string {
  const totalWon = batchResults
    ? batchResults.reduce((acc, item) => acc + (item.result?.importeTotal ?? 0), 0)
    : 0;
  const winningCount = batchResults
    ? batchResults.filter((item) => item.result?.premiado).length
    : 0;

  return `
    <div class="rounded-[24px] md-card-border bg-[var(--md-surface-container-low)] p-5 sm:p-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-base font-bold text-[var(--md-on-surface)]">
            Mis Boletos
          </h2>
          <p class="text-xs text-[var(--md-on-surface-variant)] tabular-nums">
            ${tickets.length} ${tickets.length === 1 ? 'jugada guardada' : 'jugadas guardadas'} en este dispositivo
          </p>
        </div>
        ${
          tickets.length > 0
            ? `<button
                type="button"
                data-btn-check-all
                class="min-h-[44px] px-4 py-2 rounded-full text-xs font-semibold bg-[var(--md-secondary)] text-[var(--md-on-secondary)] hover:opacity-90 ${FOCUS_RING} md-transition whitespace-nowrap shrink-0"
              >
                Comprobar todos
              </button>`
            : ''
        }
      </div>

      ${
        batchResults
          ? `<div class="mt-4 rounded-2xl ${
              totalWon > 0
                ? 'bg-[var(--md-success-container)] text-[var(--md-on-success-container)]'
                : 'bg-[var(--md-surface-container)] text-[var(--md-on-surface)] md-card-border'
            } px-4 py-3 flex items-center justify-between gap-3">
              <div class="flex items-center gap-2.5 text-xs min-w-0">
                ${totalWon > 0 ? ICONS.checkCircle : ICONS.info}
                <div>
                  <span class="font-bold block">${
                    winningCount > 0
                      ? `${winningCount} ${winningCount === 1 ? 'boleto premiado' : 'boletos premiados'}`
                      : 'Ningún boleto premiado'
                  }</span>
                  <span class="${
                    totalWon > 0
                      ? 'text-[var(--md-on-success-container)]/85'
                      : 'text-[var(--md-on-surface-variant)]'
                  }">Comprobados ${batchResults.length} boletos</span>
                </div>
              </div>
              <div class="font-mono tabular-nums text-base font-bold shrink-0">
                ${formatEuros(totalWon)}
              </div>
            </div>`
          : ''
      }

      ${
        statusMsg
          ? `<div role="status" class="mt-3 rounded-2xl px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold ${
              statusMsg.type === 'ok'
                ? 'bg-[var(--md-success-container)] text-[var(--md-on-success-container)]'
                : 'bg-[var(--md-error-container)] text-[var(--md-on-error-container)]'
            }">
              ${statusMsg.type === 'ok' ? ICONS.checkCircle : ICONS.info}
              <span>${escapeHtml(statusMsg.text)}</span>
            </div>`
          : ''
      }

      <div class="mt-4 space-y-2.5 lg:max-h-[540px] lg:overflow-y-auto md-scrollbar lg:pr-1">
        ${
          tickets.length === 0
            ? `<div class="rounded-2xl border border-dashed border-[var(--md-outline-variant)] bg-[var(--md-surface-container-lowest)]/50 p-6 text-center text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                Introduce un número o combinación y pulsa <strong class="text-[var(--md-on-surface)]">Guardar boleto</strong> para tenerlo siempre a mano incluso sin conexión.
              </div>`
            : tickets
                .map((ticket) => {
                  const cfg = getGameConfig(ticket.gameId);
                  const batchEntry = batchResults?.find((b) => b.ticket.id === ticket.id);
                  const isEditing = editingId === ticket.id;
                  const isConfirmingDelete = confirmDeleteId === ticket.id;
                  const isSameGame = ticket.gameId === activeGameId;

                  return `
                    <article class="rounded-2xl md-card-border ${
                      batchEntry?.result?.premiado
                        ? 'bg-[var(--md-success-container)]/55'
                        : 'bg-[var(--md-surface-container-lowest)]'
                    } p-3.5 md-transition">
                      <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0 flex-1">
                          ${
                            isEditing
                              ? `<form data-edit-alias-form="${escapeHtml(ticket.id)}" class="flex flex-wrap items-center gap-2">
                                  <input
                                    type="text"
                                    name="alias"
                                    value="${escapeHtml(ticket.alias)}"
                                    maxlength="40"
                                    class="min-h-[40px] flex-1 min-w-[140px] rounded-xl md-card-border bg-[var(--md-surface-container-low)] px-3 text-xs font-medium text-[var(--md-on-surface)] ${FOCUS_RING}"
                                  />
                                  <button type="submit" class="min-h-[40px] px-3.5 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold ${FOCUS_RING} whitespace-nowrap">
                                    Guardar
                                  </button>
                                  <button type="button" data-cancel-edit class="min-h-[40px] px-3 rounded-full text-xs font-semibold text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-high)] ${FOCUS_RING}">
                                    Cancelar
                                  </button>
                                </form>`
                              : `<div class="flex items-center gap-1.5 text-xs text-[var(--md-on-surface-variant)]">
                                  <span class="font-bold text-[var(--md-on-surface)] truncate">${escapeHtml(ticket.alias)}</span>
                                  <span aria-hidden="true">·</span>
                                  <span class="whitespace-nowrap ${isSameGame ? 'text-[var(--md-secondary)] font-semibold' : ''}">${escapeHtml(cfg.shortName)}</span>
                                </div>`
                          }
                          <p class="mt-1 font-mono tabular-nums text-xs font-semibold text-[var(--md-on-surface-variant)] break-words">
                            ${escapeHtml(formatTicketSummary(ticket.jugada))}
                          </p>
                          ${
                            batchEntry
                              ? batchEntry.result
                                ? `<p class="mt-1.5 text-xs font-semibold ${
                                    batchEntry.result.premiado
                                      ? 'text-[var(--md-on-success-container)]'
                                      : 'text-[var(--md-on-surface-variant)]'
                                  }">
                                    ${
                                      batchEntry.result.premiado
                                        ? `${formatEuros(batchEntry.result.importeTotal)} · ${escapeHtml(batchEntry.result.resumen)}`
                                        : `Sin premio (${escapeHtml(batchEntry.drawLabel)})`
                                    }
                                  </p>`
                                : `<p class="mt-1.5 text-xs text-[var(--md-on-surface-variant)]">Sin sorteo cargado para ${escapeHtml(cfg.shortName)}</p>`
                              : ''
                          }
                        </div>

                        ${
                          !isEditing && !isConfirmingDelete
                            ? `<div class="flex items-center shrink-0">
                                <button
                                  type="button"
                                  data-load-ticket="${escapeHtml(ticket.id)}"
                                  class="min-h-[44px] px-3 rounded-full text-xs font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary-container)] hover:text-[var(--md-on-primary-container)] ${FOCUS_RING} md-transition whitespace-nowrap"
                                >
                                  Cargar
                                </button>
                                <button
                                  type="button"
                                  data-edit-ticket="${escapeHtml(ticket.id)}"
                                  aria-label="Editar alias de ${escapeHtml(ticket.alias)}"
                                  class="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-high)] hover:text-[var(--md-on-surface)] ${FOCUS_RING} md-transition"
                                >
                                  ${ICONS.edit}
                                </button>
                                <button
                                  type="button"
                                  data-ask-delete="${escapeHtml(ticket.id)}"
                                  aria-label="Eliminar ${escapeHtml(ticket.alias)}"
                                  class="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[var(--md-on-surface-variant)] hover:bg-[var(--md-error-container)] hover:text-[var(--md-on-error-container)] ${FOCUS_RING} md-transition"
                                >
                                  ${ICONS.trash}
                                </button>
                              </div>`
                            : ''
                        }
                      </div>

                      ${
                        isConfirmingDelete
                          ? `<div class="mt-3 rounded-xl bg-[var(--md-error-container)]/75 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span class="text-[var(--md-on-error-container)] font-semibold">¿Eliminar este boleto?</span>
                              <div class="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  data-cancel-delete
                                  class="min-h-[38px] px-3 rounded-full text-[var(--md-on-error-container)] hover:bg-[var(--md-surface-container-lowest)]/60 font-semibold ${FOCUS_RING}"
                                >
                                  No
                                </button>
                                <button
                                  type="button"
                                  data-confirm-delete="${escapeHtml(ticket.id)}"
                                  class="min-h-[38px] px-3.5 rounded-full bg-[var(--md-error)] text-[var(--md-on-error)] hover:opacity-90 font-semibold ${FOCUS_RING}"
                                >
                                  Sí, eliminar
                                </button>
                              </div>
                            </div>`
                          : ''
                      }
                    </article>
                  `;
                })
                .join('')
        }
      </div>

      <div class="mt-4 pt-4 border-t border-[var(--md-outline-variant)]/40 flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-btn-export-tickets
          ${tickets.length === 0 ? 'disabled' : ''}
          class="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full md-card-border bg-[var(--md-surface-container)] text-xs font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] disabled:opacity-40 disabled:pointer-events-none ${FOCUS_RING} md-transition whitespace-nowrap"
        >
          ${ICONS.download}
          <span>Exportar JSON</span>
        </button>
        <label class="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full md-card-border bg-[var(--md-surface-container)] text-xs font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] focus-within:ring-2 focus-within:ring-[var(--md-primary)] cursor-pointer md-transition whitespace-nowrap">
          ${ICONS.upload}
          <span>Importar JSON</span>
          <input type="file" accept="application/json,.json" data-input-import-tickets class="sr-only" />
        </label>
      </div>
    </div>
  `;
}
