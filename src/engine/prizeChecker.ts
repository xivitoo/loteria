import type {
  EscrutinioItem,
  Jugada,
  JugadaBONO,
  JugadaEDMS,
  JugadaELGR,
  JugadaEMIL,
  JugadaLAPR,
  JugadaLNAC,
  PrizeConcept,
  PrizeResult,
  SorteoCombinacion,
  SorteoLNAC,
} from '../types/loteria.ts';

function findEscrutinioPrize(
  escrutinio: EscrutinioItem[],
  patterns: RegExp[],
  fallback = 0,
): number {
  for (const pattern of patterns) {
    const found = escrutinio.find((item) => pattern.test(item.tipo));
    if (found && Number.isFinite(found.premio) && found.premio > 0) {
      return found.premio;
    }
  }
  return fallback;
}

function findLNACLiteralPrize(sorteo: SorteoLNAC, patterns: RegExp[]): number {
  if (!sorteo.literalPremios) return 0;
  for (const pattern of patterns) {
    const found = sorteo.literalPremios.find((item) => pattern.test(item.tipo));
    if (found && Number.isFinite(found.premio) && found.premio > 0) {
      return found.premio;
    }
  }
  return 0;
}

function inferLNACUnitDefaults(sorteo: SorteoLNAC) {
  const precio = sorteo.precioDecimo ?? 6;
  const reintegro = findEscrutinioPrize(
    sorteo.escrutinio,
    [/^reintegro$/i, /reintegro/i],
    findLNACLiteralPrize(sorteo, [/reintegro/i]) || precio,
  );
  const primero = findEscrutinioPrize(
    sorteo.escrutinio,
    [/^1\s*(er|º|ª)?\s*premio$/i, /^primer\s*premio$/i],
    findLNACLiteralPrize(sorteo, [/^1\s*(er|º|ª)?\s*premio$/i, /^primer/i]) ||
      (precio >= 20 ? 400000 : precio >= 15 ? 130000 : precio >= 12 ? 100000 : precio >= 6 ? 60000 : 30000),
  );
  const segundo = findEscrutinioPrize(
    sorteo.escrutinio,
    [/^2\s*(º|ª|o)?\s*premio$/i, /^segund[oa]\s*premio$/i],
    findLNACLiteralPrize(sorteo, [/^2\s*(º|ª|o)?\s*premio$/i, /^segund/i]) ||
      (precio >= 20 ? 125000 : precio >= 15 ? 25000 : precio >= 12 ? 25000 : precio >= 6 ? 12000 : 6000),
  );
  const tercero = findEscrutinioPrize(
    sorteo.escrutinio,
    [/^3\s*(er|º|ª)?\s*premio$/i, /^tercer\s*premio$/i],
    findLNACLiteralPrize(sorteo, [/^3\s*(er|º|ª)?\s*premio$/i, /^tercer/i]) ||
      (precio >= 20 ? 50000 : precio >= 15 ? 15000 : 5000),
  );
  const cuarto = findEscrutinioPrize(
    sorteo.escrutinio,
    [/^4\s*(º|ª|o)?\s*premio/i, /^cuart[oa]s?\s*premio/i],
    findLNACLiteralPrize(sorteo, [/^4\s*(º|ª|o)?\s*premio/i, /^cuart/i]) ||
      (precio >= 20 ? 20000 : 7500),
  );
  const quinto = findEscrutinioPrize(
    sorteo.escrutinio,
    [/^5\s*(º|ª|o)?\s*premio/i, /^quint[oa]s?\s*premio/i],
    findLNACLiteralPrize(sorteo, [/^5\s*(º|ª|o)?\s*premio/i, /^quint/i]) ||
      (precio >= 20 ? 6000 : 3750),
  );
  const pedrea = findEscrutinioPrize(sorteo.escrutinio, [/^pedrea$/i, /pedrea/i], 100);
  const ext4 = findEscrutinioPrize(
    sorteo.escrutinio,
    [/^ext.*4\s*cifras/i, /^4\s*([uú]ltimas\s*)?cifras$/i, /cuatro\s*cifras/i],
    findLNACLiteralPrize(sorteo, [/4\s*cifras/i]) || (precio >= 15 ? 375 : precio >= 6 ? 150 : 75),
  );
  const ext3 = findEscrutinioPrize(
    sorteo.escrutinio,
    [/^ext.*3\s*cifras/i, /^3\s*([uú]ltimas\s*)?cifras$/i, /^tres\s*cifras$/i],
    findLNACLiteralPrize(sorteo, [/3\s*cifras/i]) || (precio >= 15 ? 75 : precio >= 6 ? 30 : 15),
  );
  const ext2 = findEscrutinioPrize(
    sorteo.escrutinio,
    [/^ext.*2\s*cifras/i, /^2\s*([uú]ltimas\s*)?cifras$/i, /^dos\s*cifras$/i],
    findLNACLiteralPrize(sorteo, [/2\s*cifras/i]) || (precio >= 15 ? 30 : precio >= 6 ? 12 : 6),
  );
  const aprox1 = findEscrutinioPrize(
    sorteo.escrutinio,
    [/aprox.*1/i, /aproximaci[oó]n\s*(al\s*)?(1|primer)/i, /anterior\s*y\s*posterior\s*(al\s*)?(1|primer)/i],
    precio >= 20 ? 2000 : precio >= 15 ? 2400 : precio >= 6 ? 1000 : 600,
  );
  const aprox2 = findEscrutinioPrize(
    sorteo.escrutinio,
    [/aprox.*2/i, /aproximaci[oó]n\s*(al\s*)?(2|segund)/i, /anterior\s*y\s*posterior\s*(al\s*)?(2|segund)/i],
    precio >= 20 ? 1250 : precio >= 15 ? 1532.5 : precio >= 6 ? 554 : 300,
  );
  const aprox3 = findEscrutinioPrize(
    sorteo.escrutinio,
    [/aprox.*3/i, /aproximaci[oó]n\s*(al\s*)?(3|tercer)/i, /anterior\s*y\s*posterior\s*(al\s*)?(3|tercer)/i],
    precio >= 20 ? 960 : 622.5,
  );
  const centena = findEscrutinioPrize(
    sorteo.escrutinio,
    [/^centena/i],
    precio >= 20 ? 100 : precio >= 15 ? 75 : precio >= 6 ? 30 : 30,
  );

  return {
    reintegro,
    primero,
    segundo,
    tercero,
    cuarto,
    quinto,
    pedrea,
    ext4,
    ext3,
    ext2,
    aprox1,
    aprox2,
    aprox3,
    centena,
  };
}

