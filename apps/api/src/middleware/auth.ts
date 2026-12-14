import type { Request, Response, NextFunction } from 'express';
import { supabase } from '../lib/supabase';
import type { AuthenticatedRequest } from '../types/express';
import { ApiError } from './errorHandler';

// Only verified requests can reuse the identity for subsequent middleware in the same request.
const verified=new WeakSet<Request>();
export async function requireAuth(req:Request,res:Response,next:NextFunction) {
  res.set('Cache-Control','no-store');
  if(verified.has(req))return next();
  const header=req.headers.authorization;
  const token=typeof header==='string'&&header.length<=8192?header.match(/^Bearer ([^\s]+)$/i)?.[1]:undefined;
  if(!token)return res.status(401).json({error:'Unauthorized — no valid bearer token provided'});
  try{
    const {data,error}=await supabase.auth.getUser(token);
    if(error){if(typeof error.status==='number'&&error.status>=500)return next(new ApiError(503,'AUTH_UNAVAILABLE','Sign-in verification is temporarily unavailable.'));return res.status(401).json({error:'Unauthorized — invalid token'});}
    if(!data.user)return res.status(401).json({error:'Unauthorized — invalid token'});
    (req as AuthenticatedRequest).user=data.user;verified.add(req);next();
  }catch{next(new ApiError(503,'AUTH_UNAVAILABLE','Sign-in verification is temporarily unavailable.'));}
}
