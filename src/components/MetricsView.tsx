import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  DollarSign,
  Download,
  Edit3,
  Printer,
  RefreshCw,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { COMPANY_LOGO_URL, COMPANY_NAME } from '../data/seedData';
import {
  CURRENCY_LIST,
  CURRENCY_META,
  ExchangeRatesState,
  formatMoney,
  getReportCostInCurrency,
} from '../services/currency';
import { CurrencyCode, DamageReport } from '../types';

interface MetricsViewProps {
  reports: DamageReport[];
  currency: CurrencyCode;
  ratesState: ExchangeRatesState;
  onChangeCurrency: (code: CurrencyCode) => void;
  onRefreshRates: () => Promise<void>;
  onSaveManualRates: (rates: Record<CurrencyCode, number>) => void;
  onClearManualRates: () => Promise<void>;
  onNavigateToVerifications: () => void;
}

const CHART_COLORS = [
  '#213182',
  '#46922B',
  '#0284C7',
  '#D97706',
  '#E11D48',
  '#7C3AED',
  '#0D9488',
  '#64748B',
];

function csvCell(val: unknown): string {
  const s = String(val ?? '').replace(/\r?\n/g, ' ');
  if (s.includes(',') || s.includes('"') || s.includes(';')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export const MetricsView: React.FC<MetricsViewProps> = ({
  reports,
  currency,
  ratesState,
  onChangeCurrency,
  onRefreshRates,
  onSaveManualRates,
  onClearManualRates,
  onNavigateToVerifications,
}) => {
  const [isRefreshingRates, setIsRefreshingRates] = useState(false);
  const [showRateEditor, setShowRateEditor] = useState(false);
  const [draftRates, setDraftRates] = useState<Record<CurrencyCode, number>>(
    ratesState.rates
  );

  const totalCount = reports.length;
  const verifiedCount = reports.filter((r) => r.status === 'verificado').length;
  const pendingVerificationCount = reports.filter(
    (r) => r.status === 'reparado'
  ).length;
  const openHighPriorityCount = reports.filter(
    (r) => r.priority === 'alta' && r.status !== 'verificado'
  ).length;

  const totalActualCost = useMemo(
    () =>
      reports.reduce(
        (acc, r) =>
          acc +
          getReportCostInCurrency(
            r,
            'actualCost',
            currency,
            ratesState.rates
          ),
        0
      ),
    [reports, currency, ratesState.rates]
  );

  const documentedCostCount = reports.filter(
    (r) => typeof r.actualCost === 'number' && r.actualCost > 0
  ).length;
  const resolutionRate =
    totalCount > 0 ? Math.round((verifiedCount / totalCount) * 100) : 0;

  // Chart 1: By Macro Zone (Zona A .. Zona E)
  const zoneChartData = useMemo(() => {
    const groups: Record<string, { zone: string; reportes: number; costo: number }> = {
      'Zona A': { zone: 'Zona A', reportes: 0, costo: 0 },
      'Zona B': { zone: 'Zona B', reportes: 0, costo: 0 },
      'Zona C': { zone: 'Zona C', reportes: 0, costo: 0 },
      'Zona D': { zone: 'Zona D', reportes: 0, costo: 0 },
      'Zona E': { zone: 'Zona E', reportes: 0, costo: 0 },
    };

    for (const r of reports) {
      const match = r.zone.match(/Zona\s+[A-E]/i);
      const key = match ? match[0].replace(/\s+/g, ' ') : 'Otras';
      if (!groups[key]) {
        groups[key] = { zone: key, reportes: 0, costo: 0 };
      }
      groups[key].reportes += 1;
      groups[key].costo += Math.round(
        getReportCostInCurrency(r, 'actualCost', currency, ratesState.rates)
      );
    }

    return Object.values(groups).filter(
      (g) => ['Zona A', 'Zona B', 'Zona C', 'Zona D', 'Zona E'].includes(g.zone) || g.reportes > 0
    );
  }, [reports, currency, ratesState.rates]);

  // Chart 2: Pie by Damage Category
  const categoryChartData = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of reports) {
      map[r.category] = (map[r.category] || 0) + 1;
    }
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([name, value]) => ({ name, value }));
  }, [reports]);

  // Chart 3: Monthly Costs & Reports Trend
  const monthlyChartData = useMemo(() => {
    const map: Record<
      string,
      { sortKey: string; mes: string; reportes: number; costo: number }
    > = {};

    for (const r of reports) {
      const d = new Date(r.reportedAt);
      if (Number.isNaN(d.getTime())) continue;
      const sortKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('es-CO', {
        month: 'short',
        year: '2-digit',
      });
      if (!map[sortKey]) {
        map[sortKey] = { sortKey, mes: label, reportes: 0, costo: 0 };
      }
      map[sortKey].reportes += 1;
      map[sortKey].costo += Math.round(
        getReportCostInCurrency(r, 'actualCost', currency, ratesState.rates)
      );
    }

    return Object.values(map).sort((a, b) =>
      a.sortKey.localeCompare(b.sortKey)
    );
  }, [reports, currency, ratesState.rates]);

  const handleRefresh = async () => {
    setIsRefreshingRates(true);
    try {
      await onRefreshRates();
    } finally {
      setIsRefreshingRates(false);
    }
  };

  const handleOpenRateEditor = () => {
    setDraftRates({ ...ratesState.rates });
    setShowRateEditor((prev) => !prev);
  };

  const handleSaveManual = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveManualRates(draftRates);
    setShowRateEditor(false);
  };

  const handleExportExcelCsv = () => {
    const headers = [
      'Código',
      'Fecha Reporte',
      'Zona / Válvula',
      'Referencia Exacta',
      'Categoría',
      'Título',
      'Prioridad',
      'Estado',
      'Reportado Por',
      'Asignado A',
      'Reparado Por',
      'Fecha Reparación',
      'Materiales Usados',
      `Costo Real (${currency})`,
      'Moneda Original',
      'Monto Original',
      'Verificado Por',
      'Calificación Auditoría',
    ];

    const rows = reports.map((r) => {
      const converted = getReportCostInCurrency(
        r,
        'actualCost',
        currency,
        ratesState.rates
      );
      const roundedConverted =
        CURRENCY_META[currency].decimals === 0
          ? Math.round(converted)
          : Math.round(converted * 100) / 100;

      return [
        r.code,
        new Date(r.reportedAt).toLocaleString('es-CO'),
        r.zone,
        r.specificLocation || '',
        r.category,
        r.title,
        r.priority.toUpperCase(),
        r.status.toUpperCase(),
        r.reportedBy.name,
        r.assignedTo?.name || '',
        r.repairedBy?.name || '',
        r.repairedAt ? new Date(r.repairedAt).toLocaleString('es-CO') : '',
        r.materialsUsed || '',
        r.actualCost !== undefined ? roundedConverted : '',
        r.costCurrency || 'USD',
        r.actualCost !== undefined ? r.actualCost : '',
        r.verifiedBy?.name || '',
        r.verificationRating || '',
      ]
        .map(csvCell)
        .join(',');
    });

    const csvContent = '\uFEFF' + [headers.map(csvCell).join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `AndeanFruit_Mantenimiento_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const activeRateDisplay =
    currency === 'USD'
      ? '1 USD = 1.00 USD'
      : `1 USD = ${ratesState.rates[currency].toLocaleString(
          CURRENCY_META[currency].locale
        )} ${currency}`;

  return (
    <div className="space-y-6">
      {/* Formal Corporate Print Header (Visible when printing / saving PDF) */}
      <div className="hidden print-only border-b-2 border-[#213182] pb-4 mb-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src={COMPANY_LOGO_URL}
              alt={COMPANY_NAME}
              className="h-14 w-16 object-contain"
            />
            <div>
              <h1 className="text-xl font-black text-[#213182]">
                {COMPANY_NAME} — MANTENIMIENTO
              </h1>
              <p className="text-xs font-bold text-slate-700">
                Informe Ejecutivo de Infraestructura, Daños Locativos y Costos Operativos
              </p>
            </div>
          </div>
          <div className="text-right text-xs text-slate-600 tabular-nums">
            <p className="font-bold text-slate-900">
              Generado: {new Date().toLocaleString('es-CO')}
            </p>
            <p>
              Moneda del Informe: <strong>{currency}</strong> ({activeRateDisplay})
            </p>
          </div>
        </div>
      </div>

      {/* Screen Header + Export & Print Actions */}
      <div className="no-print bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-[#46922B] uppercase tracking-wide">
              Control Gerencial y Calidad
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
              Métricas de Mantenimiento y Costos Locativos
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Indicadores en tiempo real para auditorías de infraestructura, control presupuestal y junta directiva.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportExcelCsv}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#46922B] hover:bg-[#33701D] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow-xs"
            >
              <Download className="w-4 h-4" />
              Exportar Excel (.csv)
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#213182] hover:bg-[#192563] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow-xs"
            >
              <Printer className="w-4 h-4" />
              Imprimir / PDF Formal
            </button>
          </div>
        </div>

        {/* Multi-currency & FX control strip */}
        <div className="pt-4 border-t border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50/80 p-3 rounded-xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <label
              htmlFor="select-moneda-principal"
              className="text-xs font-extrabold text-slate-800"
            >
              Moneda Principal:
            </label>
            <select
              id="select-moneda-principal"
              value={currency}
              onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-[#213182] focus:outline-hidden focus:ring-2 focus:ring-[#213182]"
            >
              {CURRENCY_LIST.map((code) => (
                <option key={code} value={code}>
                  {code} — {CURRENCY_META[code].name}
                </option>
              ))}
            </select>

            <span className="text-[11px] font-semibold text-slate-600 tabular-nums">
              {activeRateDisplay} ·{' '}
              {ratesState.source === 'api'
                ? 'Tasa diaria automática'
                : ratesState.source === 'manual'
                ? 'Tasa manual personalizada'
                : 'Tasa referencial offline'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isRefreshingRates}
              onClick={() => void handleRefresh()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  isRefreshingRates ? 'animate-spin' : ''
                }`}
              />
              Actualizar tasa
            </button>

            <button
              type="button"
              onClick={handleOpenRateEditor}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-bold text-[#213182] cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Ajustar tasa manual
            </button>

            {ratesState.source === 'manual' && (
              <button
                type="button"
                onClick={() => void onClearManualRates()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 hover:bg-amber-100 text-[11px] font-bold text-amber-800 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Volver a automática
              </button>
            )}
          </div>
        </div>

        {showRateEditor && (
          <form
            onSubmit={handleSaveManual}
            className="p-4 rounded-xl bg-[#EEF1FA]/60 border border-[#213182]/20 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#213182]">
                Ajuste Manual de Tasa de Cambio (equivalente a 1 USD)
              </span>
              <span className="text-[11px] text-slate-500">
                Útil sin internet o con TRM pactada
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {CURRENCY_LIST.filter((c) => c !== 'USD').map((code) => (
                <div key={code}>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {code} por 1 USD
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    required
                    value={draftRates[code]}
                    onChange={(e) =>
                      setDraftRates((prev) => ({
                        ...prev,
                        [code]: Number(e.target.value),
                      }))
                    }
                    className="w-full min-h-[38px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 tabular-nums"
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRateEditor(false)}
                className="px-3 py-1.5 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[#213182] hover:bg-[#192563] text-white text-xs font-bold cursor-pointer"
              >
                Aplicar Tasas Manuales
              </button>
            </div>
          </form>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs print-break-inside-avoid">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold">Tasa de Resolución</span>
            <TrendingUp className="w-4 h-4 text-[#46922B]" />
          </div>
          <div className="text-3xl font-black text-slate-900 tabular-nums">
            {resolutionRate}%
          </div>
          <div className="mt-2 w-full bg-slate-100 h-2 rounded-full overflow-hidden">
            <div
              className="bg-[#46922B] h-full rounded-full transition-all"
              style={{ width: `${resolutionRate}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 mt-2 tabular-nums">
            {verifiedCount} de {totalCount} daños certificados
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs print-break-inside-avoid">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold">
              Gasto Ejecutado ({currency})
            </span>
            <DollarSign className="w-4 h-4 text-[#213182]" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#213182] tabular-nums truncate">
            {formatMoney(totalActualCost, currency, false)}{' '}
            <span className="text-xs font-bold text-slate-500">{currency}</span>
          </div>
          <p className="text-xs text-slate-500 mt-2 tabular-nums">
            Registrado en {documentedCostCount} reparación(es)
          </p>
        </div>

        <button
          type="button"
          onClick={onNavigateToVerifications}
          className="bg-amber-50/70 rounded-2xl p-5 border border-amber-300 shadow-xs cursor-pointer hover:bg-amber-100/70 transition-all text-left print-break-inside-avoid"
        >
          <div className="flex items-center justify-between text-amber-800 mb-2">
            <span className="text-xs font-bold flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              Por Auditar
            </span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-3xl font-black text-amber-950 tabular-nums">
            {pendingVerificationCount}
          </div>
          <p className="text-xs text-amber-800 mt-2 font-medium">
            Zonas reparadas esperando visto bueno de Gerencia →
          </p>
        </button>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs print-break-inside-avoid">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold">Daños Prioridad Alta</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div
            className={`text-3xl font-black tabular-nums ${
              openHighPriorityCount > 0 ? 'text-rose-700' : 'text-[#46922B]'
            }`}
          >
            {openHighPriorityCount}
          </div>
          <p className="text-xs text-slate-500 mt-2">
            {openHighPriorityCount > 0
              ? 'Requieren atención prioritaria'
              : 'Sin daños de prioridad alta activos'}
          </p>
        </div>
      </div>

      {/* Interactive Recharts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bar Chart: Reports & Cost by Zone */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3 print-break-inside-avoid">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900">
              Reportes e Inversión por Zona (A–E)
            </h3>
            <span className="text-xs text-slate-400 font-medium">
              {currency}
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={zoneChartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="zone" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis yAxisId="left" allowDecimals={false} tick={{ fontSize: 11, fill: '#213182' }} />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 10, fill: '#46922B' }}
                  tickFormatter={(v) =>
                    Number(v) >= 1000000
                      ? `${(Number(v) / 1000000).toFixed(1)}M`
                      : Number(v) >= 1000
                      ? `${Math.round(Number(v) / 1000)}k`
                      : String(v)
                  }
                />
                <Tooltip
                  formatter={(value, name) =>
                    name === 'Costo'
                      ? [formatMoney(Number(value), currency), 'Gasto']
                      : [value, 'Reportes']
                  }
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  yAxisId="left"
                  dataKey="reportes"
                  name="Reportes"
                  fill="#213182"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  yAxisId="right"
                  dataKey="costo"
                  name="Costo"
                  fill="#46922B"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Donut Chart: Category Distribution */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3 print-break-inside-avoid">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900">
              Distribución por Tipo de Daño
            </h3>
            <span className="text-xs text-slate-400 font-medium">
              Categorías
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryChartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={82}
                  paddingAngle={2}
                  isAnimationActive={false}
                >
                  {categoryChartData.map((_, idx) => (
                    <Cell
                      key={idx}
                      fill={CHART_COLORS[idx % CHART_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip formatter={(val) => [`${val} reporte(s)`, 'Total']} />
                <Legend
                  layout="vertical"
                  align="right"
                  verticalAlign="middle"
                  wrapperStyle={{ fontSize: 11, maxWidth: '48%' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Area Chart: Monthly Cost Curve */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3 lg:col-span-2 print-break-inside-avoid">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900">
              Evolución Mensual de Gastos de Reparación ({currency})
            </h3>
            <span className="text-xs text-slate-400 font-medium">
              Tendencia histórica
            </span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={monthlyChartData}
                margin={{ top: 10, right: 16, left: 4, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="afcCostGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#213182" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#213182" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="mes" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickFormatter={(v) =>
                    Number(v) >= 1000000
                      ? `${(Number(v) / 1000000).toFixed(1)}M`
                      : Number(v) >= 1000
                      ? `${Math.round(Number(v) / 1000)}k`
                      : String(v)
                  }
                />
                <Tooltip
                  formatter={(value, name) =>
                    name === 'Gasto'
                      ? [formatMoney(Number(value), currency), 'Gasto']
                      : [value, 'Reportes']
                  }
                />
                <Area
                  type="monotone"
                  dataKey="costo"
                  name="Gasto"
                  stroke="#213182"
                  strokeWidth={2.5}
                  fill="url(#afcCostGrad)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Executive Detail Summary Table (Great for Boardroom & Print) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden print-break-inside-avoid">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Resumen Detallado de Reportes y Costos ({reports.length})
            </h3>
            <p className="text-[11px] text-slate-500">
              Montos expresados en {CURRENCY_META[currency].name} ({currency})
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-4 font-bold">Código</th>
                <th className="py-2.5 px-4 font-bold">Zona / Válvula</th>
                <th className="py-2.5 px-4 font-bold">Descripción / Categoría</th>
                <th className="py-2.5 px-4 font-bold">Estado</th>
                <th className="py-2.5 px-4 font-bold text-right">
                  Costo Real ({currency})
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reports.slice(0, 50).map((r) => {
                const cost = getReportCostInCurrency(
                  r,
                  'actualCost',
                  currency,
                  ratesState.rates
                );
                return (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono font-bold text-[#213182] whitespace-nowrap">
                      {r.code}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">
                      {r.zone}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-slate-900">
                        {r.title}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {r.category}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-bold uppercase text-[11px] text-slate-700 whitespace-nowrap">
                      {r.status.replace('_', ' ')}
                    </td>
                    <td className="py-2.5 px-4 text-right font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
                      {typeof r.actualCost === 'number'
                        ? formatMoney(cost, currency)
                        : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