function areAdjacentFiveDigitNumbers(a: string, b: string): boolean {
  if (!/^\d{5}$/.test(a) || !/^\d{5}$/.test(b)) return false;
  const na = Number(a);
  const nb = Number(b);
  const prev = (nb - 1 + 100000) % 100000;
  const next = (nb + 1) % 100000;
  return na === prev || na === next;
}

export function formatLNACNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(-5);
  return digits.padStart(5, '0');
}

export function checkLNAC(jugada: JugadaLNAC, sorteo: SorteoLNAC): PrizeResult {
  const numero = formatLNACNumber(jugada.numero);
  const decimos = Math.max(1, Math.floor(jugada.decimos || 1));
  const defaults = inferLNACUnitDefaults(sorteo);
  const desglose: PrizeConcept[] = [];

  const isPrimero = Boolean(sorteo.primerPremio) && numero === sorteo.primerPremio.padStart(5, '0');
  const isSegundo = Boolean(sorteo.segundoPremio) && numero === sorteo.segundoPremio.padStart(5, '0');
  const isTercero =
    typeof sorteo.tercerPremio === 'string' &&
    sorteo.tercerPremio.length > 0 &&
    numero === sorteo.tercerPremio.padStart(5, '0');
  const isCuarto = sorteo.cuartosPremios.some((p) => p.padStart(5, '0') === numero);
  const isQuinto = sorteo.quintosPremios.some((p) => p.padStart(5, '0') === numero);

  const hasMajorPrize = isPrimero || isSegundo || isTercero || isCuarto || isQuinto;

  if (isPrimero) {
    desglose.push({concepto: '1er Premio', importe: defaults.primero});
  } else if (isSegundo) {
    desglose.push({concepto: '2º Premio', importe: defaults.segundo});
  } else if (isTercero) {
    desglose.push({concepto: '3er Premio', importe: defaults.tercero});
  } else if (isCuarto) {
    desglose.push({concepto: '4º Premio', importe: defaults.cuarto});
  } else if (isQuinto) {
    desglose.push({concepto: '5º Premio', importe: defaults.quinto});
  }

  // Aproximaciones (anterior y posterior ±1 al 1º, 2º y, si existe en escrutinio, 3º)
  if (!isPrimero && sorteo.primerPremio && areAdjacentFiveDigitNumbers(numero, sorteo.primerPremio)) {
    desglose.push({concepto: 'Aproximación 1er Premio', importe: defaults.aprox1});
  }
  if (!isSegundo && sorteo.segundoPremio && areAdjacentFiveDigitNumbers(numero, sorteo.segundoPremio)) {
    desglose.push({concepto: 'Aproximación 2º Premio', importe: defaults.aprox2});
  }
  if (
    !isTercero &&
    sorteo.tercerPremio &&
    sorteo.escrutinio.some((e) => /aprox.*3/i.test(e.tipo)) &&
    areAdjacentFiveDigitNumbers(numero, sorteo.tercerPremio)
  ) {
    desglose.push({concepto: 'Aproximación 3er Premio', importe: defaults.aprox3});
  }

  // Centenas (3 primeras cifras iguales al 1º, 2º o 3º cuando el sorteo incluye 3º en centena)
  const centenaTicket = numero.slice(0, 3);
  const centena1 = sorteo.primerPremio?.padStart(5, '0').slice(0, 3);
  const centena2 = sorteo.segundoPremio?.padStart(5, '0').slice(0, 3);
  const centena3 = sorteo.tercerPremio?.padStart(5, '0').slice(0, 3);
  const includesThirdCentena =
    Boolean(sorteo.tercerPremio) &&
    sorteo.escrutinio.some((e) => /centena.*3|3er/i.test(e.tipo));

  if (!isPrimero && centena1 && centenaTicket === centena1) {
    desglose.push({concepto: 'Centena 1er Premio', importe: defaults.centena});
  } else if (!isSegundo && centena2 && centenaTicket === centena2) {
    desglose.push({concepto: 'Centena 2º Premio', importe: defaults.centena});
  } else if (!isTercero && includesThirdCentena && centena3 && centenaTicket === centena3) {
    desglose.push({concepto: 'Centena 3er Premio', importe: defaults.centena});
  }

  // Pedrea y extracciones (solo si no obtuvo premio mayor; en extracciones solo la de mayor rango)
  let includesFirstPrizeEndingReintegro = false;
  if (!hasMajorPrize) {
    const isPedrea = sorteo.pedrea.some((p) => p.padStart(5, '0') === numero);
    const match4 = sorteo.extraccionesDeCuatroCifras.some((e) => numero.endsWith(e.padStart(4, '0')));
    const match3 = sorteo.extraccionesDeTresCifras.some((e) => numero.endsWith(e.padStart(3, '0')));
    const match2 = sorteo.extraccionesDeDosCifras.some((e) => numero.endsWith(e.padStart(2, '0')));

    const p1Padded = sorteo.primerPremio ? sorteo.primerPremio.padStart(5, '0') : '';
    const p1ThreePrize = findEscrutinioPrize(sorteo.escrutinio, [/tres\s*[uú]ltimas\s*cifras\s*del\s*1/i], 0);
    const p1TwoPrize = findEscrutinioPrize(sorteo.escrutinio, [/dos\s*[uú]ltimas\s*cifras\s*del\s*1/i], 0);
    const matchP1Three = Boolean(p1Padded && p1ThreePrize > 0 && numero.slice(-3) === p1Padded.slice(-3));
    const matchP1Two = Boolean(p1Padded && p1TwoPrize > 0 && numero.slice(-2) === p1Padded.slice(-2));

    let extractionConcept: PrizeConcept | null = null;
    if (match4) {
      extractionConcept = {concepto: 'Extracción de 4 cifras', importe: defaults.ext4};
    } else if (match3 || matchP1Three) {
      if (match3 && (!matchP1Three || defaults.ext3 >= p1ThreePrize)) {
        extractionConcept = {concepto: 'Extracción de 3 cifras', importe: defaults.ext3};
      } else {
        extractionConcept = {concepto: '3 últimas cifras del 1er Premio', importe: p1ThreePrize};
        includesFirstPrizeEndingReintegro = true;
      }
    } else if (match2 || matchP1Two) {
      if (match2 && (!matchP1Two || defaults.ext2 >= p1TwoPrize)) {
        extractionConcept = {concepto: 'Extracción de 2 cifras', importe: defaults.ext2};
      } else {
        extractionConcept = {concepto: '2 últimas cifras del 1er Premio', importe: p1TwoPrize};
        includesFirstPrizeEndingReintegro = true;
      }
    }

    if (isPedrea && (!extractionConcept || defaults.pedrea >= extractionConcept.importe)) {
      desglose.push({concepto: 'Pedrea', importe: defaults.pedrea});
      includesFirstPrizeEndingReintegro = false;
    } else if (extractionConcept) {
      desglose.push(extractionConcept);
    }
  }

  // Reintegro (acumulable salvo si se ganó el 1er premio o ya está incluido en terminación del 1º)
  const lastDigit = numero.slice(-1);
  const aciertoReintegro = sorteo.reintegros.some((r) => String(r).slice(-1) === lastDigit);
  if (aciertoReintegro && !isPrimero && !includesFirstPrizeEndingReintegro) {
    desglose.push({concepto: 'Reintegro', importe: defaults.reintegro});
  }

  const importePorUnidad = roundEuro(desglose.reduce((sum, item) => sum + item.importe, 0));
  const importeTotal = roundEuro(importePorUnidad * decimos);
  const premiado = desglose.length > 0 && importePorUnidad > 0;

  return {
    premiado,
    importePorUnidad,
    importeTotal,
    unidades: decimos,
    desglose,
    resumen: premiado ? desglose.map((d) => d.concepto).join(' + ') : 'Sin premio en este sorteo',
    aciertosPrincipales: [],
    aciertosExtra: [],
    aciertoReintegro,
    aciertoComplementario: false,
  };
}

