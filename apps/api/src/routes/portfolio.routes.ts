import { Router } from 'express';
import { PortfolioController } from '../controllers/portfolio.controller';
import { requireAuth } from '../middleware/auth';

const router = Router();

router.get('/preview/current', requireAuth, PortfolioController.preview);
router.get('/:username', PortfolioController.getPublicPortfolio);

export default router;
