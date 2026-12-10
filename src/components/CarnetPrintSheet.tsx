import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { Printer, X } from 'lucide-react';
import { COMPANY_LOGO_URL, COMPANY_NAME } from '../data/seedData';
import { IssuedCarnet, formatCedula, formatHireDate } from '../services/carnet';

interface CarnetPrintSheetProps {
  carnets: IssuedCarnet[];
  onClose: () => void;
}

/**
 * Hoja de carnets tamaño tarjeta (8,6 × 5,4 cm), 8 por hoja carta.
 * Se imprime con el diálogo del navegador (o "Guardar como PDF").
 */
export const CarnetPrintSheet: React.FC<CarnetPrintSheetProps> = ({ carnets, onClose }) => {
  const [svgs, setSvgs] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    void Promise.all(
      carnets.map(async (c) => {
        const svg = await QRCode.toString(c.qrPayload, {
          type: 'svg',
          errorCorrectionLevel: 'M',
          margin: 0,
        });
        return [c.qrPayload, svg] as const;
      })
    ).then((pairs) => {
      if (!cancelled) setSvgs(Object.fromEntries(pairs));
    });
    return () => {
      cancelled = true;
    };
  }, [carnets]);

  useEffect(() => {
    document.body.classList.add('afc-printing-carnets');
    return () => document.body.classList.remove('afc-printing-carnets');
  }, []);

  const ready = carnets.every((c) => svgs[c.qrPayload]);

  return createPortal(
    <div id="carnet-print-root" className="fixed inset-0 z-[80] bg-slate-100 overflow-auto">
      <div className="carnet-toolbar sticky top-0 z-10 bg-white border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-extrabold text-slate-900">
            {carnets.length} carnet(s) listos para imprimir
          </p>
          <p className="text-[11px] text-slate-600">
            Imprime en hoja carta al 100 % o elige «Guardar como PDF». Por seguridad la clave del
            QR no se guarda: si se pierde este archivo, emite un carnet nuevo.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!ready}
            onClick={() => window.print()}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#213182] hover:bg-[#192563] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            {ready ? 'Imprimir / Guardar PDF' : 'Preparando QR...'}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-300 bg-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="carnet-sheet">
        {carnets.map((c) => (
          <div key={c.qrPayload} className="carnet-card">
            <div className="carnet-band">
              <img src={COMPANY_LOGO_URL} alt="" className="carnet-logo" />
              <span>{COMPANY_NAME}</span>
            </div>
            <div className="carnet-body">
              <div className="carnet-info">
                <p className="carnet-name">{c.name}</p>
                <p className="carnet-line">
                  <b>C.C.</b> {formatCedula(c.cedula)}
                </p>
                <p className="carnet-line">{c.area}</p>
                <p className="carnet-line">
                  <b>Ingreso:</b> {formatHireDate(c.hireDate)}
                </p>
              </div>
              <div
                className="carnet-qr"
                dangerouslySetInnerHTML={{ __html: svgs[c.qrPayload] || '' }}
              />
            </div>
            <div className="carnet-foot">
              Carnet personal e intransferible{c.version > 1 ? ` · v${c.version}` : ''}
            </div>
          </div>
        ))}
      </div>
    </div>,
    document.body
  );
};
