import type { AuthenticatedRequest } from '../types/express';
import { supabase } from '../lib/supabase';
import { ApiError, catchAsync } from '../middleware/errorHandler';
import { portfolioHandle, portfolioPath } from '@hailmary/types/pageCatalog.cjs';
import { apiUpdatesToDbRow, dbRowToApiProfile } from '../lib/profileFields';

const UPDATABLE_PROFILE_FIELDS = [
  'username',
  'name',
  'location',
  'bio',
  'github_url',
  'linkedin_url',
  'twitter_url',
  'reddit_url',
  'website_url',
  'leetcode_username',
  'hackerrank_username',
  'weekly_goal_hours',
  'portfolio_theme',
  'portfolio_published',
] as const;

function pickUpdatableFields(body: Record<string, unknown>) {
  const updates: Record<string, unknown> = {};
  for (const field of UPDATABLE_PROFILE_FIELDS) {
    if (field in body) updates[field] = body[field];
  }
  if (typeof updates.username === 'string') {
    updates.username = updates.username.trim();
  }
  return updates;
}

export const ProfileController = {
  getProfile: catchAsync<AuthenticatedRequest>(async (req, res) => {
    const user = req.user;
    
    const { data, error } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (error && error.code !== 'PGRST116') {
      throw error;
    }

    res.status(200).json({ success: true, data: data ? dbRowToApiProfile(data) : null });
  }),

  updateProfile: catchAsync<AuthenticatedRequest>(async (req, res) => {
    const user = req.user;
    if ('portfolio_published' in req.body && typeof req.body.portfolio_published !== 'boolean') {
      return res.status(400).json({ success: false, error: 'Portfolio visibility must be a boolean.' });
    }

    const updates = apiUpdatesToDbRow(pickUpdatableFields(req.body));

    // A publication toggle is an owner-scoped update, not a profile insert/upsert.
    // Confirm both the stored handle and the row that actually changed.
    if (Object.keys(updates).length===1 && typeof updates.portfolio_published==='boolean') {
      const published=updates.portfolio_published;
      const {data:current,error:readError}=await supabase.from('user_profiles').select('username,portfolio_published').eq('user_id',user.id).maybeSingle();
      if(readError)throw readError;
      if(!current)throw new ApiError(404,'PROFILE_NOT_FOUND','Save your profile before publishing a portfolio.');
      if(published&&(typeof current.username!=='string'||!/^[a-z0-9][a-z0-9_-]{2,29}$/i.test(current.username)||portfolioHandle(portfolioPath(current.username))!==current.username)){
        throw new ApiError(400,'PORTFOLIO_USERNAME_REQUIRED','Choose a valid portfolio username in your profile before publishing.');
      }
      let query=supabase.from('user_profiles').update({portfolio_published:published}).eq('user_id',user.id);
      if(published)query=query.eq('username',current.username);
      const {data:saved,error:saveError}=await query.select('username,portfolio_published').maybeSingle();
      if(saveError?.message==='PORTFOLIO_USE_WORKSPACE')throw new ApiError(409,'PORTFOLIO_USE_WORKSPACE','Review and publish this portfolio from its workspace.');
      if(saveError)throw saveError;
      if(!saved||saved.portfolio_published!==published)throw new ApiError(409,'PORTFOLIO_CHANGED','Your profile changed. Review the public fields before retrying.');
      res.status(200).json({success:true,data:saved});
      return;
    }

    // Older clients can save a full profile snapshot. Never let a stale visibility
    // field in a normal profile/resume edit publish or unpublish a portfolio.
    delete updates.portfolio_published;
    const { error } = await supabase
      .from('user_profiles')
      .upsert({
        user_id: user.id,
        ...updates
      });

    if (error) throw error;
    res.status(200).json({ success: true });
  })
};
