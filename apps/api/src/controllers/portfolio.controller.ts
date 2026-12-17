import { Request, Response } from 'express';
import { supabase } from '../lib/supabase';
import { catchAsync } from '../middleware/errorHandler';
import { dbRowToApiProfile } from '../lib/profileFields';
import { projectedShowcase } from '../learning/evidenceShowcase';
import { normalizePublicProjects, normalizePublicProfile } from '../lib/publicPortfolio';
import type { AuthenticatedRequest } from '../types/express';

const PUBLIC_PROFILE_FIELDS =
  'username, name, location, bio, github_url, linkedin_url, x_url, reddit_url, personal_website, leetcode_username, hackerrank_username, portfolio_theme';

const PUBLIC_PROJECT_FIELDS =
  'id, title, status, public_summary, metrics, tech_stack, github_url, live_url, created_at';

export const PortfolioController = {
  preview: catchAsync<AuthenticatedRequest>(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const { data: profile, error: profileError } = await supabase
      .from('user_profiles')
      .select(`${PUBLIC_PROFILE_FIELDS}, portfolio_published`)
      .eq('user_id', req.user.id)
      .single();
    if (profileError && profileError.code !== 'PGRST116') throw profileError;
    if (!profile) return res.status(404).json({ success: false, error: 'Profile not found' });
    const { data: projects, error: projectsError } = await supabase
      .from('hailmary_projects')
      .select(PUBLIC_PROJECT_FIELDS)
      .eq('user_id', req.user.id)
      .eq('sync_to_portfolio', true)
      .order('created_at', { ascending: false });
    if (projectsError) throw projectsError;
    const { portfolio_published, ...publicProfile } = profile;
    res.json({ success: true, data: {
      published: portfolio_published,
      profile: normalizePublicProfile(dbRowToApiProfile(publicProfile)),
      projects: normalizePublicProjects(projects),
      evidence: await projectedShowcase(req.user.id,'portfolio'),
    } });
  }),
  getPublicPortfolio: catchAsync(async (req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store');
    const username = req.params.username.trim();
    if (!/^[a-z0-9][a-z0-9_-]{2,29}$/i.test(username)) return res.status(404).json({ success: false, error: 'Portfolio not found' });

    const { data: profile, error: profileError } = await supabase
      .from('public_profiles')
      .select(PUBLIC_PROFILE_FIELDS)
      .ilike('username', username.replace(/[\\%_]/g, '\\$&'))
      .maybeSingle();

    if (profileError && profileError.code !== 'PGRST116') {
      throw profileError;
    }

    if (!profile) {
      return res.status(404).json({ success: false, error: 'Portfolio not found' });
    }

    const { data: projects, error: projectsError } = await supabase
      .from('public_projects')
      .select(PUBLIC_PROJECT_FIELDS)
      .eq('username', profile.username)
      .order('created_at', { ascending: false });

    if (projectsError) throw projectsError;

    const publicProfile = normalizePublicProfile(dbRowToApiProfile(profile));
    // Resolve only the owner of the already-published handle; never disclose that identifier.
    const {data:owner,error:ownerError}=await supabase.from('user_profiles').select('user_id').eq('username',profile.username).eq('portfolio_published',true).maybeSingle();
    if(ownerError)throw ownerError;
    if(!owner)return res.status(404).json({success:false,error:'Portfolio not found'});
    const evidence=await projectedShowcase(owner.user_id,'portfolio');

    res.status(200).json({
      success: true,
      data: {
        profile: publicProfile,
        projects: normalizePublicProjects(projects), evidence
      }
    });
  })
};
