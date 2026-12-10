import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileUp,
  IdCard,
  Plus,
  Printer,
  RefreshCw,
  Search,
} from 'lucide-react';
import { OperarioRosterEntry, User } from '../types';
import {
  IssuedCarnet,
  StaffImportResult,
  formatCedula,
  formatHireDate,
  isCedulaCode,
  normalizeCedula,
  parseStaffCsv,
} from '../services/carnet';
import {
  createOperarioWithCarnetClient,
  reissueCarnetClient,
  setOperarioActiveClient,
  toggleOperarioActiveClient,
} from '../services/cloudDb';
import { CarnetPrintSheet } from './CarnetPrintSheet';

const DEFAULT_AREA = 'Operario Agrícola';
/** Carnets emitidos y aún sin imprimir: sobreviven si se cierra la ventana (solo esta pestaña). */
const PENDING_KEY = 'afc-carnets-pendientes';

function loadPending(): IssuedCarnet[] {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    const value = raw ? JSON.parse(raw) : [];
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

interface StaffCarnetsPanelProps {
  currentUser: User;
  operarioRoster: OperarioRosterEntry[];
  onNotify: (msg: string) => void;
}

export const StaffCarnetsPanel: React.FC<StaffCarnetsPanelProps> = ({
  currentUser,
  operarioRoster,
  onNotify,
}) => {
  const [cedula, setCedula] = useState('');
  const [name, setName] = useState('');
  const [hireDate, setHireDate] = useState('');
  const [area, setArea] = useState(DEFAULT_AREA);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [importResult, setImportResult] = useState<StaffImportResult | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const [issued, setIssued] = useState<IssuedCarnet[]>(loadPending);
  const [showPrint, setShowPrint] = useState(false);
  const [search, setSearch] = useState('');

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkArea, setBulkArea] = useState(DEFAULT_AREA);
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(null);
  const rosterRef = useRef(operarioRoster);
  rosterRef.current = operarioRoster;

  useEffect(() => {
    try {
      if (issued.length) sessionStorage.setItem(PENDING_KEY, JSON.stringify(issued));
      else sessionStorage.removeItem(PENDING_KEY);
    } catch {
      /* sin almacenamiento: quedan solo en memoria */
    }
  }, [issued]);

  useEffect(() => {
    if (!issued.length) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [issued.length]);

  /** Cédulas que ya tienen un carnet activo. */
  const activeByCedula = useMemo(() => {
    const map = new Map<string, OperarioRosterEntry>();
    for (const op of operarioRoster) {
      if (op.active && isCedulaCode(op.employeeCode)) map.set(op.employeeCode, op);
    }
    return map;
  }, [operarioRoster]);

  const maxVersionByCedula = useMemo(() => {
    const map = new Map<string, number>();
    for (const op of operarioRoster) {
      if (!isCedulaCode(op.employeeCode)) continue;
      map.set(op.employeeCode, Math.max(map.get(op.employeeCode) || 0, op.carnetVersion || 1));
    }
    return map;
  }, [operarioRoster]);

  const pendingRows = useMemo(
    () => (importResult ? importResult.rows.filter((r) => !activeByCedula.has(r.cedula)) : []),
    [importResult, activeByCedula]
  );

  /**
   * Deja activo solo el carnet recién emitido de esa cédula: anula cualquier
   * otro que siga activo (por ejemplo, si la lista se importó dos veces).
   */
  const retireOtherCarnets = async (cedulaCode: string, keepUid: string) => {
    const others = rosterRef.current.filter(
      (o) => o.employeeCode === cedulaCode && o.id !== keepUid && o.active
    );
    for (const o of others) {
      await setOperarioActiveClient(o, false);
    }
  };

  const addIssued = (c: IssuedCarnet) => {
    setIssued((prev) => [...prev, c]);
    void retireOtherCarnets(c.cedula, c.uid).catch((err) =>
      setError(
        `Se emitió el carnet de ${c.name}, pero no se pudo anular el anterior: ${
          err instanceof Error ? err.message : 'error desconocido'
        }. Desactívalo a mano en la lista.`
      )
    );
  };

  /** Personas con más de un carnet activo (debe haber uno solo por cédula). */
  const duplicateGroups = useMemo(() => {
    const byCedula = new Map<string, OperarioRosterEntry[]>();
    for (const op of operarioRoster) {
      if (!op.active || !isCedulaCode(op.employeeCode)) continue;
      byCedula.set(op.employeeCode, [...(byCedula.get(op.employeeCode) || []), op]);
    }
    return [...byCedula.values()].filter((list) => list.length > 1);
  }, [operarioRoster]);

  const handleFixDuplicates = async () => {
    setBusy(true);
    setError(null);
    try {
      for (const group of duplicateGroups) {
        const newest = [...group].sort(
          (a, b) => (b.carnetVersion || 1) - (a.carnetVersion || 1)
        )[0];
        for (const o of group) {
          if (o.id !== newest.id) await setOperarioActiveClient(o, false);
        }
      }
      onNotify('Listo: cada persona quedó con un solo carnet activo, el más reciente.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron anular los carnets repetidos.');
    } finally {
      setBusy(false);
    }
  };

  /** Solo se imprimen carnets que siguen activos (los anulados ya no sirven). */
  const printable = useMemo(
    () =>
      issued.filter((c) => {
        const entry = operarioRoster.find((o) => o.id === c.uid);
        return !entry || entry.active;
      }),
    [issued, operarioRoster]
  );
  const voidedPending = issued.length - printable.length;

  const handleAddOne = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const clean = normalizeCedula(cedula);
    if (!clean) {
      setError('La cédula debe tener entre 5 y 12 dígitos.');
      return;
    }
    if (activeByCedula.has(clean)) {
      setError('Esa cédula ya tiene un carnet activo. Usa «Nuevo carnet» en la lista.');
      return;
    }
    setBusy(true);
    try {
      const c = await createOperarioWithCarnetClient(
        currentUser,
        { cedula: clean, name, hireDate, area },
        (maxVersionByCedula.get(clean) || 0) + 1
      );
      addIssued(c);
      onNotify(`Carnet creado para ${c.name}.`);
      setCedula('');
      setName('');
      setHireDate('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el carnet.');
    } finally {
      setBusy(false);
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setImportErrors([]);
    if (/\.xlsx?$/i.test(file.name)) {
      setImportResult(null);
      setError('Abre el Excel y usa «Guardar como» → «CSV (delimitado por comas)», y sube ese archivo.');
      return;
    }
    let text = await file.text();
    // Excel en Windows suele guardar el CSV en Windows-1252.
    if (text.includes('�')) {
      text = new TextDecoder('windows-1252').decode(await file.arrayBuffer());
    }
    setImportFileName(file.name);
    setImportResult(parseStaffCsv(text, DEFAULT_AREA));
  };

  const handleRunImport = async () => {
    if (!pendingRows.length) return;
    setBusy(true);
    setError(null);
    const errors: string[] = [];
    setProgress({ done: 0, total: pendingRows.length });
    for (let i = 0; i < pendingRows.length; i++) {
      const row = pendingRows[i];
      try {
        const c = await createOperarioWithCarnetClient(
          currentUser,
          { cedula: row.cedula, name: row.name, hireDate: row.hireDate, area: row.area },
          (maxVersionByCedula.get(row.cedula) || 0) + 1
        );
        addIssued(c);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Error desconocido';
        errors.push(`${row.name}: ${msg}`);
        if (msg.includes('pausa')) {
          errors.push('Importación detenida. Espera unos minutos y vuelve a importar el mismo archivo: los que ya quedaron se saltan solos.');
          break;
        }
      }
      setProgress({ done: i + 1, total: pendingRows.length });
    }
    setImportErrors(errors);
    setBusy(false);
    setImportResult(null);
    onNotify('Importación terminada. Imprime los carnets antes de cerrar.');
  };

  const handleReissue = async (op: OperarioRosterEntry) => {
    setError(null);
    setBusy(true);
    try {
      const c = await reissueCarnetClient(currentUser, op);
      addIssued(c);
      onNotify(`Carnet nuevo para ${op.name}. El anterior quedó inactivo.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo emitir el carnet nuevo.');
    } finally {
      setBusy(false);
    }
  };

  const handleBulkReissue = async () => {
    const ids = [...selected];
    if (!ids.length) return;
    setBusy(true);
    setError(null);
    setImportErrors([]);
    const errors: string[] = [];
    setBulkProgress({ done: 0, total: ids.length });
    for (let i = 0; i < ids.length; i++) {
      const entry = rosterRef.current.find((o) => o.id === ids[i]);
      if (entry && entry.active && isCedulaCode(entry.employeeCode)) {
        try {
          addIssued(await reissueCarnetClient(currentUser, entry, { area: bulkArea }));
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Error desconocido';
          errors.push(`${entry.name}: ${msg}`);
          if (msg.includes('pausa')) {
            errors.push(
              'Detenido. Espera unos minutos, vuelve a seleccionar a los que siguen en la versión anterior y continúa.'
            );
            break;
          }
        }
      }
      setBulkProgress({ done: i + 1, total: ids.length });
    }
    setImportErrors(errors);
    setSelected(new Set());
    setBusy(false);
    onNotify('Carnets nuevos emitidos. Imprímelos antes de cerrar.');
  };

  const handleToggle = async (op: OperarioRosterEntry) => {
    setError(null);
    try {
      await toggleOperarioActiveClient(op);
      onNotify(`${op.name} quedó ${op.active ? 'inactivo' : 'activo'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar el estado.');
    }
  };

  const visibleRoster = useMemo(() => {
    const q = search.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    return [...operarioRoster]
      .filter(
        (op) =>
          !q ||
          op.name.toLowerCase().includes(q) ||
          (digits.length >= 3 && op.employeeCode.includes(digits))
      )
      .sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
  }, [operarioRoster, search]);

  const selectable = visibleRoster.filter((op) => op.active && isCedulaCode(op.employeeCode));
  const allSelected = selectable.length > 0 && selectable.every((op) => selected.has(op.id));
  const toggleSelected = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const inputCls =
    'min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs w-full';

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-[#EDF7E8]/60 border border-[#46922B]/25 space-y-4">
        <div className="space-y-0.5">
          <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
            <IdCard className="w-4 h-4 text-[#33701D]" />
            2. Personal de campo con carnet (cédula + QR)
          </h3>
          <p className="text-[11px] text-slate-600">
            Cada trabajador entra escaneando su carnet y escribiendo su cédula. La clave del QR no se
            guarda: imprime los carnets al crearlos. Si uno se pierde, usa «Nuevo carnet» y el
            anterior deja de servir.
          </p>
        </div>

        <form onSubmit={handleAddOne} className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              required
              type="text"
              inputMode="numeric"
              value={cedula}
              onChange={(e) => setCedula(e.target.value.replace(/\D/g, '').slice(0, 12))}
              placeholder="Cédula (solo números)"
              className={`${inputCls} font-mono`}
            />
            <input
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nombre completo"
              className={inputCls}
            />
            <label className="text-[11px] font-bold text-slate-600">
              Fecha de ingreso
              <input
                required
                type="date"
                value={hireDate}
                onChange={(e) => setHireDate(e.target.value)}
                className={`${inputCls} mt-1 font-normal`}
              />
            </label>
            <label className="text-[11px] font-bold text-slate-600">
              Área
              <input
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="Cosecha, Podas, Mantenimiento…"
                className={`${inputCls} mt-1 font-normal`}
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#46922B] hover:bg-[#33701D] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Crear y generar carnet
          </button>
        </form>

        <div className="pt-3 border-t border-[#46922B]/20 space-y-2">
          <p className="text-[11px] text-slate-700">
            <b>Importar una lista:</b> archivo CSV con columnas de nombre, cédula (o
            identificación), fecha de ingreso y, si la hay, área. Desde Excel: «Guardar como» → «CSV».
          </p>
          <input ref={fileRef} type="file" accept=".csv,text/csv,.xlsx,.xls" className="hidden" onChange={(e) => void handleFile(e)} />
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#46922B]/50 bg-white hover:bg-[#EDF7E8] disabled:opacity-60 text-[#1F4A11] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileUp className="w-4 h-4" />
            Elegir archivo CSV
          </button>

          {importResult && (
            <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2 text-xs">
              <p className="font-bold text-slate-900">{importFileName}</p>
              <ul className="text-slate-700 space-y-0.5">
                <li>{importResult.rows.length} trabajador(es) leídos.</li>
                {importResult.rows.length - pendingRows.length > 0 && (
                  <li>
                    {importResult.rows.length - pendingRows.length} ya tienen carnet activo y se
                    saltan.
                  </li>
                )}
                <li className="font-bold text-[#1F4A11]">{pendingRows.length} carnet(s) por crear.</li>
              </ul>
              {importResult.errors.length > 0 && (
                <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 max-h-28 overflow-auto">
                  {importResult.errors.map((e) => (
                    <p key={e}>{e}</p>
                  ))}
                </div>
              )}
              <button
                type="button"
                disabled={busy || pendingRows.length === 0}
                onClick={() => void handleRunImport()}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#46922B] hover:bg-[#33701D] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
              >
                Crear {pendingRows.length} carnet(s)
              </button>
            </div>
          )}

          {progress && busy && (
            <div className="space-y-1">
              <p className="text-[11px] font-bold text-slate-700">
                Creando carnets… {progress.done} de {progress.total}. No cierres esta ventana.
              </p>
              <div className="h-2 rounded-full bg-white border border-slate-200 overflow-hidden">
                <div
                  className="h-full bg-[#46922B] transition-all"
                  style={{ width: `${(progress.done / Math.max(progress.total, 1)) * 100}%` }}
                />
              </div>
            </div>
          )}

          {importErrors.length > 0 && (
            <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-xs max-h-32 overflow-auto">
              {importErrors.map((e) => (
                <p key={e}>{e}</p>
              ))}
            </div>
          )}
        </div>

        {error && (
          <p className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
            {error}
          </p>
        )}

        {issued.length > 0 && (
          <div className="p-3 rounded-xl bg-[#213182] text-white flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold">
              {printable.length} carnet(s) nuevos sin imprimir. Imprímelos antes de cerrar esta ventana.
              {voidedPending > 0
                ? ` (${voidedPending} ya anulados no se imprimen.)`
                : ''}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPrint(true)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white text-[#213182] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Ver e imprimir carnets
              </button>
              <button
                type="button"
                onClick={() => setIssued([])}
                title="Quita la lista cuando ya guardaste el PDF; después no se pueden volver a imprimir"
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-white/50 text-white text-[11px] font-bold cursor-pointer hover:bg-white/10"
              >
                Ya guardé el PDF
              </button>
            </div>
          </div>
        )}
      </div>

      {duplicateGroups.length > 0 && (
        <div className="p-3 rounded-xl border border-amber-300 bg-amber-50 text-amber-950 text-xs space-y-2">
          <p className="font-bold">
            {duplicateGroups.length} persona(s) tienen más de un carnet activo. Solo el más reciente
            debería servir.
          </p>
          <ul className="list-disc pl-4 space-y-0.5">
            {duplicateGroups.map((g) => (
              <li key={g[0].employeeCode}>
                {g[0].name}: carnets{' '}
                {g
                  .map((o) => `v${o.carnetVersion || 1}`)
                  .sort()
                  .join(', ')}
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleFixDuplicates()}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
          >
            Dejar solo el carnet más reciente
          </button>
        </div>
      )}

      {operarioRoster.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-slate-700">
              Personal de campo ({operarioRoster.filter((o) => o.active).length} activos)
            </h4>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar nombre o cédula"
                className="min-h-[34px] pl-8 pr-3 py-1 rounded-lg border border-slate-300 text-xs w-52"
              />
            </div>
          </div>
          {selectable.length > 0 && (
            <label className="flex items-center gap-2 text-[11px] font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={() =>
                  setSelected(allSelected ? new Set() : new Set(selectable.map((op) => op.id)))
                }
                className="w-4 h-4 accent-[#213182]"
              />
              Seleccionar los {selectable.length} con carnet activo{search ? ' que se ven' : ''}
            </label>
          )}
          {selected.size > 0 && (
            <div className="p-3 rounded-xl border border-[#213182]/30 bg-[#EEF1FA] space-y-2 text-xs">
              <p className="font-bold text-[#213182]">
                {selected.size} seleccionado(s): emitir carnet nuevo
              </p>
              <label className="block text-[11px] font-bold text-slate-700">
                Área que llevará el carnet nuevo
                <input
                  type="text"
                  value={bulkArea}
                  onChange={(e) => setBulkArea(e.target.value)}
                  className={`${inputCls} mt-1 font-normal`}
                />
              </label>
              <p className="text-[11px] text-slate-600">
                Los carnets actuales de estas personas dejan de servir apenas se emite el nuevo.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy || bulkArea.trim().length < 2}
                  onClick={() => void handleBulkReissue()}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#213182] hover:bg-[#192563] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  Emitir {selected.size} carnet(s) nuevos
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setSelected(new Set())}
                  className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
          {bulkProgress && busy && (
            <div className="space-y-1">
              <p className="text-[11px] font-bold text-slate-700">
                Emitiendo carnets… {bulkProgress.done} de {bulkProgress.total}. No cierres esta ventana.
              </p>
              <div className="h-2 rounded-full bg-white border border-slate-200 overflow-hidden">
                <div
                  className="h-full bg-[#213182] transition-all"
                  style={{ width: `${(bulkProgress.done / Math.max(bulkProgress.total, 1)) * 100}%` }}
                />
              </div>
            </div>
          )}
          <div className="space-y-1.5 max-h-[420px] overflow-auto">
            {visibleRoster.map((op) => {
              const hasCarnet = isCedulaCode(op.employeeCode);
              return (
                <div
                  key={op.id}
                  className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                    op.active ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50 opacity-70'
                  }`}
                >
                  <div className="min-w-0 flex items-start gap-2">
                    {hasCarnet && op.active && (
                      <input
                        type="checkbox"
                        checked={selected.has(op.id)}
                        onChange={() => toggleSelected(op.id)}
                        aria-label={`Seleccionar a ${op.name}`}
                        className="w-4 h-4 mt-0.5 accent-[#213182] shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                    <span className="font-bold text-slate-900">{op.name}</span>
                    <div className="text-[11px] text-slate-500 truncate">
                      {hasCarnet ? `C.C. ${formatCedula(op.employeeCode)}` : `Código ${op.employeeCode}`}
                      {' · '}
                      {op.department}
                      {op.hireDate ? ` · Ingreso ${formatHireDate(op.hireDate)}` : ''}
                      {' · '}
                      {hasCarnet ? `Carnet v${op.carnetVersion || 1}` : 'PIN (sin carnet)'}
                    </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {hasCarnet && op.active && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleReissue(op)}
                        title="Emitir un carnet nuevo; el actual deja de servir"
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-[#213182]/30 text-[#213182] hover:bg-[#EEF1FA] disabled:opacity-60 cursor-pointer inline-flex items-center gap-1"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Nuevo carnet
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleToggle(op)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        op.active ? 'bg-[#EDF7E8] text-[#33701D]' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {op.active ? 'Activo' : 'Inactivo'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showPrint && (
        <CarnetPrintSheet carnets={printable} onClose={() => setShowPrint(false)} />
      )}
    </div>
  );
};