function checkJokerMatches(userJoker: string, drawJoker: string): {label: string; prize: number} | null {
  const u = userJoker.replace(/\D/g, '');
  const d = drawJoker.replace(/\D/g, '');
  if (u.length !== 7 || d.length !== 7) return null;
  if (u === d) return {label: 'El Joker (7 cifras exactas)', prize: 1000000};

  const tiers: Array<{len: number; prize: number; cat: string}> = [
    {len: 6, prize: 10000, cat: '2ª'},
    {len: 5, prize: 1000, cat: '3ª'},
    {len: 4, prize: 300, cat: '4ª'},
    {len: 3, prize: 50, cat: '5ª'},
    {len: 2, prize: 5, cat: '6ª'},
    {len: 1, prize: 1, cat: '7ª'},
  ];

  for (const tier of tiers) {
    const matchStart = u.slice(0, tier.len) === d.slice(0, tier.len);
    const matchEnd = u.slice(-tier.len) === d.slice(-tier.len);
    if (matchStart || matchEnd) {
      const pos = matchStart && matchEnd ? 'inicio y fin' : matchStart ? 'primeras cifras' : 'últimas cifras';
      return {
        label: `El Joker (${tier.cat} cat. · ${tier.len} ${tier.len === 1 ? 'cifra' : 'cifras'} por ${pos})`,
        prize: tier.prize,
      };
    }
  }
  return null;
}

