import React, { useEffect, useState } from 'react';
import { Film, Image as ImageIcon } from 'lucide-react';
import { resolveCloudMediaUrl } from '../services/cloudMedia';
import { getMediaUrl } from '../services/mediaStore';
import type { MediaKind } from '../services/types';

interface MediaAssetProps {
  kind: MediaKind;
  mediaId?: string | null;
  mediaUrl?: string | null;
  alt: string;
  className?: string;
  controls?: boolean;
  muted?: boolean;
  autoPlay?: boolean;
  loop?: boolean;
}

/**
 * Renders cloud Firestore / Firebase Storage media, remote http(s) URLs, or local
 * IndexedDB fallback blobs with clean loading & error states.
 */
export const MediaAsset: React.FC<MediaAssetProps> = ({
  kind,
  mediaId,
  mediaUrl,
  alt,
  className = '',
  controls = true,
  muted = false,
  autoPlay = false,
  loop = false,
}) => {
  const [src, setSrc] = useState<string | null>(mediaUrl || null);
  const [loading, setLoading] = useState(!mediaUrl && Boolean(mediaId));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);
    if (mediaUrl) {
      setSrc(mediaUrl);
      setLoading(false);
      return;
    }
    if (mediaId) {
      setLoading(true);
      const loader = mediaId.startsWith('cloud_')
        ? resolveCloudMediaUrl(mediaId)
        : getMediaUrl(mediaId);
      loader.then((url) => {
        if (!active) return;
        setSrc(url);
        setLoading(false);
        if (!url) setFailed(true);
      });
    } else {
      setSrc(null);
      setLoading(false);
      setFailed(true);
    }
    return () => {
      active = false;
    };
  }, [mediaId, mediaUrl]);

  if (loading) {
    return (
      <div
        className={`flex items-center justify-center bg-[#080036]/70 text-[#F5F2EF]/50 animate-pulse ${className}`}
      >
        {kind === 'video' ? <Film className="w-7 h-7" /> : <ImageIcon className="w-7 h-7" />}
      </div>
    );
  }

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 bg-[#080036]/80 text-[#F5F2EF]/60 text-xs p-4 ${className}`}
      >
        {kind === 'video' ? <Film className="w-6 h-6" /> : <ImageIcon className="w-6 h-6" />}
        <span className="text-center truncate max-w-full">{alt}</span>
      </div>
    );
  }

  if (kind === 'video') {
    return (
      <video
        src={src}
        controls={controls}
        muted={muted}
        autoPlay={autoPlay}
        loop={loop}
        playsInline
        preload="metadata"
        onError={() => setFailed(true)}
        className={`bg-black/40 object-cover ${className}`}
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
};
