import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUTPUT_PATH = path.resolve(__dirname, '../public/data/resultados.json');

const GAME_IDS = ['LNAC', 'LAPR', 'BONO', 'EMIL', 'ELGR', 'EDMS'];
const LOOKBACK_DAYS = 30;
const MAX_RETRIES = 3;

const SELAE_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'application/json, text/plain, */*',
  'Accept-Language': 'es-ES,es;q=0.9',
  Referer: 'https://www.loteriasyapuestas.es/',
};

function formatYYYYMMDD(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url, retries = MAX_RETRIES) {
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, {
        headers: SELAE_HEADERS,
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }
      const text = await response.text();
      if (!text.trim()) {
        return [];
      }
      return JSON.parse(text);
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        const delayMs = 800 * Math.pow(2, attempt - 1);
        await sleep(delayMs);
      }
    }
  }
  throw lastError;
}

function parseEuroAmount(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value !== 'string') {
    return 0;
  }
  const cleaned = value.replace(/[^\d.,-]/g, '').trim();
  if (!cleaned) return 0;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    return Number(cleaned.replace(/\./g, '').replace(',', '.')) || 0;
  }
  if (cleaned.includes(',')) {
    return Number(cleaned.replace(',', '.')) || 0;
  }
  return Number(cleaned) || 0;
}

function centsToEuros(value) {
  if (value === null || value === undefined || value === '') return 0;
  const numeric = typeof value === 'number' ? value : parseEuroAmount(String(value));
  if (!Number.isFinite(numeric)) return 0;
  return Math.round((numeric / 100) * 100) / 100;
}

function extractNumberDigits(entry, padLen = 0) {
  if (entry === null || entry === undefined) return '';
  const raw =
    typeof entry === 'object'
      ? String(entry.numero ?? entry.decimo ?? entry.cifra ?? entry.valor ?? '')
      : String(entry);
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return padLen > 0 ? digits.padStart(padLen, '0').slice(-padLen) : digits;
}

function extractNumberArray(list, padLen = 0) {
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => extractNumberDigits(item, padLen))
    .filter((val) => val.length > 0);
}

function normalizeEscrutinioItem(item, index, isLNAC = false) {
  const categoria = Number(item?.categoria ?? item?.orden ?? index + 1) || index + 1;
  const tipo = String(item?.tipo ?? item?.nombre ?? item?.descripcion ?? `Categoría ${categoria}`).trim();
  const ganadores =
    Number(
      String(item?.ganadores ?? item?.acertantes ?? 0).replace(/\./g, ''),
    ) || 0;
  const rawPremio = item?.premio ?? item?.importe ?? item?.decimo ?? 0;
  const premio = isLNAC ? centsToEuros(rawPremio) : parseEuroAmount(rawPremio);
  return {
    categoria,
    tipo,
    ganadores,
    premio,
  };
}

