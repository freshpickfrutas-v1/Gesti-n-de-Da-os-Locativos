import React, { useMemo, useState } from 'react';
import { AlertCircle, HardHat, UserCheck, Wrench, X } from 'lucide-react';
import { MOCK_USERS } from '../data/seedData';
import { DamageReport, StaffDirectoryEntry, User, UserRole } from '../types';
import { publicEmployeeCode } from '../services/carnet';

interface AssignRepairModalProps {
  report: DamageReport;
  currentUser: User;
  staffDirectory: StaffDirectoryEntry[];
  isCloudAuthenticated: boolean;
  onClose: () => void;
  onConfirmAssign: (
    reportId: string,
    assignee: {
      uid: string;
      name: string;
      role: UserRole;
      note?: string;
    }
  ) => Promise<void>;
}

export const AssignRepairModal: React.FC<AssignRepairModalProps> = ({
  report,
  currentUser,
  staffDirectory,
  isCloudAuthenticated,
  onClose,
  onConfirmAssign,
}) => {
  const candidates = useMemo(() => {
    if (isCloudAuthenticated) {
      const activeList = staffDirectory.filter((s) => s.active !== false);
      if (activeList.length > 0) {
        return [...activeList].sort((a, b) => {
          if (a.role === 'operario' && b.role !== 'operario') return -1;
          if (a.role !== 'operario' && b.role === 'operario') return 1;
          return a.name.localeCompare(b.name);
        });
      }
      return [
        {
          uid: currentUser.uid || currentUser.id,
          name: currentUser.name,
          role: currentUser.role,
          hierarchyLevel: currentUser.hierarchyLevel,
          department: currentUser.department,
          active: true,
        },
      ];
    }

    return MOCK_USERS.filter(
      (u) => u.role === 'operario' || u.role === 'supervisor'
    ).map((u) => ({
      uid: u.uid || u.id,
      name: u.name,
      role: u.role,
      hierarchyLevel: u.hierarchyLevel,
      department: u.department,
      employeeCode: u.employeeCode,
      active: true,
    }));
  }, [staffDirectory, isCloudAuthenticated, currentUser]);

  const [selectedUid, setSelectedUid] = useState<string>(
    report.assignedToUid || candidates[0]?.uid || ''
  );
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedPerson = candidates.find((c) => c.uid === selectedUid);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!selectedPerson) {
      setErrorMsg('Selecciona un operario o encargado para iniciar la reparación.');
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      await onConfirmAssign(report.id, {
        uid: selectedPerson.uid,
        name: publicEmployeeCode(selectedPerson.employeeCode)
          ? `${selectedPerson.name} (${publicEmployeeCode(selectedPerson.employeeCode)})`
          : selectedPerson.name,
        role: selectedPerson.role,
        note: note.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo asignar la tarea. Intenta nuevamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-3xl sm:rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#213182] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-white/15 shrink-0">
              <UserCheck className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold tracking-tight truncate font-['Outfit']">
                Asignar Operario / Iniciar Reparación
              </h2>
              <p className="text-xs text-indigo-200 truncate">
                {report.code} · {report.zone}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-indigo-200 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <span className="font-bold text-slate-900 block">{report.title}</span>
            <span className="text-slate-600">
              El reporte pasará a estado <strong>En Reparación</strong> y aparecerá en las tareas del responsable seleccionado.
            </span>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-800 mb-1.5 flex items-center gap-1.5">
              <HardHat className="w-4 h-4 text-[#46922B]" />
              Responsable o Cuadrilla Asignada *
            </label>
            <select
              value={selectedUid}
              onChange={(e) => {
                setSelectedUid(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-[#213182]"
            >
              {candidates.map((c) => (
                <option key={c.uid} value={c.uid}>
                  {publicEmployeeCode(c.employeeCode) ? `[${publicEmployeeCode(c.employeeCode)}] ` : ''}
                  {c.name} — {c.role === 'operario' ? 'Operario' : c.role === 'supervisor' ? 'Supervisor' : 'Gerencia/Admin'} ({c.department})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Indicaciones o Cuadrilla (Opcional)
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ej: Cuadrilla de riego, revisar presión de válvula y cambiar acople..."
              className="w-full text-xs text-slate-800 p-2.5 rounded-xl border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-[#213182]"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#213182] hover:bg-[#192563] disabled:opacity-60 text-white text-xs font-extrabold shadow-sm cursor-pointer"
            >
              <Wrench className="w-4 h-4" />
              <span>
                {isSubmitting ? 'Asignando...' : 'Pasar a En Reparación'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
