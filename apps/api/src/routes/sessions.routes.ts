import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { aiRateLimit } from '../middleware/aiRateLimit';
import { SessionsController } from '../controllers/sessions.controller';
import { enforceLearningAiPolicy } from '../learning/aiPolicy';

const router = Router();

router.use(requireAuth);

router.post('/start', SessionsController.start);
router.post('/end', SessionsController.end);
router.get('/active', SessionsController.active);
router.get('/status/:id', SessionsController.status);
router.post('/heartbeat', SessionsController.heartbeat);
router.post('/pause', SessionsController.pause);
router.post('/resume', SessionsController.resume);
router.post('/abandon', SessionsController.abandon);
router.post('/ai-tutor', enforceLearningAiPolicy, aiRateLimit, SessionsController.aiTutor);

export default router;