function normalizeLNAC(raw) {
  const primerNumero = extractNumberDigits(raw?.primerPremio ?? raw?.primer_premio, 5);
  const segundoNumero = extractNumberDigits(raw?.segundoPremio ?? raw?.segundo_premio, 5);
  const tercerNumero = extractNumberDigits(raw?.tercerPremio ?? raw?.tercer_premio, 5);

  const cuartosPremios = extractNumberArray(raw?.cuartosPremios ?? raw?.cuartos_premios, 5);
  const quintosPremios = extractNumberArray(raw?.quintosPremios ?? raw?.quintos_premios, 5);
  const pedrea = extractNumberArray(raw?.pedrea, 5);
  const extraccionesDeCuatroCifras = extractNumberArray(
    raw?.extraccionesDeCuatroCifras ?? raw?.extracciones_cuatro_cifras,
    4,
  );
  const extraccionesDeTresCifras = extractNumberArray(
    raw?.extraccionesDeTresCifras ?? raw?.extracciones_tres_cifras,
    3,
  );
  const extraccionesDeDosCifras = extractNumberArray(
    raw?.extraccionesDeDosCifras ?? raw?.extracciones_dos_cifras,
    2,
  );
  const reintegros = extractNumberArray(raw?.reintegros, 1);

  const literalPremios = [];
  const pushLiteral = (tipo, entry) => {
    if (!entry || typeof entry !== 'object') return;
    const rawPrize = entry.decimo ?? entry.prize ?? entry.importe ?? entry.premio;
    if (rawPrize !== undefined && rawPrize !== null) {
      literalPremios.push({
        tipo,
        numero: extractNumberDigits(entry) || undefined,
        premio: centsToEuros(rawPrize),
      });
    }
  };

  pushLiteral('1er Premio', raw?.primerPremio);
  pushLiteral('2º Premio', raw?.segundoPremio);
  if (raw?.tercerPremio) pushLiteral('3er Premio', raw.tercerPremio);
  if (Array.isArray(raw?.cuartosPremios) && raw.cuartosPremios[0]) {
    pushLiteral('4º Premio', raw.cuartosPremios[0]);
  }
  if (Array.isArray(raw?.quintosPremios) && raw.quintosPremios[0]) {
    pushLiteral('5º Premio', raw.quintosPremios[0]);
  }
  if (Array.isArray(raw?.extraccionesDeCuatroCifras) && raw.extraccionesDeCuatroCifras[0]) {
    pushLiteral('Extracción 4 cifras', raw.extraccionesDeCuatroCifras[0]);
  }
  if (Array.isArray(raw?.extraccionesDeTresCifras) && raw.extraccionesDeTresCifras[0]) {
    pushLiteral('Extracción 3 cifras', raw.extraccionesDeTresCifras[0]);
  }
  if (Array.isArray(raw?.extraccionesDeDosCifras) && raw.extraccionesDeDosCifras[0]) {
    pushLiteral('Extracción 2 cifras', raw.extraccionesDeDosCifras[0]);
  }
  if (Array.isArray(raw?.reintegros) && raw.reintegros[0]) {
    pushLiteral('Reintegro', raw.reintegros[0]);
  }
  if (Array.isArray(raw?.literalPremios)) {
    for (const lp of raw.literalPremios) {
      literalPremios.push({
        tipo: String(lp?.tipo ?? lp?.literal ?? 'Premio'),
        numero: extractNumberDigits(lp?.numero) || undefined,
        premio: centsToEuros(lp?.decimo ?? lp?.premio ?? lp?.importe ?? 0),
      });
    }
  }

  const rawEscrutinio = Array.isArray(raw?.escrutinio) ? raw.escrutinio : [];
  let escrutinio = rawEscrutinio.map((item, idx) => normalizeEscrutinioItem(item, idx, true));

  if (escrutinio.length === 0) {
    const p1 = centsToEuros(raw?.primerPremio?.decimo ?? raw?.primerPremio?.prize ?? 3000000);
    const p2 = centsToEuros(raw?.segundoPremio?.decimo ?? raw?.segundoPremio?.prize ?? 600000);
    const pReint = centsToEuros(raw?.reintegros?.[0]?.decimo ?? raw?.precio_decimo ?? 300);
    escrutinio = [
      {categoria: 1, tipo: '1er Premio', ganadores: 0, premio: p1},
      {categoria: 2, tipo: '2º Premio', ganadores: 0, premio: p2},
      ...(tercerNumero
        ? [
            {
              categoria: 3,
              tipo: '3er Premio',
              ganadores: 0,
              premio: centsToEuros(raw?.tercerPremio?.decimo ?? 250000),
            },
          ]
        : []),
      ...(extraccionesDeCuatroCifras.length > 0
        ? [
            {
              categoria: 4,
              tipo: 'Extracción de 4 cifras',
              ganadores: 0,
              premio: centsToEuros(raw?.extraccionesDeCuatroCifras?.[0]?.decimo ?? 7500),
            },
          ]
        : []),
      ...(extraccionesDeTresCifras.length > 0
        ? [
            {
              categoria: 5,
              tipo: 'Extracción de 3 cifras',
              ganadores: 0,
              premio: centsToEuros(raw?.extraccionesDeTresCifras?.[0]?.decimo ?? 1500),
            },
          ]
        : []),
      ...(extraccionesDeDosCifras.length > 0
        ? [
            {
              categoria: 6,
              tipo: 'Extracción de 2 cifras',
              ganadores: 0,
              premio: centsToEuros(raw?.extraccionesDeDosCifras?.[0]?.decimo ?? 600),
            },
          ]
        : []),
      {
        categoria: 7,
        tipo: 'Aproximación 1er Premio',
        ganadores: 2,
        premio: p1 >= 60000 ? 1200 : p1 >= 30000 ? 600 : 1000,
      },
      {
        categoria: 8,
        tipo: 'Aproximación 2º Premio',
        ganadores: 2,
        premio: p2 >= 12000 ? 554 : p2 >= 6000 ? 300 : 500,
      },
      {
        categoria: 9,
        tipo: 'Centena 1er y 2º Premio',
        ganadores: 0,
        premio: pReint >= 6 ? 60 : 30,
      },
      {categoria: 10, tipo: 'Reintegro', ganadores: 0, premio: pReint},
    ];
  }

  return {
    id_sorteo: String(raw?.id_sorteo ?? ''),
    fecha_sorteo: String(raw?.fecha_sorteo ?? ''),
    dia_semana: raw?.dia_semana ? String(raw.dia_semana) : undefined,
    titulo:
      raw?.nombre || raw?.texto_sorteo || raw?.tipo_sorteo
        ? String(raw.nombre ?? raw.texto_sorteo ?? raw.tipo_sorteo).trim()
        : undefined,
    precioDecimo: raw?.precio_decimo ? centsToEuros(raw.precio_decimo) : undefined,
    primerPremio: primerNumero,
    segundoPremio: segundoNumero,
    ...(tercerNumero ? {tercerPremio: tercerNumero} : {}),
    cuartosPremios,
    quintosPremios,
    pedrea,
    extraccionesDeCuatroCifras,
    extraccionesDeTresCifras,
    extraccionesDeDosCifras,
    reintegros,
    escrutinio,
    ...(literalPremios.length > 0 ? {literalPremios} : {}),
  };
}

