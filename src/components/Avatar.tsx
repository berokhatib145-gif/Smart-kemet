import React, { useEffect, useState } from 'react';
import { getContrastTextColor, getInitials } from '../services/config';
import { getMediaUrl } from '../services/mediaStore';
import type { AvatarConfig } from '../services/types';

interface AvatarProps {
  name: string;
  avatar: AvatarConfig;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
  ring?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-xs',
  sm: 'w-9 h-9 text-sm',
  md: 'w-11 h-11 text-base',
  lg: 'w-14 h-14 text-xl',
  xl: 'w-20 h-20 text-3xl',
  '2xl': 'w-28 h-28 text-4xl',
};

export const Avatar: React.FC<AvatarProps> = ({
  name,
  avatar,
  size = 'md',
  className = '',
  ring = false,
  onClick,
  ariaLabel,
}) => {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(avatar.imageUrl || null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setImgFailed(false);
    if (avatar.imageUrl) {
      setResolvedUrl(avatar.imageUrl);
      return;
    }
    if (avatar.imageId) {
      getMediaUrl(avatar.imageId).then((url) => {
        if (active) setResolvedUrl(url);
      });
    } else {
      setResolvedUrl(null);
    }
    return () => {
      active = false;
    };
  }, [avatar.imageId, avatar.imageUrl]);

  const bgColor = avatar.color || '#F5F2EF';
  const textColor = getContrastTextColor(bgColor);
  const initial = getInitials(name);
  const showImage = Boolean(resolvedUrl && !imgFailed);

  const sharedClasses = `relative inline-flex items-center justify-center rounded-full overflow-hidden shrink-0 font-display font-bold select-none transition-transform duration-150 ${
    SIZE_CLASSES[size]
  } ${ring ? 'ring-2 ring-[#F5F2EF]/90 ring-offset-2 ring-offset-[#0D0052]' : ''} ${className}`;

  const content = showImage ? (
    <img
      src={resolvedUrl!}
      alt={name || 'Avatar'}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className="w-full h-full object-cover"
    />
  ) : (
    <span>{initial}</span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel || name || 'Customize avatar'}
        style={{ backgroundColor: bgColor, color: textColor }}
        className={`${sharedClasses} cursor-pointer hover:scale-[1.03] active:scale-[0.97]`}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      style={{ backgroundColor: bgColor, color: textColor }}
      className={sharedClasses}
      aria-label={ariaLabel || name}
    >
      {content}
    </div>
  );
};
