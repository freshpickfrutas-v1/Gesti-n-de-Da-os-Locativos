import { DamagePriority, DamageReport, HierarchyLevel, User } from '../types';

export const COMPANY_NAME = 'ANDEAN FRUIT COMPANY SAS';
export const COMPANY_LOGO_URL =
  '/assets/aistudio/Logo_nuevo_principal_sobre_blanco_675b7bf6.png';

export interface ZoneOption {
  value: string;
  valve: string;
  variety: string;
  optionLabel: string;
}

export interface ZoneGroup {
  zoneKey: 'A' | 'B' | 'C' | 'D' | 'E';
  zoneLabel: string;
  items: ZoneOption[];
}

const RAW_ZONES: Array<{ zoneKey: 'A' | 'B' | 'C' | 'D' | 'E'; valve: string; variety: string }> = [
  { zoneKey: 'A', valve: '1B', variety: 'Biloxi' },
  { zoneKey: 'A', valve: '2L', variety: 'Legacy' },
  { zoneKey: 'A', valve: '3B', variety: 'Biloxi' },
  { zoneKey: 'A', valve: '3V', variety: 'Victoria' },
  { zoneKey: 'A', valve: '4B', variety: 'Biloxi' },
  { zoneKey: 'A', valve: '4V', variety: 'Victoria' },
  { zoneKey: 'A', valve: '5L', variety: 'Legacy' },
  { zoneKey: 'A', valve: '5V', variety: 'Victoria' },
  { zoneKey: 'A', valve: '6L', variety: 'Legacy' },
  { zoneKey: 'A', valve: '6V', variety: 'Victoria' },

  { zoneKey: 'B', valve: '7L', variety: 'Legacy' },
  { zoneKey: 'B', valve: '8B', variety: 'Biloxi' },
  { zoneKey: 'B', valve: '8E', variety: 'Emerald' },
  { zoneKey: 'B', valve: '9B', variety: 'Biloxi' },
  { zoneKey: 'B', valve: '10B', variety: 'Biloxi' },
  { zoneKey: 'B', valve: '11B', variety: 'Biloxi' },
  { zoneKey: 'B', valve: '11E', variety: 'Emerald' },
  { zoneKey: 'B', valve: '11L', variety: 'Legacy' },

  { zoneKey: 'C', valve: '12B', variety: 'Biloxi' },
  { zoneKey: 'C', valve: '13B', variety: 'Biloxi' },
  { zoneKey: 'C', valve: '14L', variety: 'Legacy' },
  { zoneKey: 'C', valve: '15B', variety: 'Biloxi' },
  { zoneKey: 'C', valve: '15E', variety: 'Emerald' },
  { zoneKey: 'C', valve: '16B', variety: 'Biloxi' },

  { zoneKey: 'D', valve: '17B', variety: 'Biloxi' },
  { zoneKey: 'D', valve: '17E', variety: 'Emerald' },
  { zoneKey: 'D', valve: '18B', variety: 'Biloxi' },
  { zoneKey: 'D', valve: '18L', variety: 'Legacy' },
  { zoneKey: 'D', valve: '19B', variety: 'Biloxi' },

  { zoneKey: 'E', valve: '20L', variety: 'Legacy' },
  { zoneKey: 'E', valve: '20E', variety: 'Emerald' },
  { zoneKey: 'E', valve: '21L', variety: 'Legacy' },
  { zoneKey: 'E', valve: '21E', variety: 'Emerald' },
  { zoneKey: 'E', valve: '22E', variety: 'Emerald' },
];

export const ZONE_GROUPS: ZoneGroup[] = (['A', 'B', 'C', 'D', 'E'] as const).map(
  (zoneKey) => ({
    zoneKey,
    zoneLabel: `Zona ${zoneKey}`,
    items: RAW_ZONES.filter((z) => z.zoneKey === zoneKey).map((z) => ({
      value: `Zona ${z.zoneKey} · Válvula ${z.valve} · ${z.variety}`,
      valve: z.valve,
      variety: z.variety,
      optionLabel: `Válvula ${z.valve} — ${z.variety}`,
    })),
  })
);

export const AGRICULTURAL_ZONES: string[] = ZONE_GROUPS.flatMap((g) =>
  g.items.map((item) => item.value)
);

