import bcrypt from 'bcryptjs';
import type { CookieOptions } from 'express';
import { env } from '../../config/env.js';
import { Session } from '../../models/Session.js';
import { User, type IUser } from '../../models/User.js';
import { ApiError } from '../../utils/ApiError.js';
import { generateOpaqueToken, hashToken, signAccessToken } from '../../utils/tokens.js';
import { logger } from '../../utils/logger.js';

export const REFRESH_COOKIE_NAME = 'codespace_refresh_token';

export interface AuthSessionResult {
  user: IUser;
  accessToken: string;
  refreshToken: string;
}

export function getRefreshCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE || (env.isProd && env.COOKIE_SAME_SITE === 'none'),
    sameSite: env.COOKIE_SAME_SITE,
    path: '/api/v1/auth',
    maxAge: env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
  };
}

export function getClearRefreshCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE || (env.isProd && env.COOKIE_SAME_SITE === 'none'),
    sameSite: env.COOKIE_SAME_SITE,
    path: '/api/v1/auth',
  };
}

async function createSessionTokens(
  user: IUser,
  meta: { userAgent?: string; ipAddress?: string }
): Promise<AuthSessionResult> {
  const refreshToken = generateOpaqueToken(48);
  const tokenHash = hashToken(refreshToken);
  const expiresAt = new Date(
    Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000
  );

  await Session.create({
    userId: user._id,
    tokenHash,
    userAgent: (meta.userAgent || '').slice(0, 512),
    ipAddress: (meta.ipAddress || '').slice(0, 128),
    expiresAt,
  });

  const accessToken = signAccessToken(user);
  return { user, accessToken, refreshToken };
}

export async function registerUser(
  input: { name: string; email: string; password: string },
  meta: { userAgent?: string; ipAddress?: string }
): Promise<AuthSessionResult> {
  const existing = await User.findOne({ email: input.email });
  if (existing) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await User.create({
    name: input.name,
    email: input.email,
    passwordHash,
  });

  return createSessionTokens(user, meta);
}

export async function loginUser(
  input: { email: string; password: string },
  meta: { userAgent?: string; ipAddress?: string }
): Promise<AuthSessionResult> {
  const user = await User.findOne({ email: input.email }).select('+passwordHash');
  if (!user) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
  if (!isPasswordValid) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  // Strip passwordHash before returning
  const safeUser = await User.findById(user._id);
  if (!safeUser) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  return createSessionTokens(safeUser, meta);
}

export async function rotateRefreshSession(
  rawRefreshToken: string | undefined,
  meta: { userAgent?: string; ipAddress?: string }
): Promise<AuthSessionResult> {
  if (!rawRefreshToken) {
    throw ApiError.unauthorized('Refresh session not found');
  }

  const tokenHash = hashToken(rawRefreshToken);
  const session = await Session.findOne({ tokenHash });

  if (!session) {
    throw ApiError.unauthorized('Invalid refresh session');
  }

  // Reuse detection: if a rotated token is presented again, revoke all active sessions for the user
  if (session.revokedAt) {
    logger.warn('Refresh token reuse detected, revoking user sessions', {
      userId: session.userId.toString(),
    });
    await Session.updateMany(
      { userId: session.userId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw ApiError.unauthorized('Refresh session was already rotated; please sign in again');
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    session.revokedAt = new Date();
    await session.save();
    throw ApiError.unauthorized('Refresh session expired');
  }

  const user = await User.findById(session.userId);
  if (!user) {
    throw ApiError.unauthorized('User account no longer exists');
  }

  const nextRefreshToken = generateOpaqueToken(48);
  const nextTokenHash = hashToken(nextRefreshToken);

  session.revokedAt = new Date();
  session.replacedByTokenHash = nextTokenHash;
  await session.save();

  await Session.create({
    userId: user._id,
    tokenHash: nextTokenHash,
    userAgent: (meta.userAgent || '').slice(0, 512),
    ipAddress: (meta.ipAddress || '').slice(0, 128),
    expiresAt: new Date(
      Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000
    ),
  });

  const accessToken = signAccessToken(user);
  return { user, accessToken, refreshToken: nextRefreshToken };
}

export async function logoutSession(rawRefreshToken: string | undefined): Promise<void> {
  if (!rawRefreshToken) return;
  const tokenHash = hashToken(rawRefreshToken);
  await Session.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function updateUserProfile(
  userId: string,
  updates: {
    name?: string;
    avatar?: string;
    preferences?: Partial<IUser['preferences']>;
  }
): Promise<IUser> {
  const user = await User.findById(userId);
  if (!user) {
    throw ApiError.notFound('User not found');
  }

  if (updates.name !== undefined) {
    user.name = updates.name;
  }
  if (updates.avatar !== undefined) {
    user.avatar = updates.avatar;
  }
  if (updates.preferences) {
    user.preferences = {
      ...user.preferences,
      ...updates.preferences,
    };
  }

  await user.save();
  return user;
}
