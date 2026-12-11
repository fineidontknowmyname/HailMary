import { Router } from 'express';
import { AIController } from '../controllers/ai.controller';
import { requireAuth } from '../middleware/auth';
import { aiRateLimit, createUserRateLimit } from '../middleware/aiRateLimit';
import { enforceLearningAiPolicy } from '../learning/aiPolicy';

const router = Router();

router.use(requireAuth, enforceLearningAiPolicy);
router.post('/doubt', aiRateLimit, AIController.askDoubt);
router.post('/challenge', createUserRateLimit('reflection-prompt', 30, 3600, false), AIController.getChallenge);
router.post('/evaluate', aiRateLimit, AIController.submitFeynman);

export default router;
