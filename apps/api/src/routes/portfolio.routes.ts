import { Router } from 'express';
import multer from 'multer';
import { PortfolioController } from '../controllers/portfolio.controller';
import { showcaseChoices, showcaseCandidates } from '../learning/evidenceShowcase';
import { ApiError, catchAsync } from '../middleware/errorHandler';
import { supabase } from '../lib/supabase';
import type { AuthenticatedRequest } from '../types/express';
import { requireAuth } from '../middleware/auth';
import {
  changePortfolioPublication, findPublishedSnapshot, lookupPortfolioPublication, parsePortfolioAssetId, parsePortfolioSave, previewPortfolioWorkspace,
  readPortfolioWorkspace, savePortfolioDraft,
} from '../lib/portfolioWorkspace';
import { PHOTO_UPLOAD_LIMIT, readPortfolioPhoto, stagePortfolioPhoto } from '../lib/portfolioPhotos';

const router = Router();

const workspace = Router();
workspace.use(['/current', '/draft', '/preview', '/publish', '/unpublish', '/projects/allow', '/remove', '/photos'], (_req, _res, next) => {
  if (process.env.PORTFOLIO_WORKSPACE_ENABLED !== 'true') {
    return next(new ApiError(404, 'NOT_FOUND', 'Portfolio workspace unavailable.'));
  }
  next();
});
workspace.get('/current', requireAuth, catchAsync<AuthenticatedRequest>(async (req, res) => {
  res.json({ success: true, data: await readPortfolioWorkspace(req.user.id) });
}));
const uploadPhoto = multer({
  storage: multer.memoryStorage(), limits: { fileSize: PHOTO_UPLOAD_LIMIT, files: 1, fields: 1, parts: 3, fieldSize: 64 },
}).single('file');
workspace.post('/photos', requireAuth, (req, res, next) => {
  uploadPhoto(req, res, error => {
    if (!error) return next();
    const tooLarge = error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE';
    return next(tooLarge
      ? new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Choose a photo under 5 MiB.')
      : new ApiError(400, 'PORTFOLIO_INVALID_DRAFT', 'Send one photo file and a request ID.'));
  });
}, catchAsync<AuthenticatedRequest>(async (req, res) => {
  if (!req.file || Object.keys(req.body ?? {}).length !== 1) {
    throw new ApiError(400, 'PORTFOLIO_INVALID_DRAFT', 'Send one photo file and a request ID.');
  }
  const asset = await stagePortfolioPhoto(req.user.id, parsePortfolioAssetId(req.body.requestId, 'requestId'), req.file.buffer);
  res.json({ success: true, data: asset });
}));
workspace.get('/photos/:assetId', requireAuth, catchAsync<AuthenticatedRequest>(async (req, res) => {
  const photo = await readPortfolioPhoto(req.user.id, parsePortfolioAssetId(req.params.assetId));
  if (!photo) throw new ApiError(404, 'NOT_FOUND', 'Photo not found.');
  return res.type('image/webp').send(photo);
}));
workspace.get('/preview', requireAuth, catchAsync<AuthenticatedRequest>(async (req, res) => {
  res.json({ success: true, data: await previewPortfolioWorkspace(req.user.id) });
}));
workspace.put('/draft', requireAuth, catchAsync<AuthenticatedRequest>(async (req, res) => {
  if (!req.is('application/json')) throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send the draft as application/json.');
  const draft = parsePortfolioSave(req.body);
  res.json({ success: true, data: await savePortfolioDraft(req.user.id, draft) });
}));
for (const [path, action] of [['/publish', 'publish'], ['/unpublish', 'unpublish'], ['/projects/allow', 'allow'], ['/remove', 'remove']] as const) {
  workspace.post(path, requireAuth, catchAsync<AuthenticatedRequest>(async (req, res) => {
    if (!req.is('application/json')) throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send this request as application/json.');
    res.json({ success: true, data: await changePortfolioPublication(req.user.id, req.body, action) });
  }));
}
// The nested router falls through for a public handle named "workspace".
router.use('/workspace', workspace);

router.get('/preview/current', requireAuth, PortfolioController.preview);
router.get('/showcase/current', requireAuth, catchAsync<AuthenticatedRequest>(async(req,res)=>{
  res.set('Cache-Control','no-store');
  res.json({success:true,data:await showcaseChoices(req.user.id)});
}));
router.post('/showcase/current', requireAuth, catchAsync<AuthenticatedRequest>(async(req,res)=>{
  res.set('Cache-Control','no-store');
  const {key,target,enabled}=req.body??{};
  if(typeof key!=='string'||!/^([a-f0-9]{64})$/.test(key)||!['portfolio','resume'].includes(target)||typeof enabled!=='boolean')throw new ApiError(400,'VALIDATION_ERROR','Choose a specific evidence item and publication target.');
  if(enabled){
    const candidate=(await showcaseCandidates(req.user.id)).find(c=>c.key===key);
    if(!candidate||!(target==='portfolio'?candidate.portfolioEligible:candidate.resumeEligible))throw new ApiError(409,'EVIDENCE_UNAVAILABLE','Current supported evidence is required. For projects, enable the corresponding project sync first.');
    const {error}=await supabase.from('learning_showcase_selections').upsert({user_id:req.user.id,claim_key:key,target},{onConflict:'user_id,claim_key,target',ignoreDuplicates:true});if(error)throw error;
  }else{
    const {error}=await supabase.from('learning_showcase_selections').delete().eq('user_id',req.user.id).eq('claim_key',key).eq('target',target);if(error)throw error;
  }
  res.json({success:true,data:{saved:true}});
}));
router.get('/:username/photo/:assetId', catchAsync(async (req, res) => {
  const { username, assetId } = req.params;
  const missing = () => new ApiError(404, 'NOT_FOUND', 'Photo not found.');
  if (!/^[a-z0-9][a-z0-9_-]{2,29}$/i.test(username)) throw missing();
  const publication = await lookupPortfolioPublication(username);
  if (!publication?.page?.profile.photo || publication.photoId !== assetId) throw missing();
  const photo = await readPortfolioPhoto(publication.owner, assetId);
  if (!photo) throw missing();
  return res.type('image/webp').send(photo);
}));
router.get('/:username', catchAsync(async (req, res, next) => {
  const username = req.params.username.trim();
  if (!/^[a-z0-9][a-z0-9_-]{2,29}$/i.test(username)) {
    return res.status(404).json({ success: false, error: 'Portfolio not found' });
  }
  const result = await findPublishedSnapshot(username);
  if (result === undefined) return next();
  if (result === null) return res.status(404).json({ success: false, error: 'Portfolio not found' });
  return res.json({ success: true, data: result });
}), PortfolioController.getPublicPortfolio);

export default router;