export function checkLAPR(jugada: JugadaLAPR, sorteo: SorteoCombinacion): PrizeResult {
  const aciertosPrincipales = jugada.numeros.filter((n) => sorteo.numeros.includes(n));
  const hits = aciertosPrincipales.length;
  const aciertoComplementario =
    sorteo.complementario !== null &&
    sorteo.complementario !== undefined &&
    jugada.numeros.includes(sorteo.complementario);
  const aciertoReintegro =
    jugada.reintegro !== null &&
    sorteo.reintegro !== null &&
    sorteo.reintegro !== undefined &&
    jugada.reintegro === sorteo.reintegro;

  const desglose: PrizeConcept[] = [];

  if (hits === 6 && aciertoReintegro) {
    const premio = findEscrutinioPrize(sorteo.escrutinio, [/especial/i, /6\s*\+\s*r/i], sorteo.bote ?? 0);
    desglose.push({
      concepto: 'Categoría Especial (6 + Reintegro)',
      importe: premio,
      categoria: 'Especial',
    });
  } else if (hits === 6) {
    const premio = findEscrutinioPrize(sorteo.escrutinio, [/1ª/i, /6\s*aciertos/i, /^1\s*\(6\)/i]);
    desglose.push({concepto: '1ª Categoría (6 aciertos)', importe: premio, categoria: '1ª'});
  } else if (hits === 5 && aciertoComplementario) {
    const premio = findEscrutinioPrize(sorteo.escrutinio, [/2ª/i, /5\s*\+\s*c/i]);
    desglose.push({concepto: '2ª Categoría (5 + Complementario)', importe: premio, categoria: '2ª'});
  } else if (hits === 5) {
    const premio = findEscrutinioPrize(sorteo.escrutinio, [/3ª/i, /5\s*aciertos/i, /^3\s*\(5\)/i]);
    desglose.push({concepto: '3ª Categoría (5 aciertos)', importe: premio, categoria: '3ª'});
  } else if (hits === 4) {
    const premio = findEscrutinioPrize(sorteo.escrutinio, [/4ª/i, /4\s*aciertos/i, /^4\s*\(4\)/i]);
    desglose.push({concepto: '4ª Categoría (4 aciertos)', importe: premio, categoria: '4ª'});
  } else if (hits === 3) {
    const premio = findEscrutinioPrize(sorteo.escrutinio, [/5ª/i, /3\s*aciertos/i, /^5\s*\(3\)/i], 8);
    desglose.push({concepto: '5ª Categoría (3 aciertos)', importe: premio, categoria: '5ª'});
  }

  if (aciertoReintegro && !(hits === 6 && aciertoReintegro)) {
    const premioR = findEscrutinioPrize(sorteo.escrutinio, [/reintegro/i], 1);
    desglose.push({concepto: 'Reintegro', importe: premioR, categoria: 'Reintegro'});
  }

  if (jugada.joker && sorteo.joker) {
    const jokerResult = checkJokerMatches(jugada.joker, sorteo.joker);
    if (jokerResult) {
      desglose.push({concepto: jokerResult.label, importe: jokerResult.prize, categoria: 'Joker'});
    }
  }

  const importePorUnidad = roundEuro(desglose.reduce((s, d) => s + d.importe, 0));
  const premiado = desglose.length > 0;

  return {
    premiado,
    importePorUnidad,
    importeTotal: importePorUnidad,
    unidades: 1,
    desglose,
    resumen: premiado ? desglose.map((d) => d.concepto).join(' + ') : 'Sin premio en este sorteo',
    aciertosPrincipales,
    aciertosExtra: [],
    aciertoReintegro,
    aciertoComplementario,
  };
}

