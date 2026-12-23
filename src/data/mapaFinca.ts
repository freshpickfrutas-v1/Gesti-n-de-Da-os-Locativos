/**
 * Plano de la finca de Andean Fruit Company.
 *
 * Las áreas de las 22 válvulas se trazaron sobre la foto aérea marcada a mano
 * por la finca ("Val 1" … "Val 22") y se llevaron a las coordenadas de la
 * vista aérea de referencia (599 × 668). Los galpones vecinos no hacen parte
 * de la finca y no se dibujan.
 */

export type MapPt = [number, number];

export interface ValveArea {
  /** Número de la válvula (el mismo para todas sus variedades: 3B y 3V → 3). */
  number: number;
  zone: 'A' | 'B' | 'C' | 'D' | 'E';
  outline: MapPt[];
  /** Punto más holgado dentro del área, donde van las etiquetas. */
  anchor: MapPt;
  /** Las etiquetas van en columna cuando el área es angosta. */
  stack?: 'column';
}

export const VALVE_AREAS: ValveArea[] = [
  { number: 1, zone: 'A', anchor: [353, 598], outline: [[235, 541], [236, 549], [286, 580], [339, 626], [355, 632], [372, 628], [395, 586], [394, 577], [242, 539]] },
  { number: 2, zone: 'A', anchor: [384, 549], outline: [[270, 534], [276, 542], [394, 572], [401, 570], [416, 540], [414, 535], [282, 503], [276, 505]] },
  { number: 3, zone: 'A', anchor: [245, 514], outline: [[140, 476], [140, 484], [198, 523], [252, 536], [265, 534], [270, 510], [267, 500], [147, 474]] },
  { number: 4, zone: 'A', anchor: [409, 502], outline: [[456, 466], [444, 449], [434, 443], [428, 444], [396, 480], [331, 464], [326, 470], [320, 503], [326, 508], [420, 531], [433, 512]] },
  { number: 5, zone: 'A', anchor: [202, 458], outline: [[181, 438], [177, 470], [179, 475], [314, 504], [318, 497], [324, 466], [322, 462], [186, 432]] },
  { number: 6, zone: 'A', anchor: [96, 418], outline: [[82, 382], [60, 417], [60, 429], [114, 464], [162, 472], [172, 470], [178, 438], [176, 429], [126, 418], [120, 398], [94, 383]] },
  { number: 7, zone: 'B', anchor: [346, 431], outline: [[298, 404], [291, 423], [292, 440], [388, 465], [398, 462], [402, 455], [400, 450], [353, 408], [347, 407], [339, 410], [305, 403]] },
  { number: 8, zone: 'B', anchor: [212, 402], outline: [[194, 383], [188, 414], [193, 420], [280, 437], [284, 436], [292, 404], [290, 399], [198, 377]] },
  { number: 9, zone: 'B', anchor: [406, 418], outline: [[395, 384], [386, 389], [368, 411], [407, 445], [414, 442], [431, 418], [424, 408]] },
  { number: 10, zone: 'B', anchor: [346, 366], outline: [[328, 344], [313, 362], [314, 367], [340, 390], [360, 404], [366, 402], [386, 377], [383, 370], [357, 346], [338, 339]] },
  { number: 11, zone: 'B', anchor: [272, 360], outline: [[202, 345], [196, 365], [199, 371], [330, 404], [337, 402], [335, 393], [300, 364], [303, 344], [300, 338], [256, 330], [253, 331], [248, 343], [232, 340], [223, 346], [212, 343]] },
  { number: 12, zone: 'C', anchor: [374, 321], outline: [[368, 296], [348, 316], [349, 326], [434, 403], [446, 403], [464, 386], [466, 381], [462, 375], [379, 298]] },
  { number: 13, zone: 'C', anchor: [342, 291], outline: [[281, 218], [275, 226], [282, 245], [320, 283], [326, 304], [336, 313], [345, 314], [366, 294], [365, 286], [292, 220]] },
  { number: 14, zone: 'C', anchor: [498, 361], outline: [[487, 319], [478, 324], [454, 353], [488, 387], [504, 399], [510, 398], [529, 356], [526, 351]] },
  { number: 15, zone: 'C', anchor: [377, 254], outline: [[372, 232], [350, 254], [355, 262], [391, 289], [407, 282], [419, 268], [418, 262], [378, 231]] },
  { number: 16, zone: 'C', anchor: [343, 224], outline: [[312, 183], [296, 199], [297, 209], [342, 247], [348, 247], [368, 230], [367, 220], [320, 182]] },
  { number: 17, zone: 'D', anchor: [174, 242], stack: 'column', outline: [[170, 212], [164, 213], [88, 368], [92, 375], [117, 390], [124, 388], [162, 280], [193, 256], [198, 246], [196, 231]] },
  { number: 18, zone: 'D', anchor: [241, 122], outline: [[250, 79], [242, 80], [230, 90], [218, 92], [169, 201], [171, 206], [200, 227], [207, 226], [230, 198], [252, 178], [282, 114], [280, 101]] },
  { number: 19, zone: 'D', anchor: [256, 40], outline: [[287, 41], [262, 21], [253, 18], [239, 29], [228, 48], [227, 60], [232, 64], [243, 66], [254, 60], [286, 51]] },
  { number: 20, zone: 'E', anchor: [503, 266], outline: [[497, 214], [488, 221], [450, 271], [452, 276], [536, 342], [542, 341], [564, 268], [561, 263], [534, 242], [526, 231], [504, 216]] },
  { number: 21, zone: 'E', anchor: [436, 210], outline: [[410, 146], [364, 200], [366, 204], [442, 266], [448, 265], [492, 209], [484, 198], [416, 145]] },
  { number: 22, zone: 'E', anchor: [353, 143], outline: [[308, 64], [301, 74], [308, 84], [315, 114], [294, 142], [300, 150], [349, 190], [358, 193], [378, 176], [404, 145], [406, 138], [400, 129], [329, 74]] },
];

/** Insignias de zona, por fuera de los bloques para no tapar las válvulas. */
export const ZONE_BADGES: Record<ValveArea['zone'], MapPt> = {
  A: [176, 572],
  B: [252, 318],
  C: [536, 418],
  D: [104, 250],
  E: [532, 176],
};

/** Colores de zona, los mismos del plano a mano: A azul, B morado, C amarillo, D naranja, E verde. */
export const ZONE_TINTS: Record<ValveArea['zone'], string> = {
  A: '#4F7FD9',
  B: '#8E5CC9',
  C: '#D9A62E',
  D: '#E06A3B',
  E: '#3C9A4A',
};

/** Lagos y vía de acceso, solo como referencia visual. */
export const MAP_PONDS: Array<{ cx: number; cy: number; rx: number; ry: number }> = [
  { cx: 241, cy: 262, rx: 20, ry: 26 },
  { cx: 297, cy: 308, rx: 14, ry: 18 },
  { cx: 200, cy: 316, rx: 20, ry: 13 },
];
export const MAP_ROAD: MapPt[] = [[338, 652], [368, 610], [400, 555], [428, 498], [446, 458], [460, 432]];