export const DAMAGE_CATEGORIES: string[] = [
  'Riego y Tuberías',
  'Estructura e Invernaderos',
  'Mallas, Plásticos y Coberturas',
  'Eléctrico, Bombas y Motores',
  'Bodega de Insumos y Químicos',
  'Cercado, Portones y Vías',
  'Sanitario y Aguas Residuales',
  'Techado, Canaletas y Drenajes',
  'Otro Daño Locativo',
];

export const HIERARCHY_TIER_INFO: Record<
  HierarchyLevel,
  { title: string; subtitle: string; badgeClass: string }
> = {
  1: {
    title: 'Nivel 1 · Administración y Gerencia',
    subtitle:
      'Control total de la plataforma, reparaciones, costos, auditorías y gestión de accesos.',
    badgeClass: 'bg-[#213182] text-white',
  },
  2: {
    title: 'Nivel 2 · Supervisión Operativa',
    subtitle:
      'Autoridad sobre operativos, asignación de prioridades, revisión en campo y pre-aprobación.',
    badgeClass: 'bg-[#46922B] text-white',
  },
  3: {
    title: 'Nivel 3 · Operarios de Campo',
    subtitle:
      'Acceso acotado únicamente a reportar daños en campo y consultar el estado de sus propios reportes.',
    badgeClass: 'bg-amber-700 text-white',
  },
};

export const MOCK_USERS: User[] = [
  {
    id: 'u-0',
    name: 'Andean Admin',
    role: 'admin',
    hierarchyLevel: 1,
    roleLabel: 'Administrador General',
    email: 'andeanasistente@gmail.com',
    department: 'Administración de App y Reparaciones',
    allowedActions: [
      'Control total de reparaciones y estados',
      'Auditoría y certificación final de zonas',
      'Métricas ejecutivas, costos e impresión',
      'Gestión de cuentas y permisos operativos',
    ],
  },
  {
    id: 'u-1',
    name: 'Carlos Mendoza',
    role: 'gerente',
    hierarchyLevel: 1,
    roleLabel: 'Gerente General',
    email: 'carlos.mendoza@andeanfruit.com',
    department: 'Gerencia de Operaciones',
    allowedActions: [
      'Visión completa de todas las zonas y costos',
      'Aprobación y certificación oficial (Sello)',
      'Acceso a informes ejecutivos y métricas',
      'Supervisión general de cumplimiento',
    ],
  },
  {
    id: 'u-2',
    name: 'Marta Rincón',
    role: 'supervisor',
    hierarchyLevel: 2,
    roleLabel: 'Supervisora de Finca',
    email: 'marta.rincon@andeanfruit.com',
    department: 'Supervisión Fitosanitaria y Fincas',
    allowedActions: [
      'Superioridad sobre cuentas de operarios',
      'Ejecutar y documentar reparaciones en finca',
      'Auditar y validar reparaciones con observaciones',
      'Consultar métricas operativas (sin admin)',
    ],
  },
  {
    id: 'u-4',
    name: 'Javier Morales',
    role: 'operario',
    hierarchyLevel: 3,
    roleLabel: 'Operario de Campo',
    email: 'javier.campo@andeanfruit.com',
    department: 'Cuadrilla de Campo Lote 2',
    allowedActions: [
      'Reportar daños en Modo Rápido o formulario',
      'Consultar únicamente el estado de sus reportes',
      'Sin acceso a costos, métricas ni auditoría',
    ],
  },
];

const IMG_GREENHOUSE_DAMAGE =
  '/src/assets/images/agro_greenhouse_damage_1795523460789.jpg';
const IMG_GREENHOUSE_REPAIRED =
  '/src/assets/images/agro_greenhouse_repaired_1795523462070.jpg';
const IMG_IRRIGATION_LEAK =
  '/src/assets/images/agro_irrigation_leak_1795523461351.jpg';
const IMG_WAREHOUSE_GATE =
  '/src/assets/images/agro_warehouse_gate_1795523462535.jpg';
const IMG_GUTTER_NETTING =
  '/src/assets/images/agro_gutter_netting_1795523463022.jpg';

