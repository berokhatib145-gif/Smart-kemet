import React, { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Trash2, X } from 'lucide-react';
import { AVATAR_COLOR_SWATCHES, getContrastTextColor, getInitials } from '../services/config';
import { compressAvatarFile } from '../services/mediaStore';
import type { AvatarConfig, Language } from '../services/types';
import { TRANSLATIONS } from '../i18n/translations';

interface AvatarCustomizerProps {
  open: boolean;
  language: Language;
  name: string;
  value: AvatarConfig;
  onClose: () => void;
  onApply: (next: AvatarConfig) => void;
}

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sNorm * Math.min(lNorm, 1 - lNorm);
  const f = (n: number) =>
    lNorm - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (x: number) =>
    Math.round(255 * x)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`.toUpperCase();
}

/**
 * Exact compact Avatar Customizer popover matching PDF Pages 5 & 13:
 * Top row: rainbow color wheel icon button + image upload icon button.
 * Clicking the rainbow wheel expands the interactive color wheel & swatches.
 * Bottom: solid dark maroon "Submit" pill button.
 */
export const AvatarCustomizer: React.FC<AvatarCustomizerProps> = ({
  open,
  language,
  name,
  value,
  onClose,
  onApply,
}) => {
  const t = TRANSLATIONS[language];
  const [draft, setDraft] = useState<AvatarConfig>(value);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [wheelExpanded, setWheelExpanded] = useState(false);
  const wheelRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    if (open) {
      setDraft(value);
      setError(null);
      setWheelExpanded(false);
    }
  }, [open, value]);

  useEffect(() => {
    if (!open || !wheelExpanded) return;
    const canvas = wheelRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const radius = size / 2;
    ctx.clearRect(0, 0, size, size);

    for (let angle = 0; angle < 360; angle += 1) {
      const startAngle = ((angle - 1) * Math.PI) / 180;
      const endAngle = ((angle + 1) * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(radius, radius);
      ctx.arc(radius, radius, radius, startAngle, endAngle);
      ctx.closePath();
      const grad = ctx.createRadialGradient(radius, radius, 0, radius, radius, radius);
      grad.addColorStop(0, '#F5F2EF');
      grad.addColorStop(0.65, `hsl(${angle}, 88%, 55%)`);
      grad.addColorStop(1, `hsl(${angle}, 82%, 34%)`);
      ctx.fillStyle = grad;
      ctx.fill();
    }
  }, [open, wheelExpanded]);

  if (!open) return null;

  const pickColorFromPointer = (clientX: number, clientY: number) => {
    const canvas = wheelRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const maxR = rect.width / 2;
    const dist = Math.min(Math.sqrt(dx * dx + dy * dy), maxR);
    const ratio = dist / maxR;
    let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (angle < 0) angle += 360;
    const saturation = Math.round(ratio * 88);
    const lightness = Math.round(96 - ratio * 56);
    setDraft((prev) => ({ ...prev, color: hslToHex(angle, saturation, lightness) }));
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError(t.errors.ERR_GENERIC);
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const dataUrl = await compressAvatarFile(file, 280);
      setDraft((prev) => ({ ...prev, imageUrl: dataUrl, imageId: null }));
    } catch {
      setError(t.errors.ERR_GENERIC);
    } finally {
      setUploading(false);
    }
  };

  const initial = getInitials(name);
  const contrastText = getContrastTextColor(draft.color || '#F5F2EF');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={t.avatarCustomizerTitle}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[270px] rounded-[28px] bg-[#0C004D] shadow-[0_20px_50px_rgba(0,0,0,0.6)] p-4 animate-smke-pop"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top circular preview + close */}
        <div className="flex items-center justify-between mb-3.5">
          <div className="flex items-center gap-2.5">
            <div
              style={{ backgroundColor: draft.color || '#F5F2EF', color: contrastText }}
              className="w-12 h-12 rounded-full overflow-hidden flex items-center justify-center font-display font-bold text-xl shadow-md"
            >
              {draft.imageUrl ? (
                <img
                  src={draft.imageUrl}
                  alt={name || 'Avatar preview'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span>{initial}</span>
              )}
            </div>
            {draft.imageUrl && (
              <button
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, imageUrl: null, imageId: null }))}
                aria-label={t.removePhoto}
                title={t.removePhoto}
                className="w-8 h-8 rounded-full bg-[#0A0040] hover:bg-[#BA0606] text-white inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="w-8 h-8 rounded-full text-[#F5F2EF]/75 hover:text-white hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Exact PDF Pages 5 & 13 action row: Rainbow Wheel button + Gallery Upload pill */}
        <div className="flex items-center gap-2.5 mb-3">
          <button
            type="button"
            onClick={() => setWheelExpanded((v) => !v)}
            aria-label={t.chooseAvatarColor}
            title={t.chooseAvatarColor}
            className={`w-12 h-12 rounded-full shrink-0 shadow-md transition-transform hover:scale-105 cursor-pointer ${
              wheelExpanded ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0C004D]' : ''
            }`}
            style={{
              background:
                'conic-gradient(#ff3b30, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff2d55, #ff3b30)',
            }}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            aria-label={t.uploadPhoto}
            title={t.uploadPhoto}
            className="flex-1 h-12 rounded-full bg-[#0A0042] hover:bg-[#080036] text-white inline-flex items-center justify-center shadow-inner transition-colors cursor-pointer"
          >
            <ImageIcon className="w-6 h-6 stroke-[1.9]" />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {/* Expanded interactive color wheel & swatches */}
        {wheelExpanded && (
          <div className="flex flex-col items-center gap-3 py-2 mb-3">
            <canvas
              ref={wheelRef}
              width={156}
              height={156}
              className="w-[144px] h-[144px] rounded-full cursor-crosshair touch-none shadow-md"
              onPointerDown={(e) => {
                draggingRef.current = true;
                (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
                pickColorFromPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (!draggingRef.current) return;
                pickColorFromPointer(e.clientX, e.clientY);
              }}
              onPointerUp={() => {
                draggingRef.current = false;
              }}
              onPointerCancel={() => {
                draggingRef.current = false;
              }}
            />

            <div className="grid grid-cols-5 gap-2 w-full">
              {AVATAR_COLOR_SWATCHES.map((swatch) => {
                const selected = draft.color?.toUpperCase() === swatch.toUpperCase();
                return (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, color: swatch }))}
                    style={{ backgroundColor: swatch }}
                    aria-label={`Color ${swatch}`}
                    className={`h-7 w-full rounded-full cursor-pointer transition-transform ${
                      selected
                        ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0C004D] scale-105'
                        : 'hover:scale-105'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        )}

        {error && <p className="text-xs text-[#FFBABA] text-center mb-2">{error}</p>}

        {/* Exact PDF Pages 5 & 13 dark maroon Submit pill */}
        <button
          type="button"
          onClick={() => {
            onApply(draft);
            onClose();
          }}
          className="w-full min-h-[46px] rounded-full bg-[#0D0052] hover:bg-[#070030] text-white font-display font-bold text-sm shadow-md transition-colors cursor-pointer"
        >
          {t.applyAvatar}
        </button>
      </div>
    </div>
  );
};