function parseCombinacionString(combStr, gameId) {
  const text = String(combStr ?? '');
  const cMatch = text.match(/C\((\d+)\)/i);
  const rMatch = text.match(/R\((\d+)\)/i);
  const sMatch = text.match(/S\((\d+)\)/i);
  const eMatch = text.match(/E\(([^)]+)\)/i);

  let mainPart = text
    .replace(/C\([^)]*\)/gi, '')
    .replace(/R\([^)]*\)/gi, '')
    .replace(/S\([^)]*\)/gi, '')
    .replace(/E\([^)]*\)/gi, '');

  const numeros = (mainPart.match(/\d+/g) ?? [])
    .map((n) => Number(n))
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => a - b);

  const complementario = cMatch ? Number(cMatch[1]) : null;
  const reintegroRaw = rMatch ? Number(rMatch[1]) : null;
  const estrellas = eMatch
    ? (eMatch[1].match(/\d+/g) ?? []).map((n) => Number(n)).sort((a, b) => a - b)
    : undefined;
  const sueno = sMatch ? Number(sMatch[1]) : null;

  return {
    numeros,
    complementario: gameId === 'LAPR' || gameId === 'BONO' ? complementario : undefined,
    reintegro: gameId === 'LAPR' || gameId === 'BONO' ? reintegroRaw : undefined,
    estrellas: gameId === 'EMIL' ? estrellas ?? [] : undefined,
    clave: gameId === 'ELGR' ? reintegroRaw : undefined,
    sueno: gameId === 'EDMS' ? sueno : undefined,
  };
}

function normalizeCombinationDraw(raw, gameId) {
  const parsed = parseCombinacionString(raw?.combinacion ?? raw?.combinacion_acta ?? '', gameId);
  const rawEscrutinio = Array.isArray(raw?.escrutinio) ? raw.escrutinio : [];
  const escrutinio = rawEscrutinio.map((item, idx) => normalizeEscrutinioItem(item, idx, false));

  const base = {
    id_sorteo: String(raw?.id_sorteo ?? ''),
    fecha_sorteo: String(raw?.fecha_sorteo ?? ''),
    dia_semana: raw?.dia_semana ? String(raw.dia_semana) : undefined,
    ...(raw?.premio_bote ? {bote: parseEuroAmount(raw.premio_bote)} : {}),
    numeros: parsed.numeros,
    escrutinio,
  };

  if (gameId === 'LAPR') {
    const jokerVal = raw?.joker?.combinacion ?? raw?.joker ?? null;
    return {
      ...base,
      complementario: parsed.complementario ?? null,
      reintegro: parsed.reintegro ?? null,
      joker: jokerVal ? String(jokerVal).replace(/\D/g, '').padStart(7, '0') : null,
    };
  }
  if (gameId === 'BONO') {
    return {
      ...base,
      complementario: parsed.complementario ?? null,
      reintegro: parsed.reintegro ?? null,
    };
  }
  if (gameId === 'EMIL') {
    const millonVal = raw?.millon?.combinacion ?? raw?.el_millon ?? raw?.millon ?? null;
    return {
      ...base,
      estrellas: parsed.estrellas ?? [],
      elMillon: millonVal ? String(millonVal).trim().toUpperCase() : null,
    };
  }
  if (gameId === 'ELGR') {
    return {
      ...base,
      clave: parsed.clave ?? null,
    };
  }
  return {
    ...base,
    sueno: parsed.sueno ?? null,
  };
}

