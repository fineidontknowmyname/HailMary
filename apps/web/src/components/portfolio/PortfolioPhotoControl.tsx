import { useRef, useState } from 'react';
import { ImageOff, Loader2, Trash2, Upload } from 'lucide-react';
import type { PortfolioRemoval } from '@hailmary/types/src/portfolio';
import { ConfirmationDialog } from '../ui/ConfirmationDialog';
import { getInitials } from '../portfolio-templates/portfolioUtils';

export interface PortfolioPhotoControlProps {
  name: string | null;
  handle: string | null;
  photoAssetId: string | null;
  photoSrc: string | null;
  livePhotoAssetId: string | null;
  isLive: boolean;
  busy?: boolean;
  removingFromLive?: boolean;
  error?: string | null;
  fieldError?: string | null;
  onUploadPhoto: (file: File) => void | Promise<void>;
  onRemoveFromDraft: () => void;
  onRemoveFromLive: (target: PortfolioRemoval) => void | Promise<void>;
}

export function PortfolioPhotoControl({
  name,
  handle,
  photoAssetId,
  photoSrc,
  livePhotoAssetId,
  isLive,
  busy = false,
  removingFromLive = false,
  error,
  fieldError,
  onUploadPhoto,
  onRemoveFromDraft,
  onRemoveFromLive,
}: PortfolioPhotoControlProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [confirmLiveRemove, setConfirmLiveRemove] = useState(false);

  const initials = getInitials(name, handle);
  const hasDraftPhoto = Boolean(photoAssetId);
  const canRemoveFromLive = Boolean(isLive && livePhotoAssetId);
  const displayError = error || fieldError;

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    await onUploadPhoto(file);
  }

  return (
    <section
      className="border p-4 space-y-3"
      style={{ borderColor: displayError ? 'var(--red)' : 'var(--line)', background: 'var(--surface2)' }}
      aria-label="Portfolio photo"
    >
      <div className="flex flex-wrap items-start gap-4">
        <div
          className="h-20 w-20 shrink-0 overflow-hidden border flex items-center justify-center"
          style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}
        >
          {photoSrc && hasDraftPhoto ? (
            <img
              src={photoSrc}
              alt={name ? `${name} portfolio photo` : 'Portfolio photo preview'}
              className="h-full w-full object-cover"
            />
          ) : (
            <span
              className="text-xl font-bold select-none"
              style={{ color: 'var(--ink)', fontFamily: 'var(--font-display)' }}
              aria-label={`Initials fallback ${initials}`}
            >
              {initials}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <h3 className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
              Portfolio photo
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
              Optional (JPEG, PNG, or WebP up to 5 MiB). Initials show when no photo is set. Resumes stay photo-free.
            </p>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            aria-label="Upload portfolio photo"
            onChange={(e) => void handleFileChange(e)}
            disabled={busy || removingFromLive}
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="reference-outline inline-flex items-center gap-2 px-3 py-2 text-xs"
              disabled={busy || removingFromLive}
              onClick={() => inputRef.current?.click()}
            >
              {busy ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Uploading…
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {hasDraftPhoto ? 'Replace photo' : 'Upload photo'}
                </>
              )}
            </button>

            <button
              type="button"
              className="reference-outline inline-flex items-center gap-2 px-3 py-2 text-xs disabled:opacity-45"
              disabled={busy || removingFromLive || !hasDraftPhoto}
              onClick={onRemoveFromDraft}
              title={
                hasDraftPhoto
                  ? 'Removes the photo from your draft. Takes effect publicly after you publish.'
                  : 'No photo attached to draft'
              }
            >
              <ImageOff className="h-3.5 w-3.5" aria-hidden="true" />
              Remove from draft
            </button>

            {canRemoveFromLive && livePhotoAssetId && (
              <button
                type="button"
                className="reference-outline inline-flex items-center gap-2 px-3 py-2 text-xs disabled:opacity-45"
                style={{ borderColor: 'var(--red)', color: 'var(--red)' }}
                disabled={busy || removingFromLive}
                onClick={() => setConfirmLiveRemove(true)}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {removingFromLive ? 'Removing…' : 'Remove from live portfolio'}
              </button>
            )}
          </div>

          {hasDraftPhoto && !photoSrc && !busy && (
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              {displayError ? 'Photo preview unavailable.' : 'Loading photo preview…'}
            </p>
          )}
        </div>
      </div>

      {displayError && (
        <p className="text-xs font-medium" role="alert" style={{ color: 'var(--red)' }}>
          {displayError}
        </p>
      )}

      {confirmLiveRemove && livePhotoAssetId && (
        <ConfirmationDialog
          title="Remove photo from live portfolio?"
          description="This immediately withdraws the photo from your public portfolio page and removes it from your draft. Your resume remains photo-free."
          busy={removingFromLive}
          onConfirm={() => {
            void Promise.resolve(onRemoveFromLive({ kind: 'photo', assetId: livePhotoAssetId })).then(() => {
              setConfirmLiveRemove(false);
            });
          }}
          onCancel={() => setConfirmLiveRemove(false)}
        />
      )}
    </section>
  );
}
