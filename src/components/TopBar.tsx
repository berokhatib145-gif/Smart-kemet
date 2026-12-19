import React from 'react';
import { BrandLockup } from './BrandMark';
import type { Language } from '../services/types';

interface TopBarProps {
  language: Language;
  onLogoClick: () => void;
  onOpenDrawer: () => void;
}

/**
 * Exact frameless Top Bar matching PDF Pages 6, 8, and 9:
 * Brand lockup and crisp 3-bar hamburger sit directly on the PDF background.
 */
export const TopBar: React.FC<TopBarProps> = ({
  language,
  onLogoClick,
  onOpenDrawer,
}) => {
  return (
    <header className="relative z-30 w-full bg-transparent">
      <div className="max-w-3xl mx-auto px-5 sm:px-6 pt-5 pb-3 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onLogoClick}
          className="flex items-center cursor-pointer hover:opacity-95 transition-opacity shrink-0"
          aria-label="Smart kemet home"
        >
          <BrandLockup language={language} size="sm" />
        </button>

        <button
          type="button"
          onClick={onOpenDrawer}
          aria-label="Open menu"
          className="min-h-[44px] min-w-[44px] inline-flex flex-col items-end justify-center gap-[7px] rounded-full hover:opacity-80 transition-opacity cursor-pointer shrink-0 px-1"
        >
          <span className="block w-8 h-[3px] bg-white rounded-[1px]" />
          <span className="block w-8 h-[3px] bg-white rounded-[1px]" />
          <span className="block w-8 h-[3px] bg-white rounded-[1px]" />
        </button>
      </div>
    </header>
  );
};
