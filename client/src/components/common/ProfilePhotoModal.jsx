import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Upload,
  Trash2,
  X,
  ZoomIn,
  Move,
  RotateCcw,
  Loader2,
  CheckCircle2,
} from 'lucide-react';

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const OUTPUT_SIZE = 400;
const PREVIEW_SIZE = 224;
const MAX_SERIALIZED_CHARS = 92000;

const isSupportedImageFile = (file) => {
  if (!file) return false;
  if (file.type && ALLOWED_MIME_TYPES.includes(file.type.toLowerCase())) return true;
  return /\.(jpe?g|png|webp)$/i.test(file.name || '');
};

/**
 * Computes draw dimensions & translation for either preview or 400x400 export.
 */
const computeCoverPlacement = (naturalW, naturalH, targetSize, zoom, offsetX, offsetY) => {
  const safeW = Math.max(1, naturalW || targetSize);
  const safeH = Math.max(1, naturalH || targetSize);
  const baseScale = targetSize / Math.min(safeW, safeH);
  const drawW = safeW * baseScale * zoom;
  const drawH = safeH * baseScale * zoom;
  const maxShiftX = Math.max(0, (drawW - targetSize) / 2);
  const maxShiftY = Math.max(0, (drawH - targetSize) / 2);
  const shiftX = (offsetX / 100) * maxShiftX;
  const shiftY = (offsetY / 100) * maxShiftY;
  const x = (targetSize - drawW) / 2 + shiftX;
  const y = (targetSize - drawH) / 2 + shiftY;
  return { x, y, drawW, drawH };
};

/**
 * Renders the cropped/repositioned image onto a 400x400 canvas and auto-compresses.
 */
const renderCroppedAvatar = (imageEl, { zoom, offsetX, offsetY }, fallbackSrc) => {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx || !imageEl?.naturalWidth) {
      return fallbackSrc;
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

    const { x, y, drawW, drawH } = computeCoverPlacement(
      imageEl.naturalWidth,
      imageEl.naturalHeight,
      OUTPUT_SIZE,
      zoom,
      offsetX,
      offsetY
    );
    ctx.drawImage(imageEl, x, y, drawW, drawH);

    const qualities = [0.85, 0.74, 0.62, 0.5];
    for (const q of qualities) {
      const encoded = canvas.toDataURL('image/jpeg', q);
      if (encoded.length <= MAX_SERIALIZED_CHARS || q === qualities[qualities.length - 1]) {
        return encoded;
      }
    }
    return fallbackSrc;
  } catch {
    return fallbackSrc;
  }
};

