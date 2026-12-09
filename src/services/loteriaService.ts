import type {GameConfig, GameId, ResultadosDataset, SorteoCombinacion, SorteoLNAC} from '../types/loteria.ts';

const DATASET_STORAGE_KEY = 'xiviot_loteria_dataset_cache_v1';
const DATA_URL = './data/resultados.json';

export const GAME_CONFIGS: GameConfig[] = [
  {
    id: 'LNAC',
    name: 'Lotería Nacional',
    shortName: 'Nacional',
    schedule: 'Jueves y Sábados',
    description: 'Comprueba décimos de 5 cifras, aproximaciones, centenas, extracciones y reintegros.',
  },
  {
    id: 'LAPR',
    name: 'La Primitiva',
    shortName: 'Primitiva',
    schedule: 'Lunes, Jueves y Sábados',
    description: '6 números del 1 al 49, reintegro (0–9) y comprobación opcional de El Joker.',
  },
  {
    id: 'BONO',
    name: 'Bonoloto',
    shortName: 'Bonoloto',
    schedule: 'Lunes a Domingo',
    description: '6 números del 1 al 49, número complementario y reintegro diario.',
  },
  {
    id: 'EMIL',
    name: 'Euromillones',
    shortName: 'Euromillones',
    schedule: 'Martes y Viernes',
    description: '5 números (1–50), 2 estrellas (1–12) y código oficial de El Millón.',
  },
  {
    id: 'ELGR',
    name: 'El Gordo',
    shortName: 'El Gordo',
    schedule: 'Domingos',
    description: '5 números del 1 al 54 y número clave (reintegro) del 0 al 9.',
  },
  {
    id: 'EDMS',
    name: 'EuroDreams',
    shortName: 'EuroDreams',
    schedule: 'Lunes y Jueves',
    description: '6 números del 1 al 40 y 1 número Sueño del 1 al 5.',
  },
];

export function getGameConfig(gameId: GameId): GameConfig {
  return GAME_CONFIGS.find((g) => g.id === gameId) ?? GAME_CONFIGS[0];
}

export async function loadResultadosDataset(): Promise<{
  dataset: ResultadosDataset;
  source: 'network' | 'cache';
}> {
  try {
    const response = await fetch(DATA_URL, {cache: 'no-cache'});
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const dataset = (await response.json()) as ResultadosDataset;
    if (!dataset || typeof dataset !== 'object') {
      throw new Error('Formato de resultados inválido');
    }
    try {
      localStorage.setItem(DATASET_STORAGE_KEY, JSON.stringify(dataset));
    } catch {
      // Ignorar si el almacenamiento local está lleno o restringido
    }
    return {dataset, source: 'network'};
  } catch (err) {
    const cached = readCachedDataset();
    if (cached) {
      return {dataset: cached, source: 'cache'};
    }
    throw err instanceof Error ? err : new Error('No se pudieron cargar los resultados');
  }
}

export function readCachedDataset(): ResultadosDataset | null {
  try {
    const raw = localStorage.getItem(DATASET_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ResultadosDataset;
  } catch {
    return null;
  }
}

export function getDrawsForGame(
  dataset: ResultadosDataset,
  gameId: GameId,
): Array<SorteoLNAC | SorteoCombinacion> {
  const list = dataset[gameId];
  return Array.isArray(list) ? list : [];
}

export function formatDrawDate(dateStr: string, diaSemana?: string): string {
  const isoCandidate = dateStr.replace(' ', 'T');
  const parsed = new Date(isoCandidate);
  if (Number.isNaN(parsed.getTime())) {
    return diaSemana ? `${diaSemana} · ${dateStr}` : dateStr;
  }
  const formatted = new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
  return diaSemana ? `${diaSemana}, ${formatted}` : formatted;
}

export function formatUpdateTimestamp(isoStr: string): string {
  const parsed = new Date(isoStr);
  if (Number.isNaN(parsed.getTime())) return isoStr;
  return new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}
