import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { User, type UserRole } from '../models/User.js'

export const AUTH_COOKIE_NAME = 'markus_auth'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: UserRole
  assignedEventSlug: string | null
  mustChangePassword: boolean
  isActive: boolean
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser
    }
  }
}

interface JwtPayload {
  sub: string
  role: UserRole
  tokenVersion: number
}

export function isHttpsRequest(req: Request): boolean {
  return env.cookieSecure || req.secure || req.headers['x-forwarded-proto'] === 'https'
}

export function signAuthToken(user: { _id: unknown; role: UserRole; tokenVersion: number }): string {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      tokenVersion: user.tokenVersion
    },
    env.jwtSecret,
    {
      algorithm: 'HS256',
      expiresIn: '8h'
    }
  )
}

export function setAuthCookie(res: Response, req: Request, token: string): void {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttpsRequest(req),
    path: '/',
    maxAge: 8 * 60 * 60 * 1000
  })
}

export function clearAuthCookie(res: Response, req: Request): void {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttpsRequest(req),
    path: '/'
  })
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME]
    if (!token || typeof token !== 'string') {
      res.status(401).json({ error: 'Authentication required.' })
      return
    }

    const payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] }) as JwtPayload
    if (!payload?.sub) {
      res.status(401).json({ error: 'Invalid session token.' })
      return
    }

    const user = await User.findById(payload.sub)
    if (!user || !user.isActive || user.tokenVersion !== payload.tokenVersion) {
      clearAuthCookie(res, req)
      res.status(401).json({ error: 'Session expired or account deactivated.' })
      return
    }

    req.user = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      assignedEventSlug: user.assignedEventSlug,
      mustChangePassword: user.mustChangePassword,
      isActive: user.isActive
    }
    next()
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication session.' })
  }
}

export function requireSuperAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' })
    return
  }
  if (req.user.role !== 'super_admin') {
    res.status(403).json({ error: 'Forbidden: Super Admin privileges are required.' })
    return
  }
  next()
}

export function requireEventAccess(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' })
    return
  }
  if (req.user.role === 'super_admin') {
    next()
    return
  }
  const targetSlug = String(req.params.slug || '').toLowerCase().trim()
  if (req.user.role === 'coordinator' && req.user.assignedEventSlug === targetSlug) {
    next()
    return
  }
  res.status(403).json({ error: 'Forbidden: You do not have access to this event.' })
}
