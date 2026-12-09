export type GameId = 'LNAC' | 'LAPR' | 'BONO' | 'EMIL' | 'ELGR' | 'EDMS';

export interface EscrutinioItem {
  categoria: number;
  tipo: string;
  ganadores: number;
  premio: number;
}

export interface LiteralPremioLNAC {
  tipo: string;
  numero?: string;
  premio: number;
}

export interface SorteoLNAC {
  id_sorteo: string;
  fecha_sorteo: string;
  dia_semana?: string;
  titulo?: string;
  precioDecimo?: number;
  primerPremio: string;
  segundoPremio: string;
  tercerPremio?: string;
  cuartosPremios: string[];
  quintosPremios: string[];
  pedrea: string[];
  extraccionesDeCuatroCifras: string[];
  extraccionesDeTresCifras: string[];
  extraccionesDeDosCifras: string[];
  reintegros: string[];
  escrutinio: EscrutinioItem[];
  literalPremios?: LiteralPremioLNAC[];
}

export interface SorteoCombinacion {
  id_sorteo: string;
  fecha_sorteo: string;
  dia_semana?: string;
  bote?: number;
  numeros: number[];
  complementario?: number | null;
  reintegro?: number | null;
  estrellas?: number[];
  clave?: number | null;
  sueno?: number | null;
  joker?: string | null;
  elMillon?: string | null;
  escrutinio: EscrutinioItem[];
}

export interface ResultadosDataset {
  ultimaActualizacion: string;
  LNAC: SorteoLNAC[];
  LAPR: SorteoCombinacion[];
  BONO: SorteoCombinacion[];
  EMIL: SorteoCombinacion[];
  ELGR: SorteoCombinacion[];
  EDMS: SorteoCombinacion[];
}

export interface JugadaLNAC {
  gameId: 'LNAC';
  numero: string;
  decimos: number;
}

export interface JugadaLAPR {
  gameId: 'LAPR';
  numeros: number[];
  reintegro: number | null;
  joker?: string;
}

export interface JugadaBONO {
  gameId: 'BONO';
  numeros: number[];
  reintegro: number | null;
}

export interface JugadaEMIL {
  gameId: 'EMIL';
  numeros: number[];
  estrellas: number[];
  elMillon?: string;
}

export interface JugadaELGR {
  gameId: 'ELGR';
  numeros: number[];
  clave: number | null;
}

export interface JugadaEDMS {
  gameId: 'EDMS';
  numeros: number[];
  sueno: number | null;
}

export type Jugada =
  | JugadaLNAC
  | JugadaLAPR
  | JugadaBONO
  | JugadaEMIL
  | JugadaELGR
  | JugadaEDMS;

export interface PrizeConcept {
  concepto: string;
  importe: number;
  categoria?: string;
}

export interface PrizeResult {
  premiado: boolean;
  importePorUnidad: number;
  importeTotal: number;
  unidades: number;
  desglose: PrizeConcept[];
  resumen: string;
  aciertosPrincipales: number[];
  aciertosExtra: number[];
  aciertoReintegro: boolean;
  aciertoComplementario: boolean;
  aciertoEspecialTexto?: string;
  esPremioEspecialMensual?: boolean;
}

export interface SavedTicket {
  id: string;
  alias: string;
  gameId: GameId;
  jugada: Jugada;
  createdAt: string;
}

export interface GameConfig {
  id: GameId;
  name: string;
  shortName: string;
  schedule: string;
  description: string;
}