export function checkBONO(jugada: JugadaBONO, sorteo: SorteoCombinacion): PrizeResult {
  const aciertosPrincipales = jugada.numeros.filter((n) => sorteo.numeros.includes(n));
  const hits = aciertosPrincipales.length;
  const aciertoComplementario =
    sorteo.complementario !== null &&
    sorteo.complementario !== undefined &&
    jugada.numeros.includes(sorteo.complementario);
  const aciertoReintegro =
    jugada.reintegro !== null &&
    sorteo.reintegro !== null &&
    sorteo.reintegro !== undefined &&
    jugada.reintegro === sorteo.reintegro;

  const desglose: PrizeConcept[] = [];

  if (hits === 6) {
    const premio = findEscrutinioPrize(sorteo.escrutinio, [/1ª/i, /6\s*aciertos/i, /^1\s*\(6\)/i], sorteo.bote ?? 0);
    desglose.push({concepto: '1ª Categoría (6 aciertos)', importe: premio, categoria: '1ª'});
  } else if (hits === 5 && aciertoComplementario) {
    const premio = findEscrutinioPrize(sorteo.escrutinio, [/2ª/i, /5\s*\+\s*c/i]);
    desglose.push({concepto: '2ª Categoría (5 + Complementario)', importe: premio, categoria: '2ª'});
  } else if (hits === 5) {
    const premio = findEscrutinioPrize(sorteo.escrutinio, [/3ª/i, /5\s*aciertos/i, /^3\s*\(5\)/i]);
    desglose.push({concepto: '3ª Categoría (5 aciertos)', importe: premio, categoria: '3ª'});
  } else if (hits === 4) {
    const premio = findEscrutinioPrize(sorteo.escrutinio, [/4ª/i, /4\s*aciertos/i, /^4\s*\(4\)/i]);
    desglose.push({concepto: '4ª Categoría (4 aciertos)', importe: premio, categoria: '4ª'});
  } else if (hits === 3) {
    const premio = findEscrutinioPrize(sorteo.escrutinio, [/5ª/i, /3\s*aciertos/i, /^5\s*\(3\)/i], 4);
    desglose.push({concepto: '5ª Categoría (3 aciertos)', importe: premio, categoria: '5ª'});
  }

  if (aciertoReintegro) {
    const premioR = findEscrutinioPrize(sorteo.escrutinio, [/reintegro/i], 0.5);
    desglose.push({concepto: 'Reintegro', importe: premioR, categoria: 'Reintegro'});
  }

  const importePorUnidad = roundEuro(desglose.reduce((s, d) => s + d.importe, 0));
  const premiado = desglose.length > 0;

  return {
    premiado,
    importePorUnidad,
    importeTotal: importePorUnidad,
    unidades: 1,
    desglose,
    resumen: premiado ? desglose.map((d) => d.concepto).join(' + ') : 'Sin premio en este sorteo',
    aciertosPrincipales,
    aciertosExtra: [],
    aciertoReintegro,
    aciertoComplementario,
  };
}

