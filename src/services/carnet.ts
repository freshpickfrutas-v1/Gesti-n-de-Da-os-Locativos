/**
 * Carnet del trabajador: QR personal + cédula.
 *
 * - El QR NO lleva la cédula: lleva una versión y una clave aleatoria.
 * - Para entrar se necesitan las dos cosas: escanear el carnet y escribir la cédula.
 * - La clave no se guarda en Firestore; si se pierde el carnet se emite uno
 *   nuevo (nueva versión) y el anterior queda inactivo.
 */

const TOKEN_ALPHABET =
  'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
const TOKEN_LENGTH = 22;

export interface CarnetQr {
  version: number;
  token: string;
}

/** Lo que se necesita para imprimir un carnet recién emitido. */
export interface IssuedCarnet {
  uid: string;
  name: string;
  cedula: string;
  area: string;
  hireDate: string;
  version: number;
  qrPayload: string;
}

export function generateCarnetToken(): string {
  const bytes = new Uint8Array(TOKEN_LENGTH);
  crypto.getRandomValues(bytes);
  let out = '';
  for (const b of bytes) out += TOKEN_ALPHABET[b % TOKEN_ALPHABET.length];
  return out;
}

export function buildCarnetQrPayload(version: number, token: string): string {
  return `AFC:CARNET:${version}:${token}`;
}

export function parseCarnetQr(raw: string): CarnetQr | null {
  const m = (raw || '').trim().match(/^AFC:CARNET:(\d{1,3}):([A-Za-z0-9]{16,40})$/);
  if (!m) return null;
  const version = Number(m[1]);
  if (!Number.isInteger(version) || version < 1) return null;
  return { version, token: m[2] };
}

/** Deja solo los dígitos. Devuelve null si no parece una cédula. */
export function normalizeCedula(input: string): string | null {
  const digits = String(input ?? '').replace(/\D/g, '');
  return /^\d{5,12}$/.test(digits) ? digits : null;
}

/** Un código que es una cédula no debe mostrarse fuera del panel Admin. */
export function isCedulaCode(code: string | undefined | null): boolean {
  return /^\d{5,12}$/.test(String(code ?? '').trim());
}

/** Código apto para listados compartidos (nunca una cédula). */
export function publicEmployeeCode(code: string | undefined | null): string | undefined {
  const clean = String(code ?? '').trim();
  if (!clean || isCedulaCode(clean)) return undefined;
  return clean;
}

export function formatCedula(cedula: string): string {
  return cedula.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Correo interno de la cuenta. Usa un resumen de la cédula para que el número
 * no quede escrito en el correo de Firebase Authentication.
 */
export async function carnetAuthEmail(cedula: string, version: number): Promise<string> {
  const hash = await sha256Hex(`afc-carnet:${cedula}`);
  return `op-c${hash.slice(0, 20)}-v${version}@andeanfruit.com`;
}

export function carnetAuthPassword(token: string): string {
  return `AFC-QR-${token}`;
}

/** "2017-05-23" → "23/05/2017" */
export function formatHireDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso || '';
}

// ---------------------------------------------------------------------------
// Importación de la lista de personal (CSV guardado desde Excel)
// ---------------------------------------------------------------------------

export interface StaffImportRow {
  line: number;
  name: string;
  cedula: string;
  hireDate: string;
  area: string;
}

export interface StaffImportResult {
  rows: StaffImportRow[];
  errors: string[];
}

function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === sep) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out.map((c) => c.trim());
}

function normalizeHeader(h: string): string {
  return h
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z]/g, '');
}

/** Acepta 2017-05-23, 2017-05-23 00:00:00, 23/05/2017 o 23-05-2017. */
export function parseHireDate(raw: string): string | null {
  const s = (raw || '').trim();
  let y: number, mo: number, d: number;
  let m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(s);
  if (m) {
    y = +m[1];
    mo = +m[2];
    d = +m[3];
  } else {
    m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/.exec(s);
    if (!m) return null;
    d = +m[1];
    mo = +m[2];
    y = +m[3];
  }
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== mo - 1 ||
    date.getUTCDate() !== d ||
    y < 1950 ||
    y > 2100
  ) {
    return null;
  }
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Lee un CSV con columnas de nombre, cédula, fecha de ingreso y (opcional) área.
 * Encuentra la fila de títulos aunque haya filas de encabezado antes
 * (como en el "Informe de Personal"), y acepta separador ; o ,.
 */
export function parseStaffCsv(text: string, defaultArea: string): StaffImportResult {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  const errors: string[] = [];
  let headerIdx = -1;
  let sep = ';';
  let cols = { name: -1, cedula: -1, date: -1, area: -1 };

  for (let i = 0; i < Math.min(lines.length, 30) && headerIdx < 0; i++) {
    for (const candidate of [';', ',', '\t']) {
      const cells = splitCsvLine(lines[i], candidate).map(normalizeHeader);
      const name = cells.findIndex((c) => c.includes('nombre'));
      const cedula = cells.findIndex(
        (c) => c.includes('cedula') || c.includes('identificacion') || c === 'cc' || c.includes('documento')
      );
      const date = cells.findIndex((c) => c.includes('fecha') && c.includes('ingreso'));
      if (name >= 0 && cedula >= 0 && date >= 0) {
        const area = cells.findIndex(
          (c) => c === 'area' || c.includes('cargo') || c.includes('centrotrabajo') || c.includes('departamento')
        );
        headerIdx = i;
        sep = candidate;
        cols = { name, cedula, date, area };
        break;
      }
    }
  }

  if (headerIdx < 0) {
    return {
      rows: [],
      errors: [
        'No encontré las columnas. El archivo debe tener columnas de Nombre, Cédula (o Identificación) y Fecha de ingreso.',
      ],
    };
  }

  const rows: StaffImportRow[] = [];
  const seen = new Set<string>();
  for (let i = headerIdx + 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const cells = splitCsvLine(lines[i], sep);
    const line = i + 1;
    const name = (cells[cols.name] || '').replace(/\s+/g, ' ').trim();
    const rawCedula = cells[cols.cedula] || '';
    const rawDate = cells[cols.date] || '';
    if (!name && !rawCedula) continue;
    const cedula = normalizeCedula(rawCedula);
    const hireDate = parseHireDate(rawDate);
    if (name.length < 2) {
      errors.push(`Fila ${line}: falta el nombre.`);
      continue;
    }
    if (!cedula) {
      errors.push(`Fila ${line} (${name}): la cédula no es válida.`);
      continue;
    }
    if (!hireDate) {
      errors.push(`Fila ${line} (${name}): la fecha de ingreso no es válida.`);
      continue;
    }
    if (seen.has(cedula)) {
      errors.push(`Fila ${line} (${name}): la cédula está repetida en el archivo.`);
      continue;
    }
    seen.add(cedula);
    const area = cols.area >= 0 ? (cells[cols.area] || '').trim() : '';
    rows.push({
      line,
      name: name.slice(0, 100),
      cedula,
      hireDate,
      area: (area.length >= 2 ? area : defaultArea).slice(0, 120),
    });
  }
  return { rows, errors };
}
