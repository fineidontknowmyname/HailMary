import { useId } from 'react';
import type { PortfolioIdentity, PortfolioRemoval } from '@hailmary/types/src/portfolio';
import { PortfolioPhotoControl } from './PortfolioPhotoControl';

export interface PortfolioProfileSectionProps {
  identity: PortfolioIdentity;
  handle: string | null;
  photoAssetId: string | null;
  photoSrc: string | null;
  livePhotoAssetId: string | null;
  isLive: boolean;
  photoBusy?: boolean;
  removingPhotoFromLive?: boolean;
  photoError?: string | null;
  fieldErrors: Record<string, string>;
  disabled?: boolean;
  onIdentityChange: (patch: Partial<PortfolioIdentity>) => void;
  onUploadPhoto: (file: File) => void | Promise<void>;
  onRemovePhotoFromDraft: () => void;
  onRemoveFromLive: (target: PortfolioRemoval) => void | Promise<void>;
}

interface TextFieldProps {
  label: string;
  value: string;
  placeholder?: string;
  type?: 'text' | 'url' | 'textarea';
  maxLength?: number;
  error?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}

function EditorField({
  label,
  value,
  placeholder,
  type = 'text',
  maxLength,
  error,
  disabled,
  onChange,
}: TextFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const borderColor = error ? 'var(--red)' : 'var(--control-border)';

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-xs font-mono mb-1.5" style={{ color: 'var(--ink)' }}>
        {label}
      </label>
      {type === 'textarea' ? (
        <textarea
          id={id}
          rows={3}
          value={value}
          maxLength={maxLength}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => onChange(e.target.value)}
          className="reference-input w-full resize-y"
          style={{ borderColor }}
        />
      ) : (
        <input
          id={id}
          type={type}
          value={value}
          maxLength={maxLength}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => onChange(e.target.value)}
          className="reference-input w-full"
          style={{ borderColor }}
        />
      )}
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-xs font-medium" style={{ color: 'var(--red)' }}>
          {error}
        </p>
      )}
    </div>
  );
}

export function PortfolioProfileSection({
  identity,
  handle,
  photoAssetId,
  photoSrc,
  livePhotoAssetId,
  isLive,
  photoBusy = false,
  removingPhotoFromLive = false,
  photoError,
  fieldErrors,
  disabled = false,
  onIdentityChange,
  onUploadPhoto,
  onRemovePhotoFromDraft,
  onRemoveFromLive,
}: PortfolioProfileSectionProps) {
  const updateText = (key: keyof PortfolioIdentity) => (raw: string) => {
    onIdentityChange({ [key]: raw === '' ? null : raw });
  };

  return (
    <div className="space-y-6">
      <PortfolioPhotoControl
        name={identity.name}
        handle={handle}
        photoAssetId={photoAssetId}
        photoSrc={photoSrc}
        livePhotoAssetId={livePhotoAssetId}
        isLive={isLive}
        busy={photoBusy}
        removingFromLive={removingPhotoFromLive}
        error={photoError}
        fieldError={fieldErrors['photoAssetId']}
        onUploadPhoto={onUploadPhoto}
        onRemoveFromDraft={onRemovePhotoFromDraft}
        onRemoveFromLive={onRemoveFromLive}
      />

      <fieldset disabled={disabled} className="space-y-4">
        <legend className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
          Identity
        </legend>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <EditorField
            label="Full name"
            value={identity.name ?? ''}
            placeholder="Aarav Nair"
            maxLength={120}
            error={fieldErrors['identity.name']}
            onChange={updateText('name')}
          />
          <EditorField
            label="Location"
            value={identity.location ?? ''}
            placeholder="Bengaluru, India"
            maxLength={200}
            error={fieldErrors['identity.location']}
            onChange={updateText('location')}
          />
        </div>

        <EditorField
          label="Professional headline"
          value={identity.headline ?? ''}
          placeholder="Backend & Distributed Systems Engineer"
          maxLength={120}
          error={fieldErrors['identity.headline']}
          onChange={updateText('headline')}
        />

        <EditorField
          label="Short bio"
          type="textarea"
          value={identity.bio ?? ''}
          placeholder="I design resilient APIs, storage engines, and developer tooling."
          maxLength={2000}
          error={fieldErrors['identity.bio']}
          onChange={updateText('bio')}
        />
      </fieldset>

      <fieldset disabled={disabled} className="space-y-4 pt-4 border-t" style={{ borderColor: 'var(--line)' }}>
        <legend className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
          Contact &amp; platform links
        </legend>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <EditorField
            label="GitHub URL"
            type="url"
            value={identity.github_url ?? ''}
            placeholder="https://github.com/handle"
            error={fieldErrors['identity.github_url']}
            onChange={updateText('github_url')}
          />
          <EditorField
            label="LinkedIn URL"
            type="url"
            value={identity.linkedin_url ?? ''}
            placeholder="https://linkedin.com/in/handle"
            error={fieldErrors['identity.linkedin_url']}
            onChange={updateText('linkedin_url')}
          />
          <EditorField
            label="Personal website"
            type="url"
            value={identity.website_url ?? ''}
            placeholder="https://example.dev"
            error={fieldErrors['identity.website_url']}
            onChange={updateText('website_url')}
          />
          <EditorField
            label="X (Twitter) URL"
            type="url"
            value={identity.twitter_url ?? ''}
            placeholder="https://x.com/handle"
            error={fieldErrors['identity.twitter_url']}
            onChange={updateText('twitter_url')}
          />
          <EditorField
            label="Reddit URL"
            type="url"
            value={identity.reddit_url ?? ''}
            placeholder="https://reddit.com/user/handle"
            error={fieldErrors['identity.reddit_url']}
            onChange={updateText('reddit_url')}
          />
          <EditorField
            label="LeetCode username"
            value={identity.leetcode_username ?? ''}
            placeholder="username"
            maxLength={100}
            error={fieldErrors['identity.leetcode_username']}
            onChange={updateText('leetcode_username')}
          />
          <EditorField
            label="HackerRank username"
            value={identity.hackerrank_username ?? ''}
            placeholder="username"
            maxLength={100}
            error={fieldErrors['identity.hackerrank_username']}
            onChange={updateText('hackerrank_username')}
          />
        </div>
      </fieldset>
    </div>
  );
}
