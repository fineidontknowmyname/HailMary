import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { AssessmentsController } from '../controllers/assessments.controller';

const router = Router();

router.use(requireAuth);

router.post('/', AssessmentsController.submit);
router.post('/start', AssessmentsController.start);
router.get('/', AssessmentsController.history);

export default router;
