import React, { useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { ZONE_GROUPS } from '../data/seedData';
import { DamageReport } from '../types';
import { isOpenReport, parseZoneLabel } from './ui/reportMeta';

type Pt = [number, number];

/** Contorno suave (Catmull-Rom cerrado → curvas Bézier) a partir de puntos. */
function smoothClosedPath(points: Pt[]): string {
  const n = points.length;
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${p2[0]} ${p2[1]}`;
  }
  return `${d} Z`;
}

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

/** Plano esquemático de la finca (no está a escala). */
const ZONE_SHAPES: Record<string, { outline: Pt[]; label: Pt; path: Pt[] }> = {
  A: {
    outline: [[30, 44], [118, 20], [204, 30], [224, 70], [196, 104], [124, 120], [54, 136], [22, 96]],
    label: [92, 58],
    path: [[48, 108], [100, 92], [150, 100], [204, 72]],
  },
  B: {
    outline: [[242, 44], [330, 22], [420, 40], [442, 108], [404, 148], [330, 126], [272, 112], [234, 80]],
    label: [338, 56],
    path: [[258, 94], [310, 98], [362, 104], [420, 122]],
  },
  C: {
    outline: [[124, 140], [196, 118], [266, 122], [336, 142], [362, 178], [302, 206], [222, 214], [152, 200], [112, 172]],
    label: [238, 150],
    path: [[150, 180], [204, 170], [256, 176], [318, 164]],
  },
  D: {
    outline: [[18, 160], [96, 150], [112, 194], [152, 218], [212, 232], [216, 280], [120, 292], [40, 276], [14, 218]],
    label: [70, 192],
    path: [[38, 220], [80, 248], [132, 258], [194, 244]],
  },
  E: {
    outline: [[238, 232], [306, 222], [372, 190], [442, 164], [450, 232], [422, 286], [320, 292], [242, 282]],
    label: [342, 222],
    path: [[262, 266], [312, 260], [364, 254], [420, 232]],
  },
};

interface ZoneMapProps {
  reports: DamageReport[];
  onOpenReports: (preset: { zone?: string; query?: string }) => void;
}

export const ZoneMap: React.FC<ZoneMapProps> = ({ reports, onOpenReports }) => {
  const [scale, setScale] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);

  const openByValve = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of reports) {
      if (!isOpenReport(r)) continue;
      const { valve } = parseZoneLabel(r.zone);
      if (valve) map.set(valve, (map.get(valve) || 0) + 1);
    }
    return map;
  }, [reports]);

  const valves = ZONE_GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, zone: g.zoneKey })));
  const damaged = valves.filter((v) => openByValve.has(v.valve.toUpperCase())).length;
  const operative = valves.length - damaged;
  const selectedItem = valves.find((v) => v.valve === selected) || null;

  return (
    <div className="bg-white rounded-2xl border border-[#E6E1D6] p-3 sm:p-4 flex flex-col">
      <div className="relative flex-1 overflow-auto rounded-xl">
        <div style={{ width: `${scale * 100}%` }} className="min-w-full transition-[width] duration-200">
          <svg viewBox="0 0 460 300" className="w-full h-auto block" role="img" aria-label="Mapa de zonas y válvulas de la finca">
            {ZONE_GROUPS.map((g) => {
              const shape = ZONE_SHAPES[g.zoneKey];
              if (!shape) return null;
              const pts = pointsAlong(shape.path, g.items.length);
              const zoneOpen = g.items.reduce((acc, i) => acc + (openByValve.get(i.valve.toUpperCase()) || 0), 0);
              return (
                <g key={g.zoneKey}>
                  <path
                    d={smoothClosedPath(shape.outline)}
                    fill="#DCE8CF"
                    stroke="#C9DBB8"
                    strokeWidth={1}
                    className="cursor-pointer hover:fill-[#D2E2C2] transition-colors"
                    onClick={() => onOpenReports({ zone: g.zoneKey })}
                  >
                    <title>{`Zona ${g.zoneKey}: ${g.items.length} válvulas · ${zoneOpen} daño(s) abiertos`}</title>
                  </path>
                  <polyline
                    points={pts.map((p) => p.join(',')).join(' ')}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth={1.6}
                    strokeDasharray="4 4"
                    pointerEvents="none"
                  />
                  <text
                    x={shape.label[0]}
                    y={shape.label[1]}
                    textAnchor="middle"
                    className="fill-[#1F3A24] font-extrabold"
                    style={{ fontSize: 15 }}
                    pointerEvents="none"
                  >
                    {g.zoneLabel}
                  </text>
                  {g.items.map((item, i) => {
                    const open = openByValve.get(item.valve.toUpperCase()) || 0;
                    const isSel = selected === item.valve;
                    return (
                      <g
                        key={item.valve}
                        className="cursor-pointer"
                        onClick={() => setSelected(isSel ? null : item.valve)}
                      >
                        <circle cx={pts[i][0]} cy={pts[i][1]} r={isSel ? 9 : 7} fill="#FFFFFF" />
                        <circle
                          cx={pts[i][0]}
                          cy={pts[i][1]}
                          r={isSel ? 7 : 5.5}
                          fill={open ? '#E07A2E' : '#2F8F3A'}
                        />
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
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F4F1EA] text-xs">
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
          <span className="text-[11px] text-slate-400 ml-auto">Toca una válvula para ver su estado</span>
        </div>
      )}
    </div>
  );
};
