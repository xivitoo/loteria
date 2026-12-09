import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUTPUT_PATH = path.resolve(__dirname, '../public/data/resultados.json');

const GAME_IDS = ['LNAC', 'LAPR', 'BONO', 'EMIL', 'ELGR', 'EDMS'];
const LOOKBACK_DAYS = 30;
const MAX_RETRIES = 2;

const CG_SLUGS = {
  LNAC: 'loteria-nacional',
  LAPR: 'primitiva',
  BONO: 'bonoloto',
  EMIL: 'euromillones',
  ELGR: 'elgordo',
  EDMS: 'eurodreams',
};

const RTVE_SLUGS = {
  LNAC: 'loteria-nacional',
  LAPR: 'loteria-primitiva',
  BONO: 'bonoloto',
  EMIL: 'euromillones',
  ELGR: 'gordo-primitiva',
  EDMS: 'eurodreams',
};

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'application/json, text/plain, */*',
  'Accept-Language': 'es-ES,es;q=0.9',
  Referer: 'https://www.loteriasyapuestas.es/',
};

const HTML_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'es-ES,es;q=0.9',
};

const SPANISH_MONTHS = {
  enero: '01',
  febrero: '02',
  marzo: '03',
  abril: '04',
  mayo: '05',
  junio: '06',
  julio: '07',
  agosto: '08',
  septiembre: '09',
  setiembre: '09',
  octubre: '10',
  noviembre: '11',
  diciembre: '12',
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

async function fetchTextWithRetry(url, headers, retries = MAX_RETRIES) {
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }
      return await response.text();
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        await sleep(600 * attempt);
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

function decodeBasicEntities(str) {
  return String(str ?? '')
    .replace(/&euro;/gi, '€')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&aacute;/gi, 'á')
    .replace(/&eacute;/gi, 'é')
    .replace(/&iacute;/gi, 'í')
    .replace(/&oacute;/gi, 'ó')
    .replace(/&uacute;/gi, 'ú')
    .replace(/&ntilde;/gi, 'ñ')
    .replace(/&ordm;|&#x00ba;/gi, 'º')
    .replace(/&ordf;|&#170;|&#x00aa;/gi, 'ª')
    .replace(/&amp;/gi, '&');
}

function stripTags(html) {
  return decodeBasicEntities(String(html ?? '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/* ---------------- SELAE direct & proxy normalization ---------------- */

function normalizeEscrutinioItem(item, index, isLNAC = false) {
  const categoria = Number(item?.categoria ?? item?.orden ?? index + 1) || index + 1;
  const tipo = String(item?.tipo ?? item?.nombre ?? item?.descripcion ?? `Categoría ${categoria}`).trim();
  const ganadores =
    Number(String(item?.ganadores ?? item?.acertantes ?? 0).replace(/\./g, '')) || 0;
  const rawPremio = item?.premio ?? item?.importe ?? item?.decimo ?? 0;
  const premio = isLNAC ? centsToEuros(rawPremio) : parseEuroAmount(rawPremio);
  return {categoria, tipo, ganadores, premio};
}

function normalizeSelaeLNAC(raw) {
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
  };
}

function parseCombinacionString(combStr, gameId) {
  const text = String(combStr ?? '');
  const cMatch = text.match(/C\((\d+)\)/i);
  const rMatch = text.match(/R\((\d+)\)/i);
  const sMatch = text.match(/S\((\d+)\)/i);
  const eMatch = text.match(/E\(([^)]+)\)/i);

  const mainPart = text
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

function normalizeSelaeCombo(raw, gameId) {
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
    return {...base, clave: parsed.clave ?? null};
  }
  return {...base, sueno: parsed.sueno ?? null};
}

async function fetchFromSelae(gameId, fechaInicio, fechaFin, proxyBaseUrl = '') {
  const targetUrl =
    `https://www.loteriasyapuestas.es/servicios/buscadorSorteos` +
    `?game_id=${gameId}&celebrados=true` +
    `&fechaInicioInclusiva=${fechaInicio}&fechaFinInclusiva=${fechaFin}`;

  const url = proxyBaseUrl
    ? `${proxyBaseUrl.replace(/\/$/, '')}?url=${encodeURIComponent(targetUrl)}`
    : targetUrl;

  const headers = {...BROWSER_HEADERS};
  if (process.env.LOTERIA_PROXY_TOKEN && proxyBaseUrl) {
    headers['x-proxy-token'] = process.env.LOTERIA_PROXY_TOKEN;
  }

  const text = await fetchTextWithRetry(url, headers, 2);
  if (!text.trim()) return [];
  const rawDraws = JSON.parse(text);
  if (!Array.isArray(rawDraws)) return [];
  return rawDraws
    .filter((d) => d && (d.primerPremio || d.combinacion || d.combinacion_acta))
    .map((d) => (gameId === 'LNAC' ? normalizeSelaeLNAC(d) : normalizeSelaeCombo(d, gameId)));
}

/* ---------------- Fallback 1: combinacionganadora.com ---------------- */

function parseSpanishDateBanner(html, slug) {
  const summaryMatch = html.match(
    /<div\s+data-gameSummary[^>]*>[\s\S]*?<span[^>]*>([^<]+)<\/span>/i,
  );
  const rawLabel = summaryMatch ? stripTags(summaryMatch[1]) : '';
  const diaSemanaMatch = rawLabel.match(/^([^,]+),/);
  const dia_semana = diaSemanaMatch ? diaSemanaMatch[1].trim() : undefined;

  const comprobarMatch = html.match(
    new RegExp(`/${slug}/comprobar/(\\d{4}-\\d{2}-\\d{2})/`),
  );
  if (comprobarMatch) {
    return {dateYMD: comprobarMatch[1], dia_semana};
  }

  const parsedMatch = rawLabel.match(/(\d{1,2})\s+([a-záéíóú]+)\s+(\d{4})/i);
  if (parsedMatch) {
    const day = parsedMatch[1].padStart(2, '0');
    const month = SPANISH_MONTHS[parsedMatch[2].toLowerCase()] ?? '01';
    const year = parsedMatch[3];
    return {dateYMD: `${year}-${month}-${day}`, dia_semana};
  }
  return {dateYMD: null, dia_semana};
}

function parseFirstEscrutinioTable(html, hasWinnersCol) {
  const tableMatch = html.match(/<table\s+class="escrutinioTable"[^>]*>([\s\S]*?)<\/table>/i);
  if (!tableMatch) return [];
  const tbodyMatch = tableMatch[1].match(/<tbody>([\s\S]*?)<\/tbody>/i);
  if (!tbodyMatch) return [];

  const rows = [...tbodyMatch[1].matchAll(/<tr>([\s\S]*?)<\/tr>/gi)];
  const escrutinio = [];

  for (let idx = 0; idx < rows.length; idx++) {
    const cells = [...rows[idx][1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) =>
      stripTags(m[1]),
    );
    if (cells.length < 2) continue;

    const tipo = cells[0];
    let ganadores = 0;
    const premioStr = cells[cells.length - 1];

    if (hasWinnersCol && cells.length >= 3) {
      ganadores = Number(cells[1].replace(/\D/g, '')) || 0;
    }

    const premio = parseEuroAmount(premioStr);
    escrutinio.push({categoria: idx + 1, tipo, ganadores, premio});
  }
  return escrutinio;
}

function parseDrawSummaryBote(html) {
  const boteMatch = html.match(/<dt>\s*Bote\s*<\/dt>\s*<dd>([^<]+)<\/dd>/i);
  if (boteMatch) {
    const val = parseEuroAmount(boteMatch[1]);
    if (val > 0) return val;
  }
  const inlineMatch = html.match(/Bote:\s*<strong>([^<]+)<\/strong>/i);
  if (inlineMatch) {
    const val = parseEuroAmount(inlineMatch[1]);
    if (val > 0) return val;
  }
  return undefined;
}

function parseCombinacionGanadoraDraw(html, gameId, slug) {
  const {dateYMD, dia_semana} = parseSpanishDateBanner(html, slug);
  if (!dateYMD) return null;

  const prevLinkMatch = html.match(
    new RegExp(
      `href="(https://www\\.combinacionganadora\\.com/${slug}/resultados/(\\d{4}-\\d{2}-\\d{2})/)"[^>]*><span\\s+class="sk_chevron\\s+left`,
      'i',
    ),
  );
  const prevUrl = prevLinkMatch ? prevLinkMatch[1] : null;
  const prevDateYMD = prevLinkMatch ? prevLinkMatch[2] : null;

  if (gameId === 'LNAC') {
    const numSectionMatch = html.match(
      /<div\s+class="row\s*"\s*data-gameNumbers>([\s\S]*?)<div\s+data-status-msg=/i,
    );
    const numSection = numSectionMatch ? numSectionMatch[1] : html;
    const dlBlocks = [...numSection.matchAll(/<dl[^>]*>([\s\S]*?)<\/dl>/gi)];

    let primerPremio = '';
    let segundoPremio = '';
    let tercerPremio = '';
    const cuartosPremios = [];
    const quintosPremios = [];
    const extraccionesDeCuatroCifras = [];
    const extraccionesDeTresCifras = [];
    const extraccionesDeDosCifras = [];
    const reintegros = [];

    for (const block of dlBlocks) {
      const inner = block[1];
      const dtMatch = inner.match(/<dt[^>]*>([\s\S]*?)<\/dt>/i);
      const label = dtMatch ? stripTags(dtMatch[1]).toLowerCase() : '';
      const liItems = [...inner.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) =>
        stripTags(m[1]).replace(/\D/g, ''),
      );
      const ddMatch = inner.match(/<dd[^>]*>([\s\S]*?)<\/dd>/i);
      const ddSingle = liItems.length === 0 && ddMatch ? stripTags(ddMatch[1]).replace(/\D/g, '') : '';
      const values = liItems.length > 0 ? liItems : ddSingle ? [ddSingle] : [];

      if (label.includes('primer premio') && values[0]) {
        primerPremio = values[0].padStart(5, '0');
      } else if (label.includes('segundo premio') && values[0]) {
        segundoPremio = values[0].padStart(5, '0');
      } else if (label.includes('tercer premio') && values[0]) {
        tercerPremio = values[0].padStart(5, '0');
      } else if (label.includes('cuarto')) {
        cuartosPremios.push(...values.map((v) => v.padStart(5, '0')));
      } else if (label.includes('quinto')) {
        quintosPremios.push(...values.map((v) => v.padStart(5, '0')));
      } else if (label.includes('4 cifras')) {
        extraccionesDeCuatroCifras.push(...values.map((v) => v.padStart(4, '0')));
      } else if (label.includes('3 cifras')) {
        extraccionesDeTresCifras.push(...values.map((v) => v.padStart(3, '0')));
      } else if (label.includes('2 cifras')) {
        extraccionesDeDosCifras.push(...values.map((v) => v.padStart(2, '0')));
      } else if (label.includes('reintegro')) {
        reintegros.push(...values.map((v) => v.slice(-1)));
      }
    }

    if (!primerPremio) return null;
    const escrutinio = parseFirstEscrutinioTable(html, false);
    const reintRow = escrutinio.find((e) => /^reintegro$/i.test(e.tipo));
    const precioDecimo = reintRow && reintRow.premio > 0 ? reintRow.premio : undefined;

    return {
      prevUrl,
      prevDateYMD,
      draw: {
        id_sorteo: `cg-LNAC-${dateYMD}`,
        fecha_sorteo: `${dateYMD} 13:00:00`,
        dia_semana,
        titulo: dia_semana === 'Jueves' ? 'Sorteo de Jueves' : 'Lotería Nacional',
        ...(precioDecimo ? {precioDecimo} : {}),
        primerPremio,
        segundoPremio,
        ...(tercerPremio ? {tercerPremio} : {}),
        cuartosPremios,
        quintosPremios,
        pedrea: [],
        extraccionesDeCuatroCifras,
        extraccionesDeTresCifras,
        extraccionesDeDosCifras,
        reintegros,
        escrutinio,
      },
    };
  }

  const ulMatch = html.match(/<ul\s+class="numbers\s+sexy"[^>]*>([\s\S]*?)<\/ul>/i);
  if (!ulMatch) return null;

  const liMatches = [...ulMatch[1].matchAll(/<li([^>]*)>([\s\S]*?)<\/li>/gi)];
  const numeros = [];
  const estrellas = [];
  let complementario = null;
  let reintegro = null;
  let clave = null;
  let sueno = null;

  for (const li of liMatches) {
    const attrs = li[1];
    const body = li[2];
    const isExtra = /data-extra/i.test(attrs);
    if (!isExtra) {
      const n = Number(stripTags(body).replace(/\D/g, ''));
      if (Number.isFinite(n) && n > 0) numeros.push(n);
    } else {
      const titleMatch = body.match(/title="([^"]+)"/i);
      const label = (titleMatch ? titleMatch[1] : '').toLowerCase();
      const valStr = stripTags(body.replace(/<span[^>]*>[\s\S]*?<\/span>/i, '')).replace(/\D/g, '');
      const val = Number(valStr);
      if (!Number.isFinite(val)) continue;

      if (label.includes('complementario')) complementario = val;
      else if (label.includes('reintegro')) reintegro = val;
      else if (label.includes('estrella')) estrellas.push(val);
      else if (label.includes('clave')) clave = val;
      else if (label.includes('sueño') || label.includes('sueno')) sueno = val;
    }
  }

  numeros.sort((a, b) => a - b);
  estrellas.sort((a, b) => a - b);
  if (numeros.length === 0) return null;

  const escrutinio = parseFirstEscrutinioTable(html, true);
  const bote = parseDrawSummaryBote(html);

  const extraCodeMatch = html.match(
    /<dl\s+class="numbers">\s*<dt>([^<]+)<\/dt>\s*<dd[^>]*>([^<]+)<\/dd>/i,
  );
  const extraCodeLabel = extraCodeMatch ? stripTags(extraCodeMatch[1]).toLowerCase() : '';
  const extraCodeValue = extraCodeMatch ? stripTags(extraCodeMatch[2]).trim() : '';

  const base = {
    id_sorteo: `cg-${gameId}-${dateYMD}`,
    fecha_sorteo: `${dateYMD} 21:30:00`,
    dia_semana,
    ...(bote ? {bote} : {}),
    numeros,
    escrutinio,
  };

  let draw;
  if (gameId === 'LAPR') {
    draw = {
      ...base,
      complementario,
      reintegro,
      joker:
        extraCodeLabel.includes('joker') && extraCodeValue
          ? extraCodeValue.replace(/\D/g, '').padStart(7, '0')
          : null,
    };
  } else if (gameId === 'BONO') {
    draw = {...base, complementario, reintegro};
  } else if (gameId === 'EMIL') {
    draw = {
      ...base,
      estrellas,
      elMillon:
        extraCodeLabel.includes('mill') && extraCodeValue ? extraCodeValue.toUpperCase() : null,
    };
  } else if (gameId === 'ELGR') {
    draw = {...base, clave};
  } else {
    draw = {...base, sueno};
  }

  return {prevUrl, prevDateYMD, draw};
}

async function fetchFromCombinacionGanadora(gameId, cutoffYMD) {
  const slug = CG_SLUGS[gameId];
  const draws = [];
  const seenDates = new Set();
  let nextUrl = `https://www.combinacionganadora.com/${slug}/`;
  const maxPages = 16;

  for (let page = 0; page < maxPages && nextUrl; page++) {
    const html = await fetchTextWithRetry(nextUrl, HTML_HEADERS, 2);
    const parsed = parseCombinacionGanadoraDraw(html, gameId, slug);
    if (!parsed) break;

    const dateYMD = parsed.draw.fecha_sorteo.slice(0, 10);
    if (!seenDates.has(dateYMD)) {
      draws.push(parsed.draw);
      seenDates.add(dateYMD);
    }

    if (!parsed.prevUrl || !parsed.prevDateYMD || parsed.prevDateYMD < cutoffYMD) {
      break;
    }
    nextUrl = parsed.prevUrl;
    await sleep(250);
  }

  return draws;
}

/* ---------------- Fallback 2: rtve.es/loterias/ ---------------- */

function parseRtveEscrutinio(blockHtml) {
  const tbodyMatch = blockHtml.match(/<table[^>]*>\s*<thead>[\s\S]*?<\/thead>\s*<tbody>([\s\S]*?)<\/tbody>/i);
  if (!tbodyMatch) return [];
  const rows = [...tbodyMatch[1].matchAll(/<tr>([\s\S]*?)<\/tr>/gi)];
  const escrutinio = [];

  for (let idx = 0; idx < rows.length; idx++) {
    const thMatch = rows[idx][1].match(/<th[^>]*>([\s\S]*?)<\/th>/i);
    const tdMatches = [...rows[idx][1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) =>
      stripTags(m[1]),
    );
    if (!thMatch || tdMatches.length < 2) continue;

    const tipo = stripTags(thMatch[1]).replace(/\ufffd/g, 'ª');
    const ganadores = Number(tdMatches[0].replace(/\D/g, '')) || 0;
    const premio = parseEuroAmount(tdMatches[1]);
    escrutinio.push({
      categoria: idx + 1,
      tipo,
      ganadores,
      premio,
    });
  }
  return escrutinio;
}

function parseRtveDrawBlock(blockHtml, gameId, dateCompact) {
  const y = dateCompact.slice(0, 4);
  const m = dateCompact.slice(4, 6);
  const d = dateCompact.slice(6, 8);
  const dateYMD = `${y}-${m}-${d}`;

  const idMatch = blockHtml.match(/idsorteo=(\d+)/i);
  const id_sorteo = idMatch ? idMatch[1] : `rtve-${gameId}-${dateCompact}`;

  const diaMatch = blockHtml.match(/aria-label="Fecha del sorteo:\s*([^,]+),/i);
  const rawDia = diaMatch ? stripTags(diaMatch[1]) : '';
  const dia_semana = rawDia ? rawDia.charAt(0).toUpperCase() + rawDia.slice(1) : undefined;

  const escrutinio = parseRtveEscrutinio(blockHtml);

  if (gameId === 'LNAC') {
    const mainMatch = blockHtml.match(/<main class="mainBox">([\s\S]*?)<\/main>/i);
    const auxMatch = blockHtml.match(/<section class="auxBox">([\s\S]*?)<\/section>/i);

    let primerPremio = '';
    let segundoPremio = '';
    let tercerPremio = '';

    if (mainMatch) {
      const items = [...mainMatch[1].matchAll(/<li>([\s\S]*?)<\/li>/gi)];
      for (const item of items) {
        const label = stripTags(item[1]).toLowerCase();
        const valMatch = item[1].match(/<strong[^>]*>([^<]+)<\/strong>/i);
        const num = valMatch ? valMatch[1].replace(/\D/g, '').padStart(5, '0') : '';
        if (label.includes('primer') && num) primerPremio = num;
        else if (label.includes('segund') && num) segundoPremio = num;
        else if (label.includes('tercer') && num) tercerPremio = num;
      }
    }

    const reintegros = [];
    if (auxMatch) {
      const rMatches = [...auxMatch[1].matchAll(/<abbr[^>]*>R<\/abbr>\s*<strong[^>]*>(\d+)<\/strong>/gi)];
      for (const rm of rMatches) {
        reintegros.push(rm[1].slice(-1));
      }
    }

    if (!primerPremio) return null;
    const reintRow = escrutinio.find((e) => /^reintegro$/i.test(e.tipo));
    const precioDecimo = reintRow && reintRow.premio > 0 ? reintRow.premio : undefined;

    return {
      id_sorteo,
      fecha_sorteo: `${dateYMD} 13:00:00`,
      dia_semana,
      titulo: dia_semana === 'Jueves' ? 'Sorteo de Jueves' : 'Lotería Nacional',
      ...(precioDecimo ? {precioDecimo} : {}),
      primerPremio,
      segundoPremio,
      ...(tercerPremio ? {tercerPremio} : {}),
      cuartosPremios: [],
      quintosPremios: [],
      pedrea: [],
      extraccionesDeCuatroCifras: [],
      extraccionesDeTresCifras: [],
      extraccionesDeDosCifras: [],
      reintegros,
      escrutinio,
    };
  }

  const mainBoxMatch = blockHtml.match(/<main class="mainBox">([\s\S]*?)<\/main>/i);
  if (!mainBoxMatch) return null;

  const numeros = [...mainBoxMatch[1].matchAll(/<strong[^>]*>(\d+)<\/strong>/gi)]
    .map((x) => Number(x[1]))
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => a - b);

  if (numeros.length === 0) return null;

  const auxBoxMatch = blockHtml.match(/<section class="auxBox">([\s\S]*?)<\/section>/i);
  const auxHtml = auxBoxMatch ? auxBoxMatch[1] : '';

  const boteMatch = blockHtml.match(/Bote ofrecido:\s*<strong>([^<]+)<\/strong>/i);
  const boteVal = boteMatch ? parseEuroAmount(stripTags(boteMatch[1])) : 0;

  const xtraMatch = blockHtml.match(/<div class="xtraBox"[^>]*>[\s\S]*?<strong[^>]*>([^<]+)<\/strong>/i);
  const xtraCode = xtraMatch ? stripTags(xtraMatch[1]).trim() : null;

  const base = {
    id_sorteo,
    fecha_sorteo: `${dateYMD} 21:30:00`,
    dia_semana,
    ...(boteVal > 0 ? {bote: boteVal} : {}),
    numeros,
    escrutinio,
  };

  if (gameId === 'LAPR' || gameId === 'BONO') {
    const cMatch = auxHtml.match(/<abbr[^>]*>C<\/abbr>\s*<strong[^>]*>(\d+)<\/strong>/i);
    const rMatch = auxHtml.match(/<abbr[^>]*>R<\/abbr>\s*<strong[^>]*>(\d+)<\/strong>/i);
    const complementario = cMatch ? Number(cMatch[1]) : null;
    const reintegro = rMatch ? Number(rMatch[1]) : null;
    if (gameId === 'LAPR') {
      return {
        ...base,
        complementario,
        reintegro,
        joker: xtraCode ? xtraCode.replace(/\D/g, '').padStart(7, '0') : null,
      };
    }
    return {...base, complementario, reintegro};
  }

  if (gameId === 'EMIL') {
    const estrellas = [...auxHtml.matchAll(/<strong[^>]*>(\d+)<\/strong>/gi)]
      .map((x) => Number(x[1]))
      .filter((n) => Number.isFinite(n))
      .sort((a, b) => a - b);
    return {
      ...base,
      estrellas,
      elMillon: xtraCode ? xtraCode.toUpperCase() : null,
    };
  }

  if (gameId === 'ELGR') {
    const claveMatch = auxHtml.match(/<strong[^>]*>(\d+)<\/strong>/i);
    return {...base, clave: claveMatch ? Number(claveMatch[1]) : null};
  }

  const suenoMatch = auxHtml.match(/<strong[^>]*>(\d+)<\/strong>/i);
  return {...base, sueno: suenoMatch ? Number(suenoMatch[1]) : null};
}

async function fetchFromRtve(gameId, cutoffYMD) {
  const slug = RTVE_SLUGS[gameId];
  const url = `https://www.rtve.es/loterias/${slug}/`;
  const html = await fetchTextWithRetry(url, HTML_HEADERS, 2);

  const markerRegex = /<li\s+id='([a-z]+_(\d{8}))'\s+class='mbpelem game-assembled[^']*'>/gi;
  const markers = [...html.matchAll(markerRegex)];
  const draws = [];
  const seenDates = new Set();

  for (let i = 0; i < markers.length; i++) {
    const startIdx = markers[i].index ?? 0;
    const endIdx = i + 1 < markers.length ? markers[i + 1].index ?? html.length : html.length;
    const dateCompact = markers[i][2];
    const dateYMD = `${dateCompact.slice(0, 4)}-${dateCompact.slice(4, 6)}-${dateCompact.slice(6, 8)}`;

    if (dateYMD < cutoffYMD) continue;
    if (seenDates.has(dateYMD)) continue;

    const blockHtml = html.slice(startIdx, endIdx);
    const parsed = parseRtveDrawBlock(blockHtml, gameId, dateCompact);
    if (parsed) {
      draws.push(parsed);
      seenDates.add(dateYMD);
    }
  }

  return draws;
}

