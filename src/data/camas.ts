/**
 * Camas por tabla de cada válvula (cuaderno de campo, dic 2026).
 * "valve" lleva la letra de la variedad cuando se conoce; si solo trae el
 * número (p. ej. "3"), las tablas son compartidas por las variedades de esa
 * válvula (3B y 3V) hasta que se defina cuál es cuál.
 * "tables" = número de camas de la tabla A, B, C…
 */
export interface ValveBeds {
  zone: string;
  valve: string;
  sector?: string;
  tables: number[];
}

export const CAMAS_POR_TABLA: ValveBeds[] = [
  { zone: 'A', valve: '1B', tables: [23, 23, 16, 8] },
  { zone: 'A', valve: '2L', tables: [16, 15, 15] },
  { zone: 'A', valve: '3', tables: [16, 17, 13] },
  { zone: 'A', valve: '4', tables: [29, 16] },
  { zone: 'A', valve: '5', tables: [16, 16, 12] },
  { zone: 'A', valve: '6', tables: [13, 19, 21] },
  { zone: 'B', valve: '7L', tables: [21, 15, 12] },
  { zone: 'B', valve: '8', tables: [14, 16] },
  { zone: 'B', valve: '9B', tables: [23] },
  { zone: 'B', valve: '10B', tables: [25] },
  { zone: 'B', valve: '11', tables: [14, 24] },
  { zone: 'C', valve: '12B', tables: [45] },
  { zone: 'C', valve: '13B', tables: [46] },
  { zone: 'C', valve: '14L', tables: [23] },
  { zone: 'C', valve: '15', tables: [28] },
  { zone: 'C', valve: '16B', tables: [27] },
  { zone: 'D', valve: '17B', tables: [51] },
  { zone: 'D', valve: '18B', tables: [9, 14, 14] },
  { zone: 'D', valve: '18L', tables: [36, 26] },
  { zone: 'D', valve: '19B', tables: [14, 19] },
  { zone: 'E', valve: '20', tables: [44, 40] },
  { zone: 'E', valve: '21', tables: [14, 14] },
  { zone: 'E', valve: '21E', sector: 'Verticales', tables: [16, 16] },
  { zone: 'E', valve: '22E', tables: [14, 18] },
];

/** Letra de la tabla: 0 → "A". */
export const tableLetter = (index: number) => String.fromCharCode(65 + index);

/** Bloques de camas que corresponden a un código de válvula de la app (3B → bloque "3"). */
export function bedsForValve(code: string): ValveBeds[] {
  const c = code.trim().toUpperCase();
  const num = c.replace(/[A-Z]+$/, '');
  return CAMAS_POR_TABLA.filter((b) => b.valve === c || b.valve === num);
}

export function bedsInZone(zone: string): { tables: number; beds: number } {
  const list = CAMAS_POR_TABLA.filter((b) => b.zone === zone);
  return {
    tables: list.reduce((acc, b) => acc + b.tables.length, 0),
    beds: list.reduce((acc, b) => acc + b.tables.reduce((x, y) => x + y, 0), 0),
  };
}
