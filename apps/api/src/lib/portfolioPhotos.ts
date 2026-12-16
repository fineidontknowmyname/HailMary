import { createHash } from 'node:crypto';
import sharp from 'sharp';
import type { PortfolioImage, PortfolioPhotoAsset } from '@hailmary/types/src/portfolio';
import { ApiError } from '../middleware/errorHandler';
import { supabase } from './supabase';

export const PHOTO_UPLOAD_LIMIT = 5 * 1024 * 1024;
const bucket = 'portfolio-photos';
const storagePath = (owner: string, id: string) => `${owner}/${id}.webp`;
const fields = 'id,input_digest,width,height,ready,revoked_at';
const invalidImage = () => new ApiError(415, 'PORTFOLIO_UNSUPPORTED_IMAGE', 'Upload a valid, still JPEG, PNG or WebP image.');

function matchesImageSignature(input: Buffer) {
  return input.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ||
    input.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ||
    (input.toString('ascii', 0, 4) === 'RIFF' && input.toString('ascii', 8, 12) === 'WEBP');
}

export async function normalizePortfolioPhoto(input: Buffer) {
  if (input.length > PHOTO_UPLOAD_LIMIT) throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Choose a photo under 5 MiB.');
  if (!matchesImageSignature(input)) throw invalidImage();
  try {
    const image = sharp(input, { limitInputPixels: 20_000_000, failOn: 'warning' });
    const { format, pages } = await image.metadata();
    if (!format || !['jpeg', 'png', 'webp'].includes(format) || (pages ?? 1) > 1) throw invalidImage();
    return await image.autoOrient().resize({ width: 768, height: 768, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  } catch {
    throw invalidImage();
  }
}

export function portfolioPhotoUrl(assetId: string, handle?: string) {
  const configured = process.env.PORTFOLIO_ASSET_ORIGIN || process.env.API_URL ||
    (process.env.NODE_ENV === 'production' ? null : 'http://localhost:4000');
  try {
    if (!configured) throw new Error('Missing asset origin');
    const origin = new URL(configured);
    if (origin.pathname !== '/' || origin.username || origin.password || origin.search || origin.hash ||
        (origin.protocol !== 'https:' && !(process.env.NODE_ENV !== 'production' && origin.protocol === 'http:'))) {
      throw new Error('Invalid asset origin');
    }
    const path = handle ? `${encodeURIComponent(handle)}/photo/${assetId}` : `workspace/photos/${assetId}`;
    return new URL(`/api/portfolio/${path}`, origin).href;
  } catch {
    throw new ApiError(503, 'PORTFOLIO_CONFIGURATION_REQUIRED', 'The portfolio photo address has not been configured.');
  }
}

export function ownerPhoto(asset: Omit<PortfolioPhotoAsset, 'src'>): PortfolioPhotoAsset {
  return { id: asset.id, src: portfolioPhotoUrl(asset.id), width: asset.width, height: asset.height };
}

export async function stagePortfolioPhoto(owner: string, requestId: string, input: Buffer) {
  const digest = createHash('sha256').update(input).digest('hex');
  const table = () => supabase.from('portfolio_photo_assets');
  const lookup = () => table().select(fields).eq('user_id', owner).eq('request_id', requestId).maybeSingle();
  const prior = await lookup();
  if (prior.error) throw prior.error;
  const checkReceipt = (asset: NonNullable<typeof prior.data>) => {
    if (asset.input_digest !== digest || asset.revoked_at) {
      throw new ApiError(409, 'PORTFOLIO_CONFLICT', 'Upload the photo as a new request.');
    }
    return ownerPhoto(asset);
  };
  if (prior.data) {
    const receipt = checkReceipt(prior.data);
    if (prior.data.ready) return receipt;
  }

  const { data, info } = await normalizePortfolioPhoto(input);
  if (!prior.data) {
    const allocated = await table().upsert({
      user_id: owner, request_id: requestId, input_digest: digest, width: info.width, height: info.height,
    }, { onConflict: 'user_id,request_id', ignoreDuplicates: true });
    if (allocated.error) throw allocated.error;
  }
  const saved = await lookup();
  if (saved.error) throw saved.error;
  if (!saved.data) throw new ApiError(503, 'PORTFOLIO_PHOTO_UNAVAILABLE', 'Could not allocate a photo upload. Try again.');
  const asset = checkReceipt(saved.data);
  if (saved.data.ready) return asset;
  const settings = await supabase.storage.getBucket(bucket);
  if (settings.error || settings.data.public !== false) {
    throw new ApiError(503, 'PORTFOLIO_PHOTO_UNAVAILABLE', 'Portfolio photos need private storage.');
  }
  const upload = await supabase.storage.from(bucket).upload(storagePath(owner, asset.id), data, {
    contentType: 'image/webp', cacheControl: '0', upsert: true,
  });
  if (upload.error) throw new ApiError(503, 'PORTFOLIO_PHOTO_UNAVAILABLE', 'Could not store the photo. Try again.');
  const ready = await table().update({ ready: true }).eq('user_id', owner).eq('id', asset.id)
    .is('revoked_at', null).select('id').maybeSingle();
  if (ready.error) throw ready.error;
  if (!ready.data) throw new ApiError(409, 'PORTFOLIO_CONFLICT', 'The uploaded photo was removed.');
  return asset;
}

export async function readPortfolioPhoto(owner: string, id: string) {
  const { data, error } = await supabase.from('portfolio_photo_assets').select('id')
    .eq('user_id', owner).eq('ready', true).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const response = await supabase.storage.from(bucket).download(storagePath(owner, id));
  if (response.error) throw new ApiError(503, 'PORTFOLIO_PHOTO_UNAVAILABLE', 'Could not load this photo.');
  return Buffer.from(await response.data.arrayBuffer());
}

export function publicPhoto(photo: PortfolioImage | null, id: string | null, handle: string): PortfolioImage | null {
  return photo && id ? { width: photo.width, height: photo.height, src: portfolioPhotoUrl(id, handle) } : null;
}
