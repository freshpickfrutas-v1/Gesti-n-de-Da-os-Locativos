import React, { useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { ZONE_GROUPS } from '../data/seedData';
import { CAMAS_POR_TABLA, bedsForValve, bedsInZone, tableLetter } from '../data/camas';
import { DamageReport } from '../types';
import { isOpenReport, parseZoneLabel } from './ui/reportMeta';

type Pt = [number, number];

/** Reparte n puntos a lo largo de una línea quebrada. */
function pointsAlong(line: Pt[], n: number): Pt[] {
  const segs = line.slice(1).map((p, i) => Math.hypot(p[0] - line[i][0], p[1] - line[i][1]));
  const total = segs.reduce((a, b) => a + b, 0);
  const out: Pt[] = [];
  for (let k = 0; k < n; k++) {
    let target = n === 1 ? total / 2 : total * (0.04 + (0.92 * k) / (n - 1));
    let i = 0;
    while (i < segs.length - 1 && target > segs[i]) {
      target -= segs[i];
      i++;
    }
    const t = segs[i] ? target / segs[i] : 0;
    out.push([
      line[i][0] + (line[i + 1][0] - line[i][0]) * t,
      line[i][1] + (line[i + 1][1] - line[i][1]) * t,
    ]);
  }
  return out;
}

const poly = (pts: Pt[]) => pts.map((p) => p.join(',')).join(' ');

/**
 * Plano de la finca trazado sobre la vista aérea (sin los galpones vecinos).
 * Cada zona son sus bloques de invernaderos; las válvulas van en orden a lo
 * largo de la línea "path" (posición aproximada, no exacta).
 */
const FARM_ZONES: Record<string, { blocks: Pt[][]; label: Pt; path: Pt[] }> = {
  A: {
    blocks: [[[54, 428], [174, 410], [260, 442], [378, 460], [408, 468], [400, 560], [375, 628], [335, 625], [220, 540], [120, 480]]],
    label: [250, 505],
    path: [[92, 444], [180, 452], [262, 476], [338, 500], [372, 560], [362, 606]],
  },
  B: {
    blocks: [[[167, 322], [293, 327], [398, 370], [378, 458], [260, 440], [174, 408]]],
    label: [280, 372],
    path: [[190, 392], [262, 404], [330, 418], [376, 408]],
  },
  C: {
    blocks: [
      [[263, 200], [300, 188], [350, 222], [396, 256], [446, 330], [438, 384], [410, 378], [372, 340], [330, 298], [290, 250]],
      [[440, 312], [520, 330], [515, 395], [468, 395], [436, 352]],
    ],
    label: [474, 424],
    path: [[296, 232], [350, 280], [404, 334], [462, 350], [500, 372]],
  },
  D: {
    blocks: [
      [[240, 80], [298, 95], [268, 150], [238, 186], [214, 240], [184, 300], [152, 352], [124, 396], [98, 426], [54, 426], [80, 372], [110, 300], [155, 222], [204, 130]],
      [[237, 10], [300, 18], [288, 72], [236, 64]],
    ],
    label: [112, 238],
    path: [[266, 42], [248, 118], [204, 206], [160, 300], [104, 398]],
  },
  E: {
    blocks: [[[314, 62], [362, 92], [420, 140], [480, 186], [560, 258], [548, 345], [506, 332], [452, 296], [402, 262], [350, 222], [304, 160]]],
    label: [506, 168],
    path: [[328, 112], [396, 168], [460, 222], [518, 270], [536, 316]],
  },
};

/** Lagos y vía de acceso, solo como referencia visual. */
const PONDS: Array<{ cx: number; cy: number; rx: number; ry: number }> = [
  { cx: 242, cy: 254, rx: 21, ry: 27 },
  { cx: 292, cy: 284, rx: 14, ry: 15 },
  { cx: 184, cy: 296, rx: 16, ry: 11 },
];
const ROAD: Pt[] = [[392, 645], [404, 596], [424, 524], [448, 468], [474, 426], [520, 356], [560, 300]];

interface ZoneMapProps {
  reports: DamageReport[];
  onOpenReports: (preset: { zone?: string; query?: string }) => void;
}

export const ZoneMap: React.FC<ZoneMapProps> = ({ reports, onOpenReports }) => {
  const [scale, setScale] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);

  const { openByValve, openByValveTable } = useMemo(() => {
    const byValve = new Map<string, number>();
    const byTable = new Map<string, number>();
    for (const r of reports) {
      if (!isOpenReport(r)) continue;
      const { valve } = parseZoneLabel(r.zone);
      if (!valve) continue;
      byValve.set(valve, (byValve.get(valve) || 0) + 1);
      const t = (r.specificLocation || '').match(/Tabla\s+([A-Z])\b/i)?.[1]?.toUpperCase();
      if (t) byTable.set(`${valve}|${t}`, (byTable.get(`${valve}|${t}`) || 0) + 1);
    }
    return { openByValve: byValve, openByValveTable: byTable };
  }, [reports]);

  const totalBeds = CAMAS_POR_TABLA.reduce((acc, b) => acc + b.tables.reduce((x, y) => x + y, 0), 0);
  const totalTables = CAMAS_POR_TABLA.reduce((acc, b) => acc + b.tables.length, 0);

  const valves = ZONE_GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, zone: g.zoneKey })));
  const damaged = valves.filter((v) => openByValve.has(v.valve.toUpperCase())).length;
  const operative = valves.length - damaged;
  const selectedItem = valves.find((v) => v.valve === selected) || null;

  return (
    <div className="bg-white rounded-2xl border border-[#E6E1D6] p-3 sm:p-4 flex flex-col">
      <div className="relative flex-1 overflow-auto rounded-xl">
        <div style={{ width: `${scale * 100}%` }} className="min-w-full transition-[width] duration-200">
          <svg
            viewBox="40 0 535 648"
            className={`w-full h-auto block mx-auto ${scale === 1 ? 'max-h-[560px]' : ''}`}
            role="img"
            aria-label="Plano de la finca con zonas y válvulas"
          >
            <defs>
              <pattern id="afc-surcos" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-36)">
                <rect width="7" height="7" fill="#DCE8CF" />
                <line x1="0" y1="0" x2="0" y2="7" stroke="#C6D9B3" strokeWidth="2" />
              </pattern>
            </defs>
            <rect x="40" y="0" width="535" height="648" rx="14" fill="#F1EEE4" />
            <polyline points={poly(ROAD)} fill="none" stroke="#E2D9C3" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
            {PONDS.map((p, i) => (
              <ellipse key={i} cx={p.cx} cy={p.cy} rx={p.rx} ry={p.ry} fill="#BFD7E6" stroke="#A9C7DA" />
            ))}
            {ZONE_GROUPS.map((g) => {
              const zone = FARM_ZONES[g.zoneKey];
              if (!zone) return null;
              const zoneOpen = g.items.reduce((acc, i) => acc + (openByValve.get(i.valve.toUpperCase()) || 0), 0);
              return (
                <g key={`b-${g.zoneKey}`} className="cursor-pointer" onClick={() => onOpenReports({ zone: g.zoneKey })}>
                  {zone.blocks.map((b, i) => (
                    <polygon
                      key={i}
                      points={poly(b)}
                      fill="url(#afc-surcos)"
                      stroke="#FFFFFF"
                      strokeWidth={3}
                      strokeLinejoin="round"
                      className="hover:opacity-85 transition-opacity"
                    />
                  ))}
                  <title>{`Zona ${g.zoneKey}: ${g.items.length} válvulas · ${bedsInZone(g.zoneKey).tables} tablas · ${bedsInZone(g.zoneKey).beds} camas · ${zoneOpen} daño(s) abiertos`}</title>
                </g>
              );
            })}
            {ZONE_GROUPS.map((g) => {
              const zone = FARM_ZONES[g.zoneKey];
              if (!zone) return null;
              const pts = pointsAlong(zone.path, g.items.length);
              return (
                <g key={`v-${g.zoneKey}`}>
                  <polyline points={poly(pts)} fill="none" stroke="#FFFFFF" strokeWidth={2} strokeDasharray="5 5" pointerEvents="none" />
                  <text
                    x={zone.label[0]}
                    y={zone.label[1]}
                    textAnchor="middle"
                    className="fill-[#1F3A24] font-extrabold"
                    style={{ fontSize: 22, paintOrder: 'stroke', stroke: '#FFFFFF', strokeWidth: 5, strokeLinejoin: 'round' }}
                    pointerEvents="none"
                  >
                    {g.zoneLabel}
                  </text>
                  {g.items.map((item, i) => {
                    const open = openByValve.get(item.valve.toUpperCase()) || 0;
                    const isSel = selected === item.valve;
                    return (
                      <g key={item.valve} className="cursor-pointer" onClick={() => setSelected(isSel ? null : item.valve)}>
                        <circle cx={pts[i][0]} cy={pts[i][1]} r={isSel ? 12 : 9.5} fill="#FFFFFF" />
                        <circle cx={pts[i][0]} cy={pts[i][1]} r={isSel ? 9.5 : 7.5} fill={open ? '#E07A2E' : '#2F8F3A'} />
                        <title>{`Válvula ${item.valve} · ${item.variety}${open ? ` · ${open} daño(s) abierto(s)` : ' · operativa'}`}</title>
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </svg>
        </div>
        <div className="absolute top-2 right-2 flex flex-col gap-1.5">
          <button
            type="button"
            aria-label="Acercar"
            onClick={() => setScale((s) => Math.min(2, +(s + 0.25).toFixed(2)))}
            className="w-8 h-8 rounded-lg bg-white border border-[#E6E1D6] shadow-xs flex items-center justify-center text-slate-700 hover:bg-[#F4F1EA] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Alejar"
            onClick={() => setScale((s) => Math.max(1, +(s - 0.25).toFixed(2)))}
            className="w-8 h-8 rounded-lg bg-white border border-[#E6E1D6] shadow-xs flex items-center justify-center text-slate-700 hover:bg-[#F4F1EA] cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {selectedItem ? (
        <div className="mt-3 px-3 py-2.5 rounded-xl bg-[#F4F1EA] text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-[#1F3A24]">
              Zona {selectedItem.zone} · Válvula {selectedItem.valve} · {selectedItem.variety}
              <span className="font-semibold text-slate-600">
                {' — '}
                {openByValve.get(selectedItem.valve.toUpperCase())
                  ? `${openByValve.get(selectedItem.valve.toUpperCase())} daño(s) abierto(s)`
                  : 'sin daños abiertos'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => onOpenReports({ zone: selectedItem.zone, query: selectedItem.valve })}
              className="font-bold text-[#2E6A35] hover:underline cursor-pointer"
            >
              Ver reportes →
            </button>
          </div>
          {bedsForValve(selectedItem.valve).map((b) => {
            const shared = !/[A-Z]$/.test(b.valve);
            const total = b.tables.reduce((x, y) => x + y, 0);
            return (
              <div key={`${b.valve}-${b.sector || ''}`} className="space-y-1">
                <p className="text-[11px] text-slate-600">
                  {b.sector ? `${b.sector} · ` : ''}
                  {b.tables.length} tabla{b.tables.length === 1 ? '' : 's'} · {total} camas
                  {shared ? ` · compartidas por las variedades de la válvula ${b.valve} (variedad por definir)` : ''}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {b.tables.map((n, idx) => {
                    const letter = tableLetter(idx);
                    const dmg = openByValveTable.get(`${selectedItem.valve.toUpperCase()}|${letter}`) || 0;
                    return (
                      <span
                        key={letter}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold ${
                          dmg ? 'bg-[#FDF1E8] border-[#F3C9AE] text-[#B4471A]' : 'bg-white border-[#E6E1D6] text-[#1F3A24]'
                        }`}
                      >
                        Tabla {letter} · {n} camas{dmg ? ` · ${dmg} daño${dmg === 1 ? '' : 's'}` : ''}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {bedsForValve(selectedItem.valve).length === 0 && (
            <p className="text-[11px] text-slate-500">Sin camas registradas para esta válvula.</p>
          )}
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
          <span className="font-bold text-[#1F3A24]">Válvulas</span>
          <span className="w-px h-3.5 bg-[#E6E1D6]" aria-hidden />
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#2F8F3A]" /> Operativa ({operative})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#E07A2E]" /> Con daño ({damaged})
          </span>
          <span className="text-[11px] text-slate-500">
            · {totalTables} tablas · {totalBeds} camas
          </span>
          <span className="text-[11px] text-slate-400 ml-auto">Toca una válvula para ver sus tablas y camas</span>
        </div>
      )}
    </div>
  );
};