const ProfilePhotoModal = ({
  isOpen,
  currentAvatarUrl = '',
  initials = 'CT',
  saving = false,
  onSave,
  onRemove,
  onClose,
}) => {
  const fileInputRef = useRef(null);
  const imgRef = useRef(null);
  const dragRef = useRef(null);

  const [sourceUrl, setSourceUrl] = useState('');
  const [naturalSize, setNaturalSize] = useState({ width: 400, height: 400 });
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setSourceUrl(currentAvatarUrl || '');
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
    setError('');
  }, [isOpen, currentAvatarUrl]);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!isSupportedImageFile(file)) {
      setError('Unsupported format. Please select a JPG, PNG, or WebP image.');
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setError('Image exceeds the 2 MB upload limit.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setError('');
      setSourceUrl(String(reader.result || ''));
      setZoom(1);
      setOffsetX(0);
      setOffsetY(0);
    };
    reader.onerror = () => {
      setError('Failed to read the selected image file.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handlePointerDown = (e) => {
    if (!sourceUrl) return;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      baseOffsetX: offsetX,
      baseOffsetY: offsetY,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const nextX = Math.max(-100, Math.min(100, Math.round(dragRef.current.baseOffsetX + dx * 0.9)));
    const nextY = Math.max(-100, Math.min(100, Math.round(dragRef.current.baseOffsetY + dy * 0.9)));
    setOffsetX(nextX);
    setOffsetY(nextY);
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleSave = async () => {
    if (!sourceUrl) {
      setError('Please upload a JPG, PNG, or WebP image first.');
      return;
    }
    const outputUrl = renderCroppedAvatar(imgRef.current, { zoom, offsetX, offsetY }, sourceUrl);
    if (!outputUrl || outputUrl.length > MAX_SERIALIZED_CHARS) {
      setError('Could not compress image cleanly. Try zooming or choosing a smaller photo.');
      return;
    }
    await onSave(outputUrl);
  };

  const placement = computeCoverPlacement(
    naturalSize.width,
    naturalSize.height,
    PREVIEW_SIZE,
    zoom,
    offsetX,
    offsetY
  );

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-photo-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 ct-backdrop-fade"
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <div className="bg-white dark:bg-[#131B2E] rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-lg shadow-2xl p-6 space-y-5 ct-modal-pop max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-400 flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3
                id="profile-photo-modal-title"
                className="text-base font-bold text-slate-900 dark:text-white"
              >
                {currentAvatarUrl ? 'Update Profile Picture' : 'Upload Profile Picture'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                JPG, PNG, or WebP up to 2 MB • Auto-resized to 400 × 400 px
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo editor"
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Circular Crop Preview */}
        <div className="flex flex-col items-center space-y-3">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            style={{ width: PREVIEW_SIZE, height: PREVIEW_SIZE }}
            className={`relative rounded-full overflow-hidden border-4 border-sky-200/80 dark:border-sky-500/40 bg-slate-100 dark:bg-slate-900 shadow-inner select-none ${
              sourceUrl ? 'cursor-grab active:cursor-grabbing' : ''
            }`}
          >
            {sourceUrl ? (
              <img
                ref={imgRef}
                src={sourceUrl}
                alt="Profile picture crop preview"
                onLoad={(e) =>
                  setNaturalSize({
                    width: e.currentTarget.naturalWidth || 400,
                    height: e.currentTarget.naturalHeight || 400,
                  })
                }
                draggable={false}
                style={{
                  position: 'absolute',
                  left: `${placement.x}px`,
                  top: `${placement.y}px`,
                  width: `${placement.drawW}px`,
                  height: `${placement.drawH}px`,
                  maxWidth: 'none',
                }}
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#0EA5E9] to-[#0284C7] text-white font-extrabold text-5xl flex items-center justify-center">
                {initials}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-center">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              onChange={handleFileChange}
              aria-label="Choose profile photo file"
              className="sr-only"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-100 text-[#0284C7] dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/30 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{sourceUrl ? 'Choose Different Photo' : 'Select Image (JPG, PNG, WebP)'}</span>
            </button>

            {sourceUrl && (
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setOffsetX(0);
                  setOffsetY(0);
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Crop</span>
              </button>
            )}
          </div>
        </div>

        {/* Reposition & Zoom Sliders */}
        {sourceUrl && (
          <div className="rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3 text-xs">
              <label
                htmlFor="avatar-zoom-slider"
                className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300 w-28 shrink-0"
              >
                <ZoomIn className="w-3.5 h-3.5 text-[#0284C7]" />
                <span>Zoom ({zoom.toFixed(1)}x)</span>
              </label>
              <input
                id="avatar-zoom-slider"
                type="range"
                min="1"
                max="3"
                step="0.05"
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="flex-1 accent-[#0284C7] cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between gap-3 text-xs">
              <label
                htmlFor="avatar-x-slider"
                className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300 w-28 shrink-0"
              >
                <Move className="w-3.5 h-3.5 text-[#0284C7]" />
                <span>Horizontal</span>
              </label>
              <input
                id="avatar-x-slider"
                type="range"
                min="-100"
                max="100"
                step="1"
                value={offsetX}
                onChange={(e) => setOffsetX(Number(e.target.value))}
                className="flex-1 accent-[#0284C7] cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between gap-3 text-xs">
              <label
                htmlFor="avatar-y-slider"
                className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300 w-28 shrink-0"
              >
                <Move className="w-3.5 h-3.5 text-[#0284C7]" />
                <span>Vertical</span>
              </label>
              <input
                id="avatar-y-slider"
                type="range"
                min="-100"
                max="100"
                step="1"
                value={offsetY}
                onChange={(e) => setOffsetY(Number(e.target.value))}
                className="flex-1 accent-[#0284C7] cursor-pointer"
              />
            </div>
          </div>
        )}

        {error && (
          <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 text-center">
            {error}
          </p>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          {currentAvatarUrl ? (
            <button
              type="button"
              disabled={saving}
              onClick={onRemove}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove Photo</span>
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving || !sourceUrl}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-semibold bg-[#0284C7] hover:bg-[#0369A1] text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving…</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Save Photo</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ProfilePhotoModal;