/* ---------------- Main orchestration ---------------- */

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
  const cutoffYMD = start.toISOString().slice(0, 10);
  const proxyUrl = process.env.LOTERIA_PROXY_URL?.trim() ?? '';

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
    let draws = [];

    if (proxyUrl) {
      try {
        draws = await fetchFromSelae(gameId, fechaInicioInclusiva, fechaFinInclusiva, proxyUrl);
        if (draws.length > 0) {
          console.log(`[${gameId}] ${draws.length} sorteos descargados desde SELAE (proxy).`);
        }
      } catch (proxyErr) {
        console.warn(`[${gameId}] Proxy SELAE no disponible (${proxyErr.message}).`);
      }
    }

    if (draws.length === 0) {
      try {
        draws = await fetchFromSelae(gameId, fechaInicioInclusiva, fechaFinInclusiva);
        if (draws.length > 0) {
          console.log(`[${gameId}] ${draws.length} sorteos descargados desde SELAE.`);
        }
      } catch (selaeError) {
        console.warn(
          `[${gameId}] SELAE no accesible (${selaeError.message}); probando fuentes de respaldo...`,
        );
      }
    }

    if (draws.length === 0) {
      try {
        draws = await fetchFromCombinacionGanadora(gameId, cutoffYMD);
        if (draws.length > 0) {
          console.log(
            `[${gameId}] ${draws.length} sorteos descargados desde Combinación Ganadora.`,
          );
        }
      } catch (cgError) {
        console.warn(
          `[${gameId}] Combinación Ganadora no accesible (${cgError.message}); probando RTVE...`,
        );
      }
    }

    if (draws.length === 0) {
      try {
        draws = await fetchFromRtve(gameId, cutoffYMD);
        if (draws.length > 0) {
          console.log(`[${gameId}] ${draws.length} sorteos descargados desde RTVE.`);
        }
      } catch (rtveError) {
        console.error(
          `[${gameId}] Error en RTVE (${rtveError.message}); se conservan datos previos.`,
        );
      }
    }

    if (draws.length > 0) {
      nextDataset[gameId] = sortByDateDesc(draws);
      anyUpdated = true;
    } else {
      console.warn(`[${gameId}] Sin nuevos sorteos válidos; se conserva caché previa.`);
    }
  }

  if (!anyUpdated) {
    console.warn(
      'No se actualizó ningún juego; se mantiene ultimaActualizacion previa para evitar commits vacíos.',
    );
    nextDataset.ultimaActualizacion =
      existing.ultimaActualizacion || nextDataset.ultimaActualizacion;
  }

  await fs.mkdir(path.dirname(OUTPUT_PATH), {recursive: true});
  await fs.writeFile(OUTPUT_PATH, `${JSON.stringify(nextDataset, null, 2)}\n`, 'utf8');
  console.log(`Dataset guardado en ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error('Fallo fatal en fetch-loteria:', err);
  process.exit(1);
});
