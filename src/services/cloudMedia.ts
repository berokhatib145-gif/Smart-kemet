import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { OperationType, auth, db, handleFirestoreError, storage } from './firebase';

const mediaUrlCache = new Map<string, string>();

function makeMediaId(prefix = 'cloud'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

/**
 * Compresses an image file down to a compact JPEG data URL guaranteed to stay
 * safely below Firestore's 1MB document limit (target <= 340KB).
 */
export function compressImageForCloud(
  file: Blob,
  maxDimension = 1080,
  maxDataUrlLen = 360000,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        const longest = Math.max(width, height);
        if (longest > maxDimension) {
          const scale = maxDimension / longest;
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
        }

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Canvas unavailable'));
          return;
        }

        let quality = 0.82;
        let dataUrl = '';
        for (let attempt = 0; attempt < 6; attempt++) {
          canvas.width = width;
          canvas.height = height;
          ctx.drawImage(img, 0, 0, width, height);
          dataUrl = canvas.toDataURL('image/jpeg', quality);
          if (dataUrl.length <= maxDataUrlLen) break;
          quality = Math.max(0.45, quality - 0.12);
          width = Math.max(320, Math.round(width * 0.82));
          height = Math.max(320, Math.round(height * 0.82));
        }

        URL.revokeObjectURL(objectUrl);
        if (dataUrl.length > 470000) {
          reject(new Error('ERR_IMAGE_TOO_LARGE'));
          return;
        }
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('ERR_INVALID_IMAGE'));
    };
    img.src = objectUrl;
  });
}

export interface UploadedCloudMedia {
  mediaId: string | null;
  mediaUrl: string | null;
}

/**
 * Uploads an image or video so every user worldwide can view it.
 * 1. Tries Firebase Storage first (`media/{uid}/{id}`).
 * 2. If Storage isn't enabled/authorized on the project:
 *    - Images fall back to an immutable compressed doc in `/media/{mediaId}` (separate from post docs).
 *    - Videos throw `ERR_VIDEO_STORAGE_UNAVAILABLE` so the UI asks for an https:// video link.
 */
export async function uploadCloudMedia(
  file: File,
  kind: 'image' | 'video',
  prefix = 'media',
): Promise<UploadedCloudMedia> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('ERR_NOT_AUTHENTICATED');

  const mediaId = makeMediaId(`cloud_${prefix}`);

  // Primary: Firebase Storage (works for both images and videos)
  try {
    const ext = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || (kind === 'video' ? 'mp4' : 'jpg');
    const storageRef = ref(storage, `media/${uid}/${mediaId}.${ext}`);
    const uploadPromise = uploadBytes(storageRef, file, {
      contentType: file.type || (kind === 'video' ? 'video/mp4' : 'image/jpeg'),
    });
    const timeoutMs = kind === 'video' ? 120000 : 15000;
    const timeoutPromise = new Promise<never>((_, reject) =>
      window.setTimeout(() => reject(new Error('storage-timeout')), timeoutMs),
    );
    await Promise.race([uploadPromise, timeoutPromise]);
    const downloadUrl = await getDownloadURL(storageRef);
    return { mediaId: null, mediaUrl: downloadUrl };
  } catch (err) {
    console.error('Firebase Storage upload error:', err);
    if (kind === 'video') {
      throw new Error('ERR_VIDEO_STORAGE_UNAVAILABLE');
    }
  }

  // Image fallback: immutable compressed doc inside /media/{mediaId}
  const dataUrl = await compressImageForCloud(file, 1080, 360000);
  const path = `media/${mediaId}`;
  try {
    await setDoc(doc(db, 'media', mediaId), {
      ownerId: uid,
      kind: 'image',
      dataUrl,
      createdAt: serverTimestamp(),
    });
    mediaUrlCache.set(mediaId, dataUrl);
    return { mediaId, mediaUrl: null };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function uploadCloudAudio(blob: Blob): Promise<UploadedCloudMedia> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('ERR_NOT_AUTHENTICATED');

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('ERR_GENERIC'));
    };
    reader.onerror = () => reject(new Error('ERR_GENERIC'));
    reader.readAsDataURL(blob);
  });

  if (dataUrl.length > 470000) {
    throw new Error('ERR_AUDIO_TOO_LONG');
  }

  const mediaId = makeMediaId('cloud_voice');
  const path = `media/${mediaId}`;
  try {
    await setDoc(doc(db, 'media', mediaId), {
      ownerId: uid,
      kind: 'audio',
      dataUrl,
      createdAt: serverTimestamp(),
    });
    mediaUrlCache.set(mediaId, dataUrl);
    return { mediaId, mediaUrl: null };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function resolveCloudMediaUrl(mediaId?: string | null): Promise<string | null> {
  if (!mediaId) return null;
  const cached = mediaUrlCache.get(mediaId);
  if (cached) return cached;
  try {
    const snap = await getDoc(doc(db, 'media', mediaId));
    if (!snap.exists()) return null;
    const data = snap.data();
    const url = typeof data?.dataUrl === 'string' ? data.dataUrl : null;
    if (url) mediaUrlCache.set(mediaId, url);
    return url;
  } catch {
    return null;
  }
}
