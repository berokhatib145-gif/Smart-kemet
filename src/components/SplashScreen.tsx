import React, { useEffect, useState } from 'react';
import { BrandLockup, SmkeMark } from './BrandMark';
import type { Language } from '../services/types';
import { TRANSLATIONS } from '../i18n/translations';

interface SplashScreenProps {
  language: Language;
  onComplete: () => void;
}

/**
 * Two-stage splash animation mirroring PDF Pages 1 -> 2:
 * Stage 1: Centered geometric SMKE square mark reveals with scale/fade
 * Stage 2: Expands into horizontal lockup (SMKE | Smart kemet / raising archaeological awareness)
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({ language, onComplete }) => {
  const t = TRANSLATIONS[language];
  const [stage, setStage] = useState<'mark' | 'lockup' | 'exit'>('mark');

  useEffect(() => {
    const t1 = window.setTimeout(() => setStage('lockup'), 1100);
    const t2 = window.setTimeout(() => setStage('exit'), 2700);
    const t3 = window.setTimeout(() => onComplete(), 3150);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center kemet-canvas px-6 transition-opacity duration-500 ${
        stage === 'exit' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle Skip action */}
      <button
        type="button"
        onClick={onComplete}
        className="absolute top-6 end-6 min-h-[40px] px-4 rounded-full bg-[#F5F2EF]/10 hover:bg-[#F5F2EF]/18 text-[#F5F2EF]/90 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
      >
        {t.skip}
      </button>

      <div className="flex items-center justify-center min-h-[160px]">
        {stage === 'mark' ? (
          <div className="flex items-center justify-center text-[#F5F2EF]">
            <SmkeMark size={136} animated />
          </div>
        ) : (
          <div className="flex items-center justify-center">
            <BrandLockup
              language={language}
              size={typeof window !== 'undefined' && window.innerWidth < 400 ? 'md' : 'lg'}
              animated
            />
          </div>
        )}
      </div>
    </div>
  );
};
