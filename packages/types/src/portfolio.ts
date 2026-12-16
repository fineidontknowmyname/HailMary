import type { ShowcaseClaim } from './evidenceShowcase';

export type PortfolioTheme = 'editorial' | 'minimal' | 'terminal';
export type PortfolioProjectStatus = 'Not Started' | 'Ongoing' | 'Finished';

export interface PortfolioIdentity {
  name: string | null;
  headline: string | null;
  bio: string | null;
  location: string | null;
  github_url: string | null;
  linkedin_url: string | null;
  twitter_url: string | null;
  reddit_url: string | null;
  website_url: string | null;
  leetcode_username: string | null;
  hackerrank_username: string | null;
}

export interface PortfolioImage {
  src: string;
  width: number;
  height: number;
}

export interface PortfolioProject {
  id: string;
  title: string;
  status: PortfolioProjectStatus;
  public_summary: string | null;
  metrics: string | null;
  tech_stack: string[];
  github_url: string | null;
  live_url: string | null;
  created_at: string | null;
  featured: boolean;
}

/** Shared renderer input. The server supplies projects in display order. */
export interface PortfolioPageData {
  profile: PortfolioIdentity & {
    username: string | null;
    portfolio_theme: PortfolioTheme;
    photo: PortfolioImage | null;
  };
  projects: PortfolioProject[];
  evidence: ShowcaseClaim[];
}

export interface PortfolioProjectSelection {
  projectId: string;
  featured: boolean;
}

export interface PortfolioDraft {
  handle: string | null;
  theme: PortfolioTheme;
  identity: PortfolioIdentity;
  /** Order is meaningful. Inclusion is represented by presence in the array. */
  projects: PortfolioProjectSelection[];
  evidenceKeys: string[];
  photoAssetId: string | null;
}

export interface PortfolioPhotoAsset extends PortfolioImage {
  id: string;
}

export interface PortfolioProjectOption extends Omit<PortfolioProject, 'featured'> {
  /** False when the project's sharing permission needs the owner's opt-in. */
  shareAllowed: boolean;
}

export interface PortfolioEvidenceOption {
  key: string;
  claim: ShowcaseClaim | null;
  eligible: boolean;
  projectId?: string;
}

export interface PortfolioLiveStatus {
  handle: string;
  url: string;
  publishedAt: string | null;
  projectIds?: string[];
  evidenceKeys?: string[];
  photoAssetId?: string | null;
}

export interface PortfolioWorkspace {
  revision: number;
  draft: PortfolioDraft;
  live: PortfolioLiveStatus | null;
  reservedHandle?: string;
  hasUnpublishedChanges: boolean;
  projectOptions: PortfolioProjectOption[];
  evidenceOptions: PortfolioEvidenceOption[];
  photo: PortfolioPhotoAsset | null;
}

export interface PortfolioPreviewIssue {
  code: string;
  field: string;
  message: string;
}

export interface PortfolioPreview {
  revision: number;
  page: PortfolioPageData;
  issues: PortfolioPreviewIssue[];
  /** Null until the server can bind this preview to a publishable revision. */
  publishToken: string | null;
}

export interface PublishedPortfolio extends PortfolioPageData {
  profile: PortfolioPageData['profile'] & { username: string };
  canonicalUrl: string;
}

export interface PortfolioWriteRequest {
  requestId: string;
  expectedRevision: number;
}

export interface SavePortfolioDraftRequest extends PortfolioWriteRequest {
  draft: PortfolioDraft;
}

export interface AllowPortfolioProjectRequest extends PortfolioWriteRequest {
  projectId: string;
}

export interface PublishPortfolioRequest extends PortfolioWriteRequest {
  publishToken: string;
}

export type PortfolioRemoval =
  | { kind: 'project'; projectId: string }
  | { kind: 'evidence'; key: string }
  | { kind: 'photo'; assetId: string };

export interface RemovePortfolioContentRequest extends PortfolioWriteRequest {
  target: PortfolioRemoval;
}
