import React, { useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { ZONE_GROUPS } from '../data/seedData';
import { CAMAS_POR_TABLA, bedsForValve, bedsInZone, tableLetter } from '../data/camas';
import { MAP_PONDS, MAP_ROAD, MapPt, VALVE_AREAS, ValveArea, ZONE_BADGES, ZONE_TINTS } from '../data/mapaFinca';
import { DamageReport } from '../types';
import { isOpenReport, parseZoneLabel } from './ui/reportMeta';

const poly = (pts: MapPt[]) => pts.map((p) => p.join(',')).join(' ');

const CHIP_H = 14;
const CHIP_GAP = 3;
const chipWidth = (code: string) => 9 + code.length * 6.4;

/** Ubica las etiquetas de las variedades (3B, 3V…) dentro del área de su válvula. */
function layoutChips(area: ValveArea, codes: string[]) {
  const [ax, ay] = area.anchor;
  if (area.stack === 'column') {
    const total = codes.length * CHIP_H + (codes.length - 1) * CHIP_GAP;
    return codes.map((code, i) => {
      const w = chipWidth(code);
      return { code, w, x: ax - w / 2, y: ay - total / 2 + i * (CHIP_H + CHIP_GAP) };
    });
  }
  const widths = codes.map(chipWidth);
  const total = widths.reduce((a, b) => a + b, 0) + (codes.length - 1) * CHIP_GAP;
  let x = ax - total / 2;
  return codes.map((code, i) => {
    const out = { code, w: widths[i], x, y: ay - CHIP_H / 2 };
    x += widths[i] + CHIP_GAP;
    return out;
  });
}

const valveNumber = (code: string) => parseInt(code, 10);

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
  const codesByNumber = useMemo(() => {
    const m = new Map<number, string[]>();
    for (const g of ZONE_GROUPS) {
      for (const i of g.items) {
        const n = valveNumber(i.valve);
        m.set(n, [...(m.get(n) || []), i.valve]);
      }
    }
    return m;
  }, []);

  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] p-3 sm:p-4 flex flex-col">
      <div className="relative flex-1 overflow-auto rounded-xl">
        <div style={{ width: `${scale * 100}%` }} className="min-w-full transition-[width] duration-200">
          <svg
            viewBox="40 0 535 648"
            className={`w-full h-auto block mx-auto ${scale === 1 ? 'max-h-[560px]' : ''}`}
            role="img"
            aria-label="Plano de la finca con las áreas de las 22 válvulas"
          >
            <defs>
              <pattern id="afc-surcos" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-36)">
                <rect width="6" height="6" fill="#EEF2F7" />
                <line x1="0" y1="0" x2="0" y2="6" stroke="#DCE3EE" strokeWidth="2" />
              </pattern>
            </defs>
            <rect x="40" y="0" width="535" height="648" rx="14" fill="#F1F5F9" />
            <polyline points={poly(MAP_ROAD)} fill="none" stroke="#E2E8F0" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
            {MAP_PONDS.map((p, i) => (
              <ellipse key={i} cx={p.cx} cy={p.cy} rx={p.rx} ry={p.ry} fill="#BFD7E6" stroke="#A9C7DA" />
            ))}
            {VALVE_AREAS.map((area) => {
              const codes = codesByNumber.get(area.number) || [];
              const open = codes.reduce((acc, c) => acc + (openByValve.get(c.toUpperCase()) || 0), 0);
              const isSel = selected !== null && valveNumber(selected) === area.number;
              return (
                <g
                  key={`a-${area.number}`}
                  className="cursor-pointer"
                  onClick={() => setSelected(isSel ? null : codes[0] || null)}
                >
                  <polygon points={poly(area.outline)} fill="url(#afc-surcos)" />
                  <polygon
                    points={poly(area.outline)}
                    fill={ZONE_TINTS[area.zone]}
                    fillOpacity={isSel ? 0.5 : 0.32}
                    stroke={isSel ? '#192563' : '#FFFFFF'}
                    strokeWidth={isSel ? 2.5 : 2}
                    strokeLinejoin="round"
                    className="hover:opacity-80 transition-opacity"
                  />
                  <title>{`Zona ${area.zone} · Válvula ${area.number} (${codes.join(', ')})${open ? ` · ${open} daño(s) abierto(s)` : ' · sin daños abiertos'}`}</title>
                </g>
              );
            })}
            {VALVE_AREAS.map((area) =>
              layoutChips(area, codesByNumber.get(area.number) || []).map((chip) => {
                const open = openByValve.get(chip.code.toUpperCase()) || 0;
                const isSel = selected === chip.code;
                const item = valves.find((v) => v.valve === chip.code);
                return (
                  <g
                    key={chip.code}
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelected(isSel ? null : chip.code);
                    }}
                  >
                    <rect
                      x={chip.x}
                      y={chip.y}
                      width={chip.w}
                      height={CHIP_H}
                      rx={7}
                      fill={open ? '#E07A2E' : '#46922B'}
                      stroke={isSel ? '#192563' : '#FFFFFF'}
                      strokeWidth={isSel ? 2 : 1.5}
                    />
                    <text
                      x={chip.x + chip.w / 2}
                      y={chip.y + CHIP_H / 2 + 3.6}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      style={{ fontSize: 10, fontWeight: 800 }}
                      pointerEvents="none"
                    >
                      {chip.code}
                    </text>
                    <title>{`Válvula ${chip.code}${item ? ` · ${item.variety}` : ''}${open ? ` · ${open} daño(s) abierto(s)` : ' · operativa'}`}</title>
                  </g>
                );
              })
            )}
            {ZONE_GROUPS.map((g) => {
              const badge = ZONE_BADGES[g.zoneKey as ValveArea['zone']];
              if (!badge) return null;
              const zoneOpen = g.items.reduce((acc, i) => acc + (openByValve.get(i.valve.toUpperCase()) || 0), 0);
              const stats = bedsInZone(g.zoneKey);
              return (
                <g key={`z-${g.zoneKey}`} className="cursor-pointer" onClick={() => onOpenReports({ zone: g.zoneKey })}>
                  <rect x={badge[0] - 27} y={badge[1] - 10} width={54} height={20} rx={10} fill={ZONE_TINTS[g.zoneKey as ValveArea['zone']]} stroke="#FFFFFF" strokeWidth={2} />
                  <text x={badge[0]} y={badge[1] + 4} textAnchor="middle" fill="#FFFFFF" style={{ fontSize: 11.5, fontWeight: 800 }} pointerEvents="none">
                    {g.zoneLabel}
                  </text>
                  <title>{`${g.zoneLabel}: ${g.items.length} válvulas · ${stats.tables} tablas · ${stats.beds} camas · ${zoneOpen} daño(s) abiertos. Toca para ver sus reportes.`}</title>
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
            className="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] shadow-xs flex items-center justify-center text-slate-700 hover:bg-[#F5F7FB] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Alejar"
            onClick={() => setScale((s) => Math.max(1, +(s - 0.25).toFixed(2)))}
            className="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] shadow-xs flex items-center justify-center text-slate-700 hover:bg-[#F5F7FB] cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {selectedItem ? (
        <div className="mt-3 px-3 py-2.5 rounded-xl bg-[#F5F7FB] text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-[#192563]">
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
              className="font-bold text-[#213182] hover:underline cursor-pointer"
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
                          dmg ? 'bg-[#FDF1E8] border-[#F3C9AE] text-[#B4471A]' : 'bg-white border-[#E2E8F0] text-[#192563]'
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
          <span className="font-bold text-[#192563]">Válvulas</span>
          <span className="w-px h-3.5 bg-[#E2E8F0]" aria-hidden />
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#46922B]" /> Operativa ({operative})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#E07A2E]" /> Con daño ({damaged})
          </span>
          <span className="text-[11px] text-slate-500">
            · {totalTables} tablas · {totalBeds} camas
          </span>
          <span className="text-[11px] text-slate-400 ml-auto">Toca una válvula para ver sus tablas y camas · toca la zona para ver sus reportes</span>
        </div>
      )}
    </div>
  );
};
