import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { ApiError, globalErrorHandler } from './middleware/errorHandler';
import { responseContract } from './middleware/responseContract';
import { validateRequest } from './middleware/validation';
import { rateLimit } from './middleware/rateLimit';

import intelRoutes from './routes/intel.routes';
import progressRoutes from './routes/progress.routes';
import profileRoutes from './routes/profile.routes';
import aiRoutes from './routes/ai.routes';
import resourceRoutes from './routes/resource.routes';
import sessionsRoutes from './routes/sessions.routes';
import portfolioRoutes from './routes/portfolio.routes';
import projectsRoutes from './routes/projects.routes';
import educationRoutes from './routes/education.routes';
import experienceRoutes from './routes/experience.routes';
import assessmentsRoutes from './routes/assessments.routes';
import knowledgeRoutes from './routes/knowledge.routes';
import recommendationsRoutes from './routes/recommendations.routes';
import pathsRoutes from './routes/paths.routes';
import learningRoutes from './routes/learning.routes';
import programmesRoutes from './routes/programmes.routes';
import courseBuilderRoutes from './routes/courseBuilder.routes';
import learningPlannerRoutes from './routes/learningPlanner.routes';
import learningConnectionsRoutes from './routes/learningConnections.routes';
import careerRoutes from './routes/career.routes';
import careerIntelligenceRoutes from './routes/careerIntelligence.routes';
import creRoutes from './routes/cre.routes';
import { requireAuth } from './middleware/auth';
import { syncDueOpportunitySources } from './services/opportunitySync';
import specializationsRoutes from './routes/specializations.routes';
import learningPilotRoutes from './routes/learningPilot.routes';
import learningReviewsRoutes from './routes/learningReviews.routes';


const app = express();
app.disable('x-powered-by');
// Do not trust forwarded addresses unless the operator has verified the exact proxy path.
const proxyHops=process.env.TRUST_PROXY_HOPS;
if(proxyHops!==undefined&&proxyHops!==''){if(!/^[1-3]$/.test(proxyHops))throw new Error('TRUST_PROXY_HOPS must be 1, 2 or 3');app.set('trust proxy',Number(proxyHops));}
const PORT = process.env.PORT || 4000;

const extraFrontendOrigins=(process.env.FRONTEND_URLS??'').split(',').map(value=>value.trim()).filter(Boolean).map(value=>{
  let url:URL;
  try{url=new URL(value);}catch{throw new Error('FRONTEND_URLS entries must be exact HTTPS origins');}
  if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash||value.includes('*'))throw new Error('FRONTEND_URLS entries must be exact HTTPS origins');
  return url.origin;
});
const allowedOrigins = [
  process.env.FRONTEND_URL,
  ...extraFrontendOrigins,
  process.env.NODE_ENV !== 'production' ? 'http://localhost:5173' : null,
].filter((origin): origin is string => Boolean(origin));

app.use((_req,res,next)=>{res.set({'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'});next();});
app.use('/api', (_req,res,next)=>{res.set('Cache-Control','no-store');next();},responseContract);
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    callback(new ApiError(403, 'FORBIDDEN_ORIGIN', 'This origin is not allowed.'));
  },
  credentials: true
}));

app.use(rateLimit);
app.use('/api/course-builder/review/sources',requireAuth,express.json({limit:'2mb'}));
app.use('/api/programmes/:id/import-preview',requireAuth,express.json({limit:'1100kb'}));
app.use('/api/programmes/:id/actions',requireAuth,express.json({limit:'1100kb'}));
app.use('/api/cre/review/import',requireAuth,express.json({limit:'6mb'}));
app.use(express.json({ limit: '256kb' }));
app.use('/api', validateRequest);

app.get('/health', (_, res) => {
  res.json({ status: 'ok', project: 'Project Hail Mary', version: '2.0.0-enterprise' });
});

app.use('/api/intel', intelRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/resources', resourceRoutes);
app.use('/api/sessions', sessionsRoutes);
app.use('/api/portfolio', portfolioRoutes);
app.use('/api/projects', projectsRoutes);
app.use('/api/education', educationRoutes);
app.use('/api/experience', experienceRoutes);
app.use('/api/assessments', assessmentsRoutes);
app.use('/api/knowledge-state', knowledgeRoutes);
app.use('/api/recommendations', recommendationsRoutes);
app.use('/api/paths', pathsRoutes);
app.use('/api/learning', learningRoutes);
app.use('/api/programmes', programmesRoutes);
app.use('/api/course-builder', courseBuilderRoutes);
app.use('/api/learning-planner', learningPlannerRoutes);
app.use('/api/learning-connections', learningConnectionsRoutes);
app.use('/api/career', careerRoutes);
app.use('/api/career-intelligence', careerIntelligenceRoutes);
app.use('/api/cre',creRoutes);
app.use('/api/specializations', specializationsRoutes);
app.use('/api/learning-pilot', learningPilotRoutes);
app.use('/api/learning-reviews', learningReviewsRoutes);

app.use('/api', (_req, res) => { res.status(404).json({ success: false, error: 'API route not found.', code: 'NOT_FOUND' }); });
app.use(globalErrorHandler);

const server=app.listen(PORT, () => {
  console.log(` Project Hail Mary API running → ${process.env.API_URL || `http://localhost:${PORT}`}`);

  if (process.env.CAREER_OPPORTUNITY_SYNC === 'true') {
    let syncing=false;
    const sync = () => {if(syncing)return;syncing=true;void syncDueOpportunitySources().catch(()=>console.error('Opportunity feed refresh unavailable')).finally(()=>{syncing=false;});};
    sync();
    setInterval(sync, 30 * 60 * 1000);
  }

  if (process.env.NODE_ENV === 'production' && process.env.RENDER_EXTERNAL_URL) {
    setInterval(async () => {
      try {
        await fetch(`${process.env.RENDER_EXTERNAL_URL}/health`,{signal:AbortSignal.timeout(8000),redirect:'error'});
        console.log(' Keep-alive ping sent');
      } catch (e) {
        console.error(' Keep-alive failed');void e;
      }
    }, 14 * 60 * 1000); 
  }
});

// Bound slow clients before they can retain request/connection capacity indefinitely.
server.headersTimeout=15_000;
server.requestTimeout=60_000;
server.keepAliveTimeout=5_000;