export const SEED_DAMAGE_REPORTS: DamageReport[] = [
  {
    id: 'dmg-101',
    code: 'DÑ-2026-001',
    title: 'Rotura de plástico cenital y templadores por ráfagas de viento',
    description:
      'El viento de la madrugada desgarró 18 metros de cubierta plástica de polietileno UV en la nave norte. Riesgo inminente de entrada de plagas (trips y mosca blanca) y humedad excesiva sobre el cultivo.',
    zone: 'Zona A · Válvula 1B · Biloxi',
    specificLocation: 'Nave Norte, bahía 4 a 6, costado este',
    category: 'Mallas, Plásticos y Coberturas',
    priority: 'alta',
    status: 'reparado',
    reportedBy: { id: 'u-4', name: 'Javier Morales', role: 'operario' },
    reportedAt: '2026-09-14T07:15:00Z',
    mediaDamage: [
      {
        id: 'm-1',
        type: 'image',
        url: IMG_GREENHOUSE_DAMAGE,
        caption: 'Desgarro del polietileno en la cúspide con filtración de aire',
        timestamp: '2026-09-14T07:18:00Z',
        stage: 'dano',
      },
    ],
    assignedTo: { id: 'u-3', name: 'Esteban Quintero', role: 'supervisor' },
    estimatedCost: 350,
    actualCost: 320,
    materialsUsed:
      '2 rollos de polietileno tricapa 200 micras, 45 grapas perfil omega, alambre acerado galvanizado 2.2mm',
    repairNotes:
      'Se desmontó la sección rota, se retensó la estructura metálica y se instaló cubierta nueva termosellada con clips de fijación reforzados.',
    repairedBy: { id: 'u-3', name: 'Esteban Quintero' },
    repairedAt: '2026-09-15T16:40:00Z',
    mediaRepair: [
      {
        id: 'mr-1',
        type: 'image',
        url: IMG_GREENHOUSE_REPAIRED,
        caption: 'Nueva cubierta perfectamente tensada y sellada herméticamente',
        timestamp: '2026-09-15T16:45:00Z',
        stage: 'reparacion',
      },
    ],
    history: [
      {
        id: 'h-1',
        action: 'Reporte de daño creado',
        userName: 'Javier Morales',
        userRole: 'operario',
        timestamp: '2026-09-14T07:15:00Z',
        note: 'Se detectó al inicio de la jornada de inspección de invernaderos.',
      },
      {
        id: 'h-2',
        action: 'Asignación a Mantenimiento',
        userName: 'Marta Rincón',
        userRole: 'supervisor',
        timestamp: '2026-09-14T08:00:00Z',
        note: 'Prioridad máxima por riesgo fitosanitario.',
      },
      {
        id: 'h-3',
        action: 'Reparación completada - Pendiente verificación',
        userName: 'Esteban Quintero',
        userRole: 'supervisor',
        timestamp: '2026-09-15T16:45:00Z',
        note: 'Estructura lista y tensada. Requiere inspección de Gerencia o Supervisión para cierre oficial.',
      },
    ],
  },
  {
    id: 'dmg-102',
    code: 'DÑ-2026-002',
    title: 'Fuga de alta presión en matriz de riego por goteo',
    description:
      'Fisura longitudinal en codo de PVC de 3 pulgadas en cabezal de distribución. Hay anegamiento en las primeras dos hileras de cultivo y pérdida de presión en goteros distales.',
    zone: 'Zona B · Válvula 8E · Emerald',
    specificLocation: 'Cabezal secundario sector B',
    category: 'Riego y Tuberías',
    priority: 'alta',
    status: 'en_proceso',
    reportedBy: { id: 'u-4', name: 'Javier Morales', role: 'operario' },
    reportedAt: '2026-09-16T08:30:00Z',
    mediaDamage: [
      {
        id: 'm-3',
        type: 'image',
        url: IMG_IRRIGATION_LEAK,
        caption: 'Chorro de agua a presión saliendo del acople subterráneo expuesto',
        timestamp: '2026-09-16T08:32:00Z',
        stage: 'dano',
      },
    ],
    assignedTo: { id: 'u-3', name: 'Esteban Quintero', role: 'supervisor' },
    estimatedCost: 120,
    mediaRepair: [],
    history: [
      {
        id: 'h-4',
        action: 'Reporte creado',
        userName: 'Javier Morales',
        userRole: 'operario',
        timestamp: '2026-09-16T08:30:00Z',
      },
      {
        id: 'h-5',
        action: 'Inició labores de reparación',
        userName: 'Esteban Quintero',
        userRole: 'supervisor',
        timestamp: '2026-09-16T09:15:00Z',
        note: 'Se cerró llave de paso general y se procede a vaciado y cambio de codo cédula 40.',
      },
    ],
  },
  {
    id: 'dmg-103',
    code: 'DÑ-2026-003',
    title: 'Cerradura forzada y desajuste de portón en Bodega de Agroquímicos',
    description:
      'El pestillo de seguridad y bisagras del portón quedaron trabados tras maniobra operativa. Compromete el cierre perimetral del bloque de cultivo.',
    zone: 'Zona C · Válvula 14L · Legacy',
    specificLocation: 'Acceso principal bloque C',
    category: 'Cercado, Portones y Vías',
    priority: 'alta',
    status: 'verificado',
    reportedBy: { id: 'u-2', name: 'Marta Rincón', role: 'supervisor' },
    reportedAt: '2026-09-10T11:00:00Z',
    mediaDamage: [
      {
        id: 'm-4',
        type: 'image',
        url: IMG_WAREHOUSE_GATE,
        caption: 'Registro inicial de marco y cerradura de acceso principal',
        timestamp: '2026-09-10T11:05:00Z',
        stage: 'dano',
      },
    ],
    assignedTo: { id: 'u-3', name: 'Esteban Quintero', role: 'supervisor' },
    estimatedCost: 180,
    actualCost: 165,
    materialsUsed:
      'Perno de seguridad de 4 pulgadas, pletina de acero 5mm, soldadura electrodo 7018, cerrojo anti-palanca Cisa',
    repairNotes:
      'Se enderezó marco metálico estructural, se reforzó refuerzo de anclaje y se instaló cerrojo de seguridad certificado.',
    repairedBy: { id: 'u-3', name: 'Esteban Quintero' },
    repairedAt: '2026-09-11T15:30:00Z',
    mediaRepair: [
      {
        id: 'mr-2',
        type: 'image',
        url: IMG_WAREHOUSE_GATE,
        caption: 'Portón alineado, pintado con anticorrosivo y chapa funcionando suavemente',
        timestamp: '2026-09-11T15:40:00Z',
        stage: 'reparacion',
      },
    ],
    verificationNotes:
      'Inspeccionado en terreno. Cumple con los requerimientos de seguridad para almacenamiento de químicos peligrosos. Se entrega llave a encargado.',
    verificationRating: 'excelente',
    verifiedBy: { id: 'u-1', name: 'Carlos Mendoza', role: 'gerente' },
    verifiedAt: '2026-09-12T09:20:00Z',
    history: [
      {
        id: 'h-6',
        action: 'Reporte creado',
        userName: 'Marta Rincón',
        userRole: 'supervisor',
        timestamp: '2026-09-10T11:00:00Z',
      },
      {
        id: 'h-7',
        action: 'Reparación terminada',
        userName: 'Esteban Quintero',
        userRole: 'supervisor',
        timestamp: '2026-09-11T15:40:00Z',
      },
      {
        id: 'h-8',
        action: 'Inspección y Aprobación Final',
        userName: 'Carlos Mendoza',
        userRole: 'gerente',
        timestamp: '2026-09-12T09:20:00Z',
        note: 'Certificado apto para auditoría GlobalGAP.',
      },
    ],
  },
  {
    id: 'dmg-104',
    code: 'DÑ-2026-004',
    title: 'Hundimiento de canaleta pluvial y encharcamiento en cabecera',
    description:
      'Canaleta exterior de lámina galvanizada colapsó por acumulación de granizo y hojas secas. El agua de lluvia rebosa hacia los surcos de arándano.',
    zone: 'Zona D · Válvula 17B · Biloxi',
    specificLocation: 'Costado posterior del bloque D',
    category: 'Techado, Canaletas y Drenajes',
    priority: 'alta',
    status: 'reportado',
    reportedBy: { id: 'u-4', name: 'Javier Morales', role: 'operario' },
    reportedAt: '2026-09-16T10:45:00Z',
    mediaDamage: [
      {
        id: 'm-5',
        type: 'image',
        url: IMG_GUTTER_NETTING,
        caption: 'Canaleta desprendida del soporte de viga y torcida',
        timestamp: '2026-09-16T10:47:00Z',
        stage: 'dano',
      },
    ],
    mediaRepair: [],
    history: [
      {
        id: 'h-9',
        action: 'Reporte creado por operario en ronda',
        userName: 'Javier Morales',
        userRole: 'operario',
        timestamp: '2026-09-16T10:45:00Z',
      },
    ],
  },
  {
    id: 'dmg-105',
    code: 'DÑ-2026-005',
    title: 'Desprendimiento de malla antipájaros en cabezal de cultivo',
    description:
      'Tramo de 30 metros de malla monofilamento 50 mesh suelta por desgaste en anclajes de madera. Entrada de aves que dañan los frutos maduros de exportación.',
    zone: 'Zona E · Válvula 21E · Emerald',
    specificLocation: 'Hileras 1 a 6 cabecera sur',
    category: 'Mallas, Plásticos y Coberturas',
    priority: 'media',
    status: 'reparado',
    reportedBy: { id: 'u-4', name: 'Javier Morales', role: 'operario' },
    reportedAt: '2026-09-13T14:10:00Z',
    mediaDamage: [
      {
        id: 'm-6',
        type: 'image',
        url: IMG_GREENHOUSE_DAMAGE,
        caption: 'Malla caída sobre el suelo permitiendo paso de pájaros',
        timestamp: '2026-09-13T14:15:00Z',
        stage: 'dano',
      },
    ],
    assignedTo: { id: 'u-3', name: 'Esteban Quintero', role: 'supervisor' },
    estimatedCost: 150,
    actualCost: 140,
    materialsUsed:
      'Polipropileno de cosido, 8 postes de eucalipto inmunizado, tensores de trinquete',
    repairNotes:
      'Se levantó la estructura, se cambiaron postes podridos y se cosió la malla con hilo de alta tenacidad.',
    repairedBy: { id: 'u-3', name: 'Esteban Quintero' },
    repairedAt: '2026-09-15T11:20:00Z',
    mediaRepair: [
      {
        id: 'mr-3',
        type: 'image',
        url: IMG_GREENHOUSE_REPAIRED,
        caption: 'Malla totalmente tensada a 3.5 metros de altura',
        timestamp: '2026-09-15T11:25:00Z',
        stage: 'reparacion',
      },
    ],
    history: [
      {
        id: 'h-10',
        action: 'Reporte creado',
        userName: 'Javier Morales',
        userRole: 'operario',
        timestamp: '2026-09-13T14:10:00Z',
      },
      {
        id: 'h-11',
        action: 'Reparación culminada - esperando aprobación',
        userName: 'Esteban Quintero',
        userRole: 'supervisor',
        timestamp: '2026-09-15T11:25:00Z',
      },
    ],
  },
];

