import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import {
  REFRESH_COOKIE_NAME,
  getClearRefreshCookieOptions,
  getRefreshCookieOptions,
  loginUser,
  logoutSession,
  registerUser,
  rotateRefreshSession,
  updateUserProfile,
} from './auth.service.js';

function requestMeta(req: Request) {
  return {
    userAgent: req.get('user-agent') || '',
    ipAddress: req.ip || '',
  };
}

export const register = asyncHandler(async (req: Request, res: Response) => {
  const result = await registerUser(req.body, requestMeta(req));
  res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
  sendSuccess(
    res,
    {
      user: result.user,
      accessToken: result.accessToken,
    },
    201,
    'Account created successfully'
  );
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const result = await loginUser(req.body, requestMeta(req));
  res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
  sendSuccess(
    res,
    {
      user: result.user,
      accessToken: result.accessToken,
    },
    200,
    'Logged in successfully'
  );
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  try {
    const result = await rotateRefreshSession(rawToken, requestMeta(req));
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
    sendSuccess(res, {
      user: result.user,
      accessToken: result.accessToken,
    });
  } catch (error) {
    res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
    throw error;
  }
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  await logoutSession(rawToken);
  res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
  sendSuccess(res, { loggedOut: true }, 200, 'Logged out successfully');
});

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  sendSuccess(res, { user: req.user });
});

export const updateMe = asyncHandler(async (req: Request, res: Response) => {
  const updated = await updateUserProfile(req.user!._id.toString(), req.body);
  sendSuccess(res, { user: updated }, 200, 'Profile updated');
});