function sortByDateDesc(draws) {
  return [...draws].sort((a, b) =>
    String(b.fecha_sorteo).localeCompare(String(a.fecha_sorteo)),
  );
}

async function readExistingDataset() {
  try {
    const content = await fs.readFile(OUTPUT_PATH, 'utf8');
    return JSON.parse(content);
  } catch {
    return {
      ultimaActualizacion: new Date().toISOString(),
      LNAC: [],
      LAPR: [],
      BONO: [],
      EMIL: [],
      ELGR: [],
      EDMS: [],
    };
  }
}

async function main() {
  const now = new Date();
  const start = new Date(now.getTime() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000);
  const fechaInicioInclusiva = formatYYYYMMDD(start);
  const fechaFinInclusiva = formatYYYYMMDD(now);

  const existing = await readExistingDataset();
  const nextDataset = {
    ultimaActualizacion: now.toISOString(),
    LNAC: Array.isArray(existing.LNAC) ? existing.LNAC : [],
    LAPR: Array.isArray(existing.LAPR) ? existing.LAPR : [],
    BONO: Array.isArray(existing.BONO) ? existing.BONO : [],
    EMIL: Array.isArray(existing.EMIL) ? existing.EMIL : [],
    ELGR: Array.isArray(existing.ELGR) ? existing.ELGR : [],
    EDMS: Array.isArray(existing.EDMS) ? existing.EDMS : [],
  };

  let anyUpdated = false;

  for (const gameId of GAME_IDS) {
    const url =
      `https://www.loteriasyapuestas.es/servicios/buscadorSorteos` +
      `?game_id=${gameId}&celebrados=true` +
      `&fechaInicioInclusiva=${fechaInicioInclusiva}&fechaFinInclusiva=${fechaFinInclusiva}`;

    try {
      const rawDraws = await fetchWithRetry(url);
      if (!Array.isArray(rawDraws) || rawDraws.length === 0) {
        console.warn(`[${gameId}] Sin sorteos devueltos; se conservan datos existentes.`);
        continue;
      }

      const normalized = rawDraws
        .filter((d) => d && (d.primerPremio || d.combinacion || d.combinacion_acta))
        .map((d) =>
          gameId === 'LNAC' ? normalizeLNAC(d) : normalizeCombinationDraw(d, gameId),
        );

      if (normalized.length > 0) {
        nextDataset[gameId] = sortByDateDesc(normalized);
        anyUpdated = true;
        console.log(`[${gameId}] ${normalized.length} sorteos normalizados.`);
      } else {
        console.warn(`[${gameId}] Ningún sorteo válido tras normalización; se conserva caché previa.`);
      }
    } catch (error) {
      console.error(`[${gameId}] Error consultando SELAE (${error.message}); se conservan datos previos.`);
    }
  }

  if (!anyUpdated) {
    console.warn('No se actualizó ningún juego; se mantiene ultimaActualizacion previa para evitar commits vacíos.');
    nextDataset.ultimaActualizacion = existing.ultimaActualizacion || nextDataset.ultimaActualizacion;
  }

  await fs.mkdir(path.dirname(OUTPUT_PATH), {recursive: true});
  await fs.writeFile(OUTPUT_PATH, `${JSON.stringify(nextDataset, null, 2)}\n`, 'utf8');
  console.log(`Dataset guardado en ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error('Fallo fatal en fetch-loteria:', err);
  process.exit(1);
});