export const SAMPLE_MEDIA_LIBRARY: Array<{
  title: string;
  type: 'image' | 'video';
  url: string;
}> = [
  {
    title: 'Fuga de Riego (Foto)',
    type: 'image',
    url: IMG_IRRIGATION_LEAK,
  },
  {
    title: 'Daño en Invernadero (Foto)',
    type: 'image',
    url: IMG_GREENHOUSE_DAMAGE,
  },
  {
    title: 'Zona Reparada y Nueva (Foto)',
    type: 'image',
    url: IMG_GREENHOUSE_REPAIRED,
  },
  {
    title: 'Video Demostrativo de Fuga (MP4)',
    type: 'video',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
  },
];

export const QUICK_REPORT_TEMPLATES: Array<{
  title: string;
  category: string;
  priority: DamagePriority;
}> = [
  {
    title: 'Fuga de agua en tubería',
    category: 'Riego y Tuberías',
    priority: 'alta',
  },
  {
    title: 'Tubo roto',
    category: 'Riego y Tuberías',
    priority: 'alta',
  },
  {
    title: 'Manguera suelta',
    category: 'Riego y Tuberías',
    priority: 'media',
  },
  {
    title: 'Plástico lateral roto',
    category: 'Mallas, Plásticos y Coberturas',
    priority: 'media',
  },
  {
    title: 'Plástico superior roto',
    category: 'Mallas, Plásticos y Coberturas',
    priority: 'alta',
  },
  {
    title: 'Canaleta rota',
    category: 'Techado, Canaletas y Drenajes',
    priority: 'alta',
  },
  {
    title: 'Poste caído',
    category: 'Cercado, Portones y Vías',
    priority: 'media',
  },
  {
    title: 'Goteros tapados',
    category: 'Riego y Tuberías',
    priority: 'baja',
  },
];
