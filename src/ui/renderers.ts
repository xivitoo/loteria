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

export function renderDrawSummaryHtml(
  gameId: GameId,
  sorteo: SorteoLNAC | SorteoCombinacion | null,
): string {
  if (!sorteo) {
    return `
      <div class="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 text-sm text-neutral-600 dark:text-neutral-400">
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
      mayorPrizes.length >= 3 ? 'sm:grid-cols-3' : mayorPrizes.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-1';

    return `
      <section class="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 sm:p-6">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 class="text-base font-semibold text-neutral-950 dark:text-neutral-100">
              ${escapeHtml(lnac.titulo || config.name)}
            </h2>
            <p class="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400 font-mono tabular-nums">
              ${escapeHtml(dateLabel)}${lnac.precioDecimo ? ` · Décimo ${formatEuros(lnac.precioDecimo)}` : ''}
            </p>
          </div>
          <span class="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
            Reintegros: ${lnac.reintegros.map((r) => escapeHtml(r)).join(', ') || '—'}
          </span>
        </div>

        <div class="mt-4 grid grid-cols-1 ${mayorColsClass} gap-3">
          ${mayorPrizes
            .map(
              (item) => `
            <div class="rounded-lg border ${
              item.primary
                ? 'border-neutral-900 dark:border-neutral-200 bg-neutral-950 text-white dark:bg-neutral-100 dark:text-neutral-950'
                : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/60 text-neutral-950 dark:text-neutral-100'
            } px-4 py-3 flex items-center justify-between sm:block">
              <span class="text-xs font-medium ${
                item.primary ? 'text-neutral-300 dark:text-neutral-600' : 'text-neutral-600 dark:text-neutral-400'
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
                ? `<div class="text-neutral-600 dark:text-neutral-400">
                    <span class="font-medium text-neutral-900 dark:text-neutral-200">Cuartos premios:</span>
                    <span class="font-mono tabular-nums ml-1">${lnac.cuartosPremios.map(escapeHtml).join(' · ')}</span>
                  </div>`
                : ''
            }
            ${
              lnac.quintosPremios.length > 0
                ? `<div class="text-neutral-600 dark:text-neutral-400">
                    <span class="font-medium text-neutral-900 dark:text-neutral-200">Quintos premios:</span>
                    <span class="font-mono tabular-nums ml-1">${lnac.quintosPremios.map(escapeHtml).join(' · ')}</span>
                  </div>`
                : ''
            }
          </div>
        `
            : ''
        }

        <div class="mt-4 pt-3 border-t border-neutral-200 dark:border-neutral-800 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-neutral-600 dark:text-neutral-400">
          <div>
            <span class="font-medium text-neutral-900 dark:text-neutral-200">4 cifras:</span>
            <span class="font-mono tabular-nums">${lnac.extraccionesDeCuatroCifras.map(escapeHtml).join(', ') || '—'}</span>
          </div>
          <div>
            <span class="font-medium text-neutral-900 dark:text-neutral-200">3 cifras:</span>
            <span class="font-mono tabular-nums">${lnac.extraccionesDeTresCifras.map(escapeHtml).join(', ') || '—'}</span>
          </div>
          <div>
            <span class="font-medium text-neutral-900 dark:text-neutral-200">2 cifras:</span>
            <span class="font-mono tabular-nums">${lnac.extraccionesDeDosCifras.map(escapeHtml).join(', ') || '—'}</span>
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
      <span class="inline-flex h-10 w-10 items-center justify-center rounded-full border border-neutral-900 dark:border-neutral-200 bg-neutral-950 text-white dark:bg-neutral-100 dark:text-neutral-950 font-mono tabular-nums text-sm font-bold">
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
              <span class="text-xs text-neutral-500 dark:text-neutral-400">C</span>
              <span class="inline-flex h-10 w-10 items-center justify-center rounded-full border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 text-neutral-950 dark:text-neutral-100 font-mono tabular-nums text-sm font-bold">
                ${String(comb.complementario).padStart(2, '0')}
              </span>
            </div>`
          : ''
      }
      ${
        comb.reintegro !== null && comb.reintegro !== undefined
          ? `<div class="flex items-center gap-1.5">
              <span class="text-xs text-neutral-500 dark:text-neutral-400">R</span>
              <span class="inline-flex h-10 w-10 items-center justify-center rounded-full border border-amber-400/70 dark:border-amber-600/70 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 font-mono tabular-nums text-sm font-bold">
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
        <span class="inline-flex h-10 w-10 items-center justify-center gap-0.5 rounded-full border border-amber-400/70 dark:border-amber-600/70 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 font-mono tabular-nums text-sm font-bold" title="Estrella">
          ${ICONS.star}<span>${String(s).padStart(2, '0')}</span>
        </span>
      `,
      )
      .join('');
  } else if (gameId === 'ELGR' && comb.clave !== null && comb.clave !== undefined) {
    extrasHtml = `
      <div class="flex items-center gap-1.5">
        <span class="text-xs text-neutral-500 dark:text-neutral-400">Clave</span>
        <span class="inline-flex h-10 w-10 items-center justify-center rounded-full border border-amber-400/70 dark:border-amber-600/70 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 font-mono tabular-nums text-sm font-bold">
          ${comb.clave}
        </span>
      </div>
    `;
  } else if (gameId === 'EDMS' && comb.sueno !== null && comb.sueno !== undefined) {
    extrasHtml = `
      <div class="flex items-center gap-1.5">
        <span class="text-xs text-neutral-500 dark:text-neutral-400">Sueño</span>
        <span class="inline-flex h-10 w-10 items-center justify-center rounded-full border border-amber-400/70 dark:border-amber-600/70 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 font-mono tabular-nums text-sm font-bold">
          ${comb.sueno}
        </span>
      </div>
    `;
  }

  const secondarySpecial =
    gameId === 'LAPR' && comb.joker
      ? `<p class="mt-3 text-xs text-neutral-600 dark:text-neutral-400">El Joker: <span class="font-mono tabular-nums font-semibold text-neutral-950 dark:text-neutral-100">${escapeHtml(comb.joker)}</span></p>`
      : gameId === 'EMIL' && comb.elMillon
        ? `<p class="mt-3 text-xs text-neutral-600 dark:text-neutral-400">El Millón: <span class="font-mono tabular-nums font-semibold text-neutral-950 dark:text-neutral-100">${escapeHtml(comb.elMillon)}</span></p>`
        : '';

  return `
    <section class="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 sm:p-6">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 class="text-base font-semibold text-neutral-950 dark:text-neutral-100">
            Combinación ganadora · ${escapeHtml(config.name)}
          </h2>
          <p class="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400 font-mono tabular-nums">
            ${escapeHtml(dateLabel)}${comb.bote ? ` · Bote ${formatEuros(comb.bote)}` : ''}
          </p>
        </div>
      </div>

      <div class="mt-4 flex flex-wrap items-center gap-2.5">
        ${mainBalls}
        ${extrasHtml ? `<span class="mx-1 h-6 w-px bg-neutral-200 dark:bg-neutral-800" aria-hidden="true"></span>${extrasHtml}` : ''}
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
    <details class="mt-4 pt-3 border-t border-neutral-200 dark:border-neutral-800 group">
      <summary class="min-h-[44px] flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-neutral-100 select-none">
        <span>Tabla de escrutinio y premios (${escrutinio.length} categorías)</span>
        <span class="transition-transform duration-150 group-open:rotate-180">${ICONS.chevronDown}</span>
      </summary>
      <div class="mt-2 overflow-x-auto">
        <table class="w-full text-left text-xs border-collapse">
          <thead>
            <tr class="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400">
              <th class="py-2 pr-3 font-medium">Categoría</th>
              ${!isLNAC ? '<th class="py-2 px-3 text-right font-medium">Acertantes</th>' : ''}
              <th class="py-2 pl-3 text-right font-medium">${isLNAC ? 'Por décimo' : 'Premio'}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-neutral-100 dark:divide-neutral-800/80">
            ${escrutinio
              .map(
                (row) => `
              <tr>
                <td class="py-2 pr-3 text-neutral-900 dark:text-neutral-200">${escapeHtml(row.tipo)}</td>
                ${
                  !isLNAC
                    ? `<td class="py-2 px-3 text-right font-mono tabular-nums text-neutral-600 dark:text-neutral-400">${new Intl.NumberFormat('es-ES').format(row.ganadores)}</td>`
                    : ''
                }
                <td class="py-2 pl-3 text-right font-mono tabular-nums font-medium text-neutral-950 dark:text-neutral-100">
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
  if (gameId === 'LNAC') {
    return `
      <div class="space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] gap-4 items-end">
          <div>
            <label for="lnac-numero-input" class="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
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
              class="w-full min-h-[48px] rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 px-4 py-2 font-mono tabular-nums text-2xl font-bold tracking-[0.22em] text-neutral-950 dark:text-neutral-100 placeholder:text-neutral-400 placeholder:tracking-normal placeholder:text-base placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-neutral-950 dark:focus:ring-neutral-200"
            />
          </div>

          <div>
            <span class="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
              Décimos jugados
            </span>
            <div class="inline-flex items-center rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
              <button
                type="button"
                data-decimos-minus
                aria-label="Restar un décimo"
                class="min-h-[48px] min-w-[48px] flex items-center justify-center text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-neutral-700 rounded-l-lg transition-colors"
              >
                ${ICONS.minus}
              </button>
              <span
                data-decimos-value
                class="min-w-[3.25rem] text-center font-mono tabular-nums text-base font-bold text-neutral-950 dark:text-neutral-100"
              >
                ${values.lnacDecimos}
              </span>
              <button
                type="button"
                data-decimos-plus
                aria-label="Sumar un décimo"
                class="min-h-[48px] min-w-[48px] flex items-center justify-center text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-neutral-700 rounded-r-lg transition-colors"
              >
                ${ICONS.plus}
              </button>
            </div>
          </div>
        </div>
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
        class="h-12 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-center font-mono tabular-nums text-base font-bold text-neutral-950 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-950 dark:focus:ring-neutral-200"
      />
    `;
  }).join('');

  let extraInputsHtml = '';
  if (gameId === 'LAPR' || gameId === 'BONO') {
    extraInputsHtml = `
      <div>
        <label for="extra-reintegro" class="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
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
          class="h-12 w-24 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-center font-mono tabular-nums text-base font-bold text-neutral-950 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-950 dark:focus:ring-neutral-200"
        />
      </div>
      ${
        gameId === 'LAPR'
          ? `
        <div class="flex-1 min-w-[180px]">
          <label for="optional-joker" class="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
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
            class="h-12 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 px-3 font-mono tabular-nums text-base font-semibold text-neutral-950 dark:text-neutral-100 placeholder:text-neutral-400 placeholder:text-sm placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-neutral-950 dark:focus:ring-neutral-200"
          />
        </div>
      `
          : ''
      }
    `;
  } else if (gameId === 'EMIL') {
    extraInputsHtml = `
      <div>
        <span class="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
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
              class="h-12 w-16 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-center font-mono tabular-nums text-base font-bold text-neutral-950 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-950 dark:focus:ring-neutral-200"
            />
          `,
            )
            .join('')}
        </div>
      </div>
      <div class="flex-1 min-w-[180px]">
        <label for="optional-millon" class="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
          Código El Millón (opcional)
        </label>
        <input
          id="optional-millon"
          type="text"
          maxlength="10"
          placeholder="Ej. KLM48291"
          value="${escapeHtml(values.optionalCode)}"
          data-input-optional-code
          class="h-12 w-full uppercase rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 px-3 font-mono tabular-nums text-base font-semibold text-neutral-950 dark:text-neutral-100 placeholder:text-neutral-400 placeholder:normal-case placeholder:text-sm placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-neutral-950 dark:focus:ring-neutral-200"
        />
      </div>
    `;
  } else if (gameId === 'ELGR') {
    extraInputsHtml = `
      <div>
        <label for="extra-clave" class="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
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
          class="h-12 w-24 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-center font-mono tabular-nums text-base font-bold text-neutral-950 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-950 dark:focus:ring-neutral-200"
        />
      </div>
    `;
  } else if (gameId === 'EDMS') {
    extraInputsHtml = `
      <div>
        <label for="extra-sueno" class="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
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
          class="h-12 w-24 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-center font-mono tabular-nums text-base font-bold text-neutral-950 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-950 dark:focus:ring-neutral-200"
        />
      </div>
    `;
  }

  return `
    <div class="space-y-4">
      <div>
        <div class="flex items-center justify-between gap-2 mb-1.5">
          <span class="text-xs font-medium text-neutral-700 dark:text-neutral-300">
            Tu combinación (${mainCount} números del 1 al ${maxMain})
          </span>
          <div class="flex items-center gap-1">
            <button
              type="button"
              data-btn-random
              class="min-h-[36px] px-2.5 py-1 rounded-md text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              ${ICONS.shuffle}
              <span>Aleatorio</span>
            </button>
            <button
              type="button"
              data-btn-clear
              class="min-h-[36px] px-2.5 py-1 rounded-md text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap"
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

      ${
        validationError
          ? `<p role="alert" class="text-xs font-medium text-red-600 dark:text-red-400">${escapeHtml(validationError)}</p>`
          : ''
      }
    </div>
  `;
}

export function renderResultCardHtml(
  jugada: Jugada,
  sorteo: SorteoLNAC | SorteoCombinacion,
  result: PrizeResult,
): string {
  const bannerClasses = result.premiado
    ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100'
    : 'border-neutral-200 dark:border-neutral-800 bg-neutral-100/70 dark:bg-neutral-800/50 text-neutral-900 dark:text-neutral-200';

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
              <span class="inline-flex h-11 w-10 items-center justify-center rounded-lg border font-mono tabular-nums text-lg font-bold ${
                highlight
                  ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-neutral-950'
                  : 'border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-950 dark:text-neutral-100'
              }">
                ${escapeHtml(d)}
              </span>
            `;
          })
          .join('')}
        <span class="ml-2 text-xs text-neutral-600 dark:text-neutral-400 font-mono tabular-nums">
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
          ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-neutral-950'
          : isComp
            ? 'border-amber-500 bg-amber-100 text-amber-950 dark:border-amber-500 dark:bg-amber-900/60 dark:text-amber-100'
            : 'border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-950 dark:text-neutral-100';
        return `
          <span class="inline-flex h-10 w-10 items-center justify-center rounded-full border font-mono tabular-nums text-sm font-bold ${cls}">
            ${String(n).padStart(2, '0')}
          </span>
        `;
      })
      .join('');

    let extraBalls = '';
    if (jugada.gameId === 'LAPR' || jugada.gameId === 'BONO') {
      if (jugada.reintegro !== null) {
        const cls = result.aciertoReintegro
          ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-neutral-950'
          : 'border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-950 dark:text-neutral-100';
        extraBalls = `<span class="text-xs text-neutral-500 dark:text-neutral-400 ml-1">R</span>
          <span class="inline-flex h-10 w-10 items-center justify-center rounded-full border font-mono tabular-nums text-sm font-bold ${cls}">${jugada.reintegro}</span>`;
      }
    } else if (jugada.gameId === 'EMIL') {
      const starHitSet = new Set(result.aciertosExtra);
      extraBalls = jugada.estrellas
        .map((s) => {
          const isHit = starHitSet.has(s);
          const cls = isHit
            ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-neutral-950'
            : 'border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-950 dark:text-neutral-100';
          return `<span class="inline-flex h-10 w-10 items-center justify-center gap-0.5 rounded-full border font-mono tabular-nums text-sm font-bold ${cls}">${ICONS.star}<span>${String(s).padStart(2, '0')}</span></span>`;
        })
        .join('');
    } else if (jugada.gameId === 'ELGR' && jugada.clave !== null) {
      const cls = result.aciertoReintegro
        ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-neutral-950'
        : 'border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-950 dark:text-neutral-100';
      extraBalls = `<span class="text-xs text-neutral-500 dark:text-neutral-400 ml-1">Clave</span>
        <span class="inline-flex h-10 w-10 items-center justify-center rounded-full border font-mono tabular-nums text-sm font-bold ${cls}">${jugada.clave}</span>`;
    } else if (jugada.gameId === 'EDMS' && jugada.sueno !== null) {
      const cls = result.aciertosExtra.length > 0
        ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-neutral-950'
        : 'border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-950 dark:text-neutral-100';
      extraBalls = `<span class="text-xs text-neutral-500 dark:text-neutral-400 ml-1">Sueño</span>
        <span class="inline-flex h-10 w-10 items-center justify-center rounded-full border font-mono tabular-nums text-sm font-bold ${cls}">${jugada.sueno}</span>`;
    }

    ballsComparisonHtml = `
      <div class="flex flex-wrap items-center gap-2">
        ${mainBalls}
        ${extraBalls ? `<span class="mx-1 h-6 w-px bg-neutral-200 dark:bg-neutral-800" aria-hidden="true"></span>${extraBalls}` : ''}
      </div>
    `;
  }

  return `
    <section class="rounded-xl border ${bannerClasses} p-5 sm:p-6 transition-colors">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="flex items-start gap-3">
          <div class="mt-0.5 ${result.premiado ? 'text-emerald-700 dark:text-emerald-400' : 'text-neutral-500 dark:text-neutral-400'}">
            ${result.premiado ? ICONS.checkCircle : ICONS.info}
          </div>
          <div>
            <h3 class="text-base font-bold">
              ${result.premiado ? '¡Premiado!' : 'Sin premio en este sorteo'}
            </h3>
            <p class="mt-0.5 text-sm ${result.premiado ? 'text-emerald-900 dark:text-emerald-200' : 'text-neutral-600 dark:text-neutral-400'}">
              ${escapeHtml(result.resumen)}
            </p>
            ${
              result.aciertoEspecialTexto
                ? `<p class="mt-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300">${escapeHtml(result.aciertoEspecialTexto)}</p>`
                : ''
            }
          </div>
        </div>

        ${
          result.premiado
            ? `<div class="text-left sm:text-right">
                <span class="text-xs font-medium text-emerald-800 dark:text-emerald-300">Premio total</span>
                <div class="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-emerald-800 dark:text-emerald-200">
                  ${result.esPremioEspecialMensual ? `${formatEuros(result.importeTotal)} / mes` : formatEuros(result.importeTotal)}
                </div>
                ${
                  result.unidades > 1
                    ? `<span class="text-xs font-mono tabular-nums text-emerald-800/80 dark:text-emerald-300/80">(${formatEuros(result.importePorUnidad)} × ${result.unidades} décimos)</span>`
                    : ''
                }
              </div>`
            : ''
        }
      </div>

      <div class="mt-4 pt-4 border-t ${result.premiado ? 'border-emerald-200 dark:border-emerald-800/70' : 'border-neutral-200 dark:border-neutral-800'}">
        ${ballsComparisonHtml}
      </div>

      ${
        result.desglose.length > 0
          ? `<ul class="mt-4 space-y-1.5 text-xs">
              ${result.desglose
                .map(
                  (d) => `
                <li class="flex items-center justify-between gap-2 text-emerald-950 dark:text-emerald-100">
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
    <div class="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 sm:p-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-base font-semibold text-neutral-950 dark:text-neutral-100">
            Mis Boletos
          </h2>
          <p class="text-xs text-neutral-600 dark:text-neutral-400">
            ${tickets.length} ${tickets.length === 1 ? 'jugada guardada' : 'jugadas guardadas'} en este dispositivo
          </p>
        </div>
        ${
          tickets.length > 0
            ? `<button
                type="button"
                data-btn-check-all
                class="min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-950 dark:hover:bg-neutral-200 transition-colors whitespace-nowrap shrink-0"
              >
                Comprobar todos
              </button>`
            : ''
        }
      </div>

      ${
        batchResults
          ? `<div class="mt-4 rounded-lg border ${
              totalWon > 0
                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100'
                : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/60 text-neutral-900 dark:text-neutral-200'
            } px-4 py-3 flex items-center justify-between gap-3">
              <div class="text-xs">
                <span class="font-semibold">${
                  winningCount > 0
                    ? `${winningCount} ${winningCount === 1 ? 'boleto premiado' : 'boletos premiados'}`
                    : 'Ningún boleto premiado'
                }</span>
                <span class="block text-neutral-600 dark:text-neutral-400">Comprobados ${batchResults.length} boletos</span>
              </div>
              <div class="font-mono tabular-nums text-base font-bold">
                ${formatEuros(totalWon)}
              </div>
            </div>`
          : ''
      }

      ${
        statusMsg
          ? `<p role="status" class="mt-3 text-xs font-medium ${
              statusMsg.type === 'ok'
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }">${escapeHtml(statusMsg.text)}</p>`
          : ''
      }

      <div class="mt-4 space-y-2.5">
        ${
          tickets.length === 0
            ? `<div class="rounded-lg border border-dashed border-neutral-300 dark:border-neutral-700 p-5 text-center text-xs text-neutral-600 dark:text-neutral-400">
                Introduce un número o combinación y pulsa <strong>Guardar boleto</strong> para tenerlo siempre a mano incluso sin conexión.
              </div>`
            : tickets
                .map((ticket) => {
                  const cfg = getGameConfig(ticket.gameId);
                  const batchEntry = batchResults?.find((b) => b.ticket.id === ticket.id);
                  const isEditing = editingId === ticket.id;
                  const isConfirmingDelete = confirmDeleteId === ticket.id;
                  const isSameGame = ticket.gameId === activeGameId;

                  return `
                    <article class="rounded-lg border ${
                      batchEntry?.result?.premiado
                        ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/20'
                        : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-800/40'
                    } p-3.5">
                      <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0 flex-1">
                          ${
                            isEditing
                              ? `<form data-edit-alias-form="${escapeHtml(ticket.id)}" class="flex items-center gap-2">
                                  <input
                                    type="text"
                                    name="alias"
                                    value="${escapeHtml(ticket.alias)}"
                                    maxlength="40"
                                    class="min-h-[38px] w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2.5 text-xs font-medium text-neutral-950 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-950 dark:focus:ring-neutral-200"
                                  />
                                  <button type="submit" class="min-h-[38px] px-3 rounded-md bg-neutral-950 text-white dark:bg-neutral-100 dark:text-neutral-950 text-xs font-medium whitespace-nowrap">
                                    Guardar
                                  </button>
                                  <button type="button" data-cancel-edit class="min-h-[38px] px-2.5 rounded-md text-xs text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700">
                                    Cancelar
                                  </button>
                                </form>`
                              : `<div class="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                                  <span class="font-semibold text-neutral-950 dark:text-neutral-100 truncate">${escapeHtml(ticket.alias)}</span>
                                  <span aria-hidden="true">·</span>
                                  <span class="whitespace-nowrap">${escapeHtml(cfg.shortName)}${isSameGame ? '' : ''}</span>
                                </div>`
                          }
                          <p class="mt-1 font-mono tabular-nums text-xs font-medium text-neutral-700 dark:text-neutral-300 break-words">
                            ${escapeHtml(formatTicketSummary(ticket.jugada))}
                          </p>
                          ${
                            batchEntry
                              ? batchEntry.result
                                ? `<p class="mt-1.5 text-xs font-medium ${
                                    batchEntry.result.premiado
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-neutral-500 dark:text-neutral-400'
                                  }">
                                    ${
                                      batchEntry.result.premiado
                                        ? `${formatEuros(batchEntry.result.importeTotal)} · ${escapeHtml(batchEntry.result.resumen)}`
                                        : `Sin premio (${escapeHtml(batchEntry.drawLabel)})`
                                    }
                                  </p>`
                                : `<p class="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400">Sin sorteo cargado para ${escapeHtml(cfg.shortName)}</p>`
                              : ''
                          }
                        </div>

                        ${
                          !isEditing && !isConfirmingDelete
                            ? `<div class="flex items-center shrink-0">
                                <button
                                  type="button"
                                  data-load-ticket="${escapeHtml(ticket.id)}"
                                  class="min-h-[44px] px-2.5 rounded-lg text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-neutral-700 transition-colors whitespace-nowrap"
                                >
                                  Cargar
                                </button>
                                <button
                                  type="button"
                                  data-edit-ticket="${escapeHtml(ticket.id)}"
                                  aria-label="Editar alias de ${escapeHtml(ticket.alias)}"
                                  class="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-neutral-500 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-neutral-200/70 dark:hover:bg-neutral-700 transition-colors"
                                >
                                  ${ICONS.edit}
                                </button>
                                <button
                                  type="button"
                                  data-ask-delete="${escapeHtml(ticket.id)}"
                                  aria-label="Eliminar ${escapeHtml(ticket.alias)}"
                                  class="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-neutral-500 hover:text-red-600 dark:text-neutral-400 dark:hover:text-red-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-700 transition-colors"
                                >
                                  ${ICONS.trash}
                                </button>
                              </div>`
                            : ''
                        }
                      </div>

                      ${
                        isConfirmingDelete
                          ? `<div class="mt-2.5 pt-2.5 border-t border-neutral-200 dark:border-neutral-700 flex items-center justify-between gap-2 text-xs">
                              <span class="text-neutral-700 dark:text-neutral-300 font-medium">¿Eliminar este boleto?</span>
                              <div class="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  data-cancel-delete
                                  class="min-h-[38px] px-3 rounded-md text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700"
                                >
                                  No
                                </button>
                                <button
                                  type="button"
                                  data-confirm-delete="${escapeHtml(ticket.id)}"
                                  class="min-h-[38px] px-3 rounded-md bg-red-600 text-white hover:bg-red-700 font-medium"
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

      <div class="mt-4 pt-4 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-btn-export-tickets
          ${tickets.length === 0 ? 'disabled' : ''}
          class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap"
        >
          ${ICONS.download}
          <span>Exportar JSON</span>
        </button>
        <label class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer transition-colors whitespace-nowrap">
          ${ICONS.upload}
          <span>Importar JSON</span>
          <input type="file" accept="application/json,.json" data-input-import-tickets class="sr-only" />
        </label>
      </div>
    </div>
  `;
}
