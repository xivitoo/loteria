import type {GameId, Jugada, SavedTicket} from '../types/loteria.ts';

const SAVED_TICKETS_KEY = 'xiviot_loteria_mis_boletos_v1';

export function loadSavedTickets(): SavedTicket[] {
  try {
    const raw = localStorage.getItem(SAVED_TICKETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidSavedTicket);
  } catch {
    return [];
  }
}

export function persistSavedTickets(tickets: SavedTicket[]): void {
  try {
    localStorage.setItem(SAVED_TICKETS_KEY, JSON.stringify(tickets));
  } catch {
    // Ignorar error de almacenamiento
  }
}

export function isValidSavedTicket(item: unknown): item is SavedTicket {
  if (!item || typeof item !== 'object') return false;
  const t = item as SavedTicket;
  return (
    typeof t.id === 'string' &&
    typeof t.alias === 'string' &&
    typeof t.gameId === 'string' &&
    Boolean(t.jugada) &&
    typeof t.jugada === 'object'
  );
}

export function addSavedTicket(alias: string, jugada: Jugada): SavedTicket[] {
  const existing = loadSavedTickets();
  const next: SavedTicket = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    alias: alias.trim() || defaultTicketAlias(jugada.gameId),
    gameId: jugada.gameId,
    jugada,
    createdAt: new Date().toISOString(),
  };
  const updated = [next, ...existing];
  persistSavedTickets(updated);
  return updated;
}

export function updateSavedTicketAlias(id: string, newAlias: string): SavedTicket[] {
  const existing = loadSavedTickets();
  const updated = existing.map((t) =>
    t.id === id ? {...t, alias: newAlias.trim() || t.alias} : t,
  );
  persistSavedTickets(updated);
  return updated;
}

export function deleteSavedTicket(id: string): SavedTicket[] {
  const existing = loadSavedTickets();
  const updated = existing.filter((t) => t.id !== id);
  persistSavedTickets(updated);
  return updated;
}

export function exportTicketsJson(tickets: SavedTicket[]): void {
  const payload = JSON.stringify(
    {
      app: 'Lotería by XivIoT',
      exportedAt: new Date().toISOString(),
      tickets,
    },
    null,
    2,
  );
  const blob = new Blob([payload], {type: 'application/json;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `mis-boletos-xiviot-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function parseImportedTicketsJson(rawJson: string): SavedTicket[] {
  const parsed = JSON.parse(rawJson) as unknown;
  const candidateList = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as {tickets?: unknown}).tickets)
      ? (parsed as {tickets: unknown[]}).tickets
      : null;

  if (!candidateList) {
    throw new Error('El archivo JSON no contiene una lista válida de boletos.');
  }

  const valid = candidateList.filter(isValidSavedTicket);
  if (valid.length === 0 && candidateList.length > 0) {
    throw new Error('Ninguno de los registros tiene un formato de boleto compatible.');
  }

  const existing = loadSavedTickets();
  const existingIds = new Set(existing.map((t) => t.id));
  const merged = [...existing];
  for (const ticket of valid) {
    if (!existingIds.has(ticket.id)) {
      merged.unshift(ticket);
      existingIds.add(ticket.id);
    }
  }
  persistSavedTickets(merged);
  return merged;
}

export function formatTicketSummary(jugada: Jugada): string {
  switch (jugada.gameId) {
    case 'LNAC':
      return `${jugada.numero.padStart(5, '0')} · ${jugada.decimos} ${jugada.decimos === 1 ? 'décimo' : 'décimos'}`;
    case 'LAPR':
      return `${jugada.numeros.map((n) => String(n).padStart(2, '0')).join(' - ')}${
        jugada.reintegro !== null ? ` · R(${jugada.reintegro})` : ''
      }${jugada.joker ? ` · Joker ${jugada.joker}` : ''}`;
    case 'BONO':
      return `${jugada.numeros.map((n) => String(n).padStart(2, '0')).join(' - ')}${
        jugada.reintegro !== null ? ` · R(${jugada.reintegro})` : ''
      }`;
    case 'EMIL':
      return `${jugada.numeros.map((n) => String(n).padStart(2, '0')).join(' - ')} · ★ ${jugada.estrellas
        .map((s) => String(s).padStart(2, '0'))
        .join(' ')}${jugada.elMillon ? ` · ${jugada.elMillon}` : ''}`;
    case 'ELGR':
      return `${jugada.numeros.map((n) => String(n).padStart(2, '0')).join(' - ')}${
        jugada.clave !== null ? ` · Clave ${jugada.clave}` : ''
      }`;
    case 'EDMS':
      return `${jugada.numeros.map((n) => String(n).padStart(2, '0')).join(' - ')}${
        jugada.sueno !== null ? ` · Sueño ${jugada.sueno}` : ''
      }`;
  }
}

function defaultTicketAlias(gameId: GameId): string {
  const names: Record<GameId, string> = {
    LNAC: 'Décimo Nacional',
    LAPR: 'Mi Primitiva',
    BONO: 'Mi Bonoloto',
    EMIL: 'Mi Euromillones',
    ELGR: 'Mi Gordo',
    EDMS: 'Mi EuroDreams',
  };
  return names[gameId];
}