const EMIL_CATEGORIES: Array<{
  nums: number;
  stars: number;
  cat: number;
  label: string;
  patterns: RegExp[];
}> = [
  {nums: 5, stars: 2, cat: 1, label: '1ª Categoría (5 + 2 estrellas)', patterns: [/5\s*\+\s*2/i, /^1ª/i]},
  {nums: 5, stars: 1, cat: 2, label: '2ª Categoría (5 + 1 estrella)', patterns: [/5\s*\+\s*1/i, /^2ª/i]},
  {nums: 5, stars: 0, cat: 3, label: '3ª Categoría (5 + 0 estrellas)', patterns: [/5\s*\+\s*0/i, /^3ª/i]},
  {nums: 4, stars: 2, cat: 4, label: '4ª Categoría (4 + 2 estrellas)', patterns: [/4\s*\+\s*2/i, /^4ª/i]},
  {nums: 4, stars: 1, cat: 5, label: '5ª Categoría (4 + 1 estrella)', patterns: [/4\s*\+\s*1/i, /^5ª/i]},
  {nums: 3, stars: 2, cat: 6, label: '6ª Categoría (3 + 2 estrellas)', patterns: [/3\s*\+\s*2/i, /^6ª/i]},
  {nums: 4, stars: 0, cat: 7, label: '7ª Categoría (4 + 0 estrellas)', patterns: [/4\s*\+\s*0/i, /^7ª/i]},
  {nums: 2, stars: 2, cat: 8, label: '8ª Categoría (2 + 2 estrellas)', patterns: [/2\s*\+\s*2/i, /^8ª/i]},
  {nums: 3, stars: 1, cat: 9, label: '9ª Categoría (3 + 1 estrella)', patterns: [/3\s*\+\s*1/i, /^9ª/i]},
  {nums: 3, stars: 0, cat: 10, label: '10ª Categoría (3 + 0 estrellas)', patterns: [/3\s*\+\s*0/i, /^10ª/i]},
  {nums: 1, stars: 2, cat: 11, label: '11ª Categoría (1 + 2 estrellas)', patterns: [/1\s*\+\s*2/i, /^11ª/i]},
  {nums: 2, stars: 1, cat: 12, label: '12ª Categoría (2 + 1 estrella)', patterns: [/2\s*\+\s*1/i, /^12ª/i]},
  {nums: 2, stars: 0, cat: 13, label: '13ª Categoría (2 + 0 estrellas)', patterns: [/2\s*\+\s*0/i, /^13ª/i]},
];

export function checkEMIL(jugada: JugadaEMIL, sorteo: SorteoCombinacion): PrizeResult {
  const aciertosPrincipales = jugada.numeros.filter((n) => sorteo.numeros.includes(n));
  const drawStars = sorteo.estrellas ?? [];
  const aciertosExtra = jugada.estrellas.filter((s) => drawStars.includes(s));
  const hits = aciertosPrincipales.length;
  const starHits = aciertosExtra.length;

  const desglose: PrizeConcept[] = [];
  const matchedCat = EMIL_CATEGORIES.find((c) => c.nums === hits && c.stars === starHits);

  if (matchedCat) {
    const byCat = sorteo.escrutinio.find((e) => e.categoria === matchedCat.cat)?.premio ?? 0;
    const premio =
      byCat > 0
        ? byCat
        : findEscrutinioPrize(sorteo.escrutinio, matchedCat.patterns, matchedCat.cat === 1 ? sorteo.bote ?? 0 : 0);
    desglose.push({
      concepto: matchedCat.label,
      importe: premio,
      categoria: `${matchedCat.cat}ª`,
    });
  }

  let aciertoMillon = false;
  if (jugada.elMillon && sorteo.elMillon) {
    const cleanUser = jugada.elMillon.trim().toUpperCase();
    const cleanDraw = sorteo.elMillon.trim().toUpperCase();
    if (cleanUser && cleanUser === cleanDraw) {
      aciertoMillon = true;
      desglose.push({
        concepto: `El Millón (${cleanDraw})`,
        importe: 1000000,
        categoria: 'El Millón',
      });
    }
  }

  const importePorUnidad = roundEuro(desglose.reduce((s, d) => s + d.importe, 0));
  const premiado = desglose.length > 0;

  return {
    premiado,
    importePorUnidad,
    importeTotal: importePorUnidad,
    unidades: 1,
    desglose,
    resumen: premiado ? desglose.map((d) => d.concepto).join(' + ') : 'Sin premio en este sorteo',
    aciertosPrincipales,
    aciertosExtra,
    aciertoReintegro: false,
    aciertoComplementario: false,
    aciertoEspecialTexto: aciertoMillon ? `Código El Millón acertado: ${sorteo.elMillon}` : undefined,
  };
}

