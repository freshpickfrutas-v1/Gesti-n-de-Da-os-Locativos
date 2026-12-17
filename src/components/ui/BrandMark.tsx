import React from 'react';
import { COMPANY_LOGO_URL, COMPANY_NAME } from '../../data/seedData';

/** Logo de la empresa con el nombre en dos líneas, separado por una raya. */
export const BrandMark: React.FC<{ compact?: boolean; light?: boolean }> = ({
  compact = false,
  light = false,
}) => (
  <div className="flex items-center gap-2.5 min-w-0">
    <img
      src={COMPANY_LOGO_URL}
      alt={COMPANY_NAME}
      className={`${compact ? 'h-8 w-10' : 'h-11 w-14'} object-contain shrink-0 ${
        light ? 'bg-white/95 rounded-lg p-0.5' : 'mix-blend-multiply'
      }`}
    />
    <span
      className={`w-px self-stretch ${light ? 'bg-white/60' : 'bg-[#1F3A24]/25'} shrink-0`}
      aria-hidden
    />
    <span
      className={`font-extrabold leading-[1.05] tracking-tight ${
        compact ? 'text-[11px]' : 'text-[13px]'
      } ${light ? 'text-white' : 'text-[#1F3A24]'}`}
    >
      ANDEAN FRUIT
      <br />
      COMPANY SAS
    </span>
  </div>
);
