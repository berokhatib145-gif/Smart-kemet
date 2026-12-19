import React from 'react';
import type { Language } from '../services/types';

interface SmkeMarkProps {
  size?: number;
  animated?: boolean;
  className?: string;
}

/**
 * Exact original SMKE geometric emblem extracted directly from Page 1 of the Smart kemet PDF.
 */
export const SmkeMark: React.FC<SmkeMarkProps> = ({
  size = 64,
  animated = false,
  className = '',
}) => {
  return (
    <span
      dir="ltr"
      className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
    >
      <img
        src="/assets/brand/smke-mark.png"
        alt="SMKE"
        width={size}
        height={size}
        draggable={false}
        style={{ width: size, height: size }}
        className={`object-contain pointer-events-none ${
          animated ? 'animate-smke-mark' : ''
        }`}
      />
    </span>
  );
};

interface BrandLockupProps {
  language?: Language;
  size?: 'sm' | 'md' | 'lg';
  animated?: boolean;
  className?: string;
}

/**
 * Exact original horizontal brand lockup extracted directly from Page 2 of the PDF
 * (aspect ratio 1012x486 -> 2.082:1): identical font, spacing, divider, and proportions.
 */
export const BrandLockup: React.FC<BrandLockupProps> = ({
  size = 'sm',
  animated = false,
  className = '',
}) => {
  const sizeClass = {
    sm: 'h-[48px] sm:h-[52px] w-auto',
    md: 'h-[112px] sm:h-[126px] w-auto max-w-[78vw]',
    lg: 'h-auto w-[min(320px,78vw)] sm:w-[340px]',
  }[size];

  return (
    <span
      dir="ltr"
      className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
    >
      <img
        src="/assets/brand/smke-lockup.png"
        alt="SMKE — Smart kemet, raising archaeological awareness"
        draggable={false}
        className={`${sizeClass} object-contain pointer-events-none ${
          animated ? 'animate-smke-mark' : ''
        }`}
      />
    </span>
  );
};