export function checkELGR(jugada: JugadaELGR, sorteo: SorteoCombinacion): PrizeResult {
  const aciertosPrincipales = jugada.numeros.filter((n) => sorteo.numeros.includes(n));
  const hits = aciertosPrincipales.length;
  const aciertoClave =
    jugada.clave !== null &&
    sorteo.clave !== null &&
    sorteo.clave !== undefined &&
    jugada.clave === sorteo.clave;

  const desglose: PrizeConcept[] = [];
  const pairs: Array<{nums: number; clave: boolean; cat: number; label: string; patterns: RegExp[]}> = [
    {nums: 5, clave: true, cat: 1, label: '1ª Categoría (5 + Clave)', patterns: [/5\s*\+\s*(c|1)/i, /^1ª/i]},
    {nums: 5, clave: false, cat: 2, label: '2ª Categoría (5 + 0)', patterns: [/5\s*\+\s*0/i, /^2ª/i]},
    {nums: 4, clave: true, cat: 3, label: '3ª Categoría (4 + Clave)', patterns: [/4\s*\+\s*(c|1)/i, /^3ª/i]},
    {nums: 4, clave: false, cat: 4, label: '4ª Categoría (4 + 0)', patterns: [/4\s*\+\s*0/i, /^4ª/i]},
    {nums: 3, clave: true, cat: 5, label: '5ª Categoría (3 + Clave)', patterns: [/3\s*\+\s*(c|1)/i, /^5ª/i]},
    {nums: 3, clave: false, cat: 6, label: '6ª Categoría (3 + 0)', patterns: [/3\s*\+\s*0/i, /^6ª/i]},
    {nums: 2, clave: true, cat: 7, label: '7ª Categoría (2 + Clave)', patterns: [/2\s*\+\s*(c|1)/i, /^7ª/i]},
    {nums: 2, clave: false, cat: 8, label: '8ª Categoría (2 + 0)', patterns: [/2\s*\+\s*0/i, /^8ª/i]},
  ];

  const matched = pairs.find((p) => p.nums === hits && p.clave === aciertoClave);
  if (matched) {
    const byCat = sorteo.escrutinio.find((e) => e.categoria === matched.cat)?.premio ?? 0;
    const premio =
      byCat > 0
        ? byCat
        : findEscrutinioPrize(sorteo.escrutinio, matched.patterns, matched.cat === 1 ? sorteo.bote ?? 0 : 0);
    desglose.push({concepto: matched.label, importe: premio, categoria: `${matched.cat}ª`});
  } else if (aciertoClave && hits <= 1) {
    const premioR = findEscrutinioPrize(sorteo.escrutinio, [/reintegro/i, /0\/1/i, /clave/i], 1.5);
    desglose.push({concepto: 'Reintegro (Clave acertada)', importe: premioR, categoria: 'Reintegro'});
  }

  const importePorUnidad = roundEuro(desglose.reduce((s, d) => s + d.importe, 0));
  const premiado = desglose.length > 0;

  return {
    premiado,
    importePorUnidad,
    importeTotal: importePorUnidad,
    unidades: 1,
    desglose,
    resumen: premiado ? desglose.map((d) => d.concepto).join(' + ') : 'Sin premio en este sorteo',
    aciertosPrincipales,
    aciertosExtra: aciertoClave && jugada.clave !== null ? [jugada.clave] : [],
    aciertoReintegro: aciertoClave,
    aciertoComplementario: false,
  };
}

