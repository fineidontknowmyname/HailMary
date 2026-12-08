import { Router } from 'express';
import { AIController } from '../controllers/ai.controller';
import { requireAuth } from '../middleware/auth';
import { aiRateLimit } from '../middleware/aiRateLimit';
import { assertLearningAiAllowed } from '../learning/aiPolicy';
import { catchAsync } from '../middleware/errorHandler';
import type { AuthenticatedRequest } from '../types/express';

const router = Router();

router.use(requireAuth,catchAsync<AuthenticatedRequest>(async(req,_res,next)=>{await assertLearningAiAllowed(req.user.id);next();}));
router.post('/doubt', aiRateLimit, AIController.askDoubt);
router.post('/challenge', aiRateLimit, AIController.getChallenge);
router.post('/evaluate', aiRateLimit, AIController.submitFeynman);

export default router;