export function checkEDMS(jugada: JugadaEDMS, sorteo: SorteoCombinacion): PrizeResult {
  const aciertosPrincipales = jugada.numeros.filter((n) => sorteo.numeros.includes(n));
  const hits = aciertosPrincipales.length;
  const aciertoSueno =
    jugada.sueno !== null &&
    sorteo.sueno !== null &&
    sorteo.sueno !== undefined &&
    jugada.sueno === sorteo.sueno;

  const desglose: PrizeConcept[] = [];
  let esPremioEspecialMensual = false;
  let aciertoEspecialTexto: string | undefined;

  if (hits === 6 && aciertoSueno) {
    const premio = findEscrutinioPrize(sorteo.escrutinio, [/^1ª/i, /^1\s*\(/i, /6\s*\+\s*(s|1)/i], 20000);
    desglose.push({
      concepto: '1ª Categoría (6 + Sueño · 20.000 €/mes durante 30 años)',
      importe: premio,
      categoria: '1ª',
    });
    esPremioEspecialMensual = true;
    aciertoEspecialTexto = 'Premio vitalicio de 20.000 €/mes durante 30 años';
  } else if (hits === 6) {
    const premio = findEscrutinioPrize(sorteo.escrutinio, [/^2ª/i, /^2\s*\(/i, /6\s*\+\s*0/i], 2000);
    desglose.push({
      concepto: '2ª Categoría (6 aciertos · 2.000 €/mes durante 5 años)',
      importe: premio,
      categoria: '2ª',
    });
    esPremioEspecialMensual = true;
    aciertoEspecialTexto = 'Premio de 2.000 €/mes durante 5 años';
  } else if (hits === 5) {
    const premio = findEscrutinioPrize(sorteo.escrutinio, [/^3ª/i, /^3\s*\(/i, /5\s*\+/i]);
    desglose.push({concepto: '3ª Categoría (5 aciertos)', importe: premio, categoria: '3ª'});
  } else if (hits === 4) {
    const premio = findEscrutinioPrize(sorteo.escrutinio, [/^4ª/i, /^4\s*\(/i, /4\s*\+/i]);
    desglose.push({concepto: '4ª Categoría (4 aciertos)', importe: premio, categoria: '4ª'});
  } else if (hits === 3) {
    const premio = findEscrutinioPrize(sorteo.escrutinio, [/^5ª/i, /^5\s*\(/i, /3\s*\+/i]);
    desglose.push({concepto: '5ª Categoría (3 aciertos)', importe: premio, categoria: '5ª'});
  } else if (hits === 2) {
    const premio = findEscrutinioPrize(sorteo.escrutinio, [/^6ª/i, /^6\s*\(/i, /2\s*\+/i], 2.5);
    desglose.push({concepto: '6ª Categoría (2 aciertos)', importe: premio, categoria: '6ª'});
  }

  const importePorUnidad = roundEuro(desglose.reduce((s, d) => s + d.importe, 0));
  const premiado = desglose.length > 0;

  return {
    premiado,
    importePorUnidad,
    importeTotal: importePorUnidad,
    unidades: 1,
    desglose,
    resumen: premiado ? desglose.map((d) => d.concepto).join(' + ') : 'Sin premio en este sorteo',
    aciertosPrincipales,
    aciertosExtra: aciertoSueno && jugada.sueno !== null ? [jugada.sueno] : [],
    aciertoReintegro: false,
    aciertoComplementario: false,
    aciertoEspecialTexto,
    esPremioEspecialMensual,
  };
}

export function checkPrize(
  jugada: Jugada,
  sorteo: SorteoLNAC | SorteoCombinacion,
): PrizeResult {
  switch (jugada.gameId) {
    case 'LNAC':
      return checkLNAC(jugada, sorteo as SorteoLNAC);
    case 'LAPR':
      return checkLAPR(jugada, sorteo as SorteoCombinacion);
    case 'BONO':
      return checkBONO(jugada, sorteo as SorteoCombinacion);
    case 'EMIL':
      return checkEMIL(jugada, sorteo as SorteoCombinacion);
    case 'ELGR':
      return checkELGR(jugada, sorteo as SorteoCombinacion);
    case 'EDMS':
      return checkEDMS(jugada, sorteo as SorteoCombinacion);
  }
}

function roundEuro(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatEuros(amount: number): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
