import crypto from 'crypto'
import type { NextFunction, Request, Response } from 'express'
import { env } from '../config/env.js'
import { isHttpsRequest } from './auth.js'

export const CSRF_COOKIE_NAME = 'markus_csrf'
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

export function issueCsrfToken(req: Request, res: Response): string {
  const existing = req.cookies?.[CSRF_COOKIE_NAME]
  const token =
    typeof existing === 'string' && /^[a-f0-9]{64}$/.test(existing)
      ? existing
      : crypto.randomBytes(32).toString('hex')

  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    sameSite: 'lax',
    secure: isHttpsRequest(req),
    path: '/',
    maxAge: 8 * 60 * 60 * 1000
  })

  return token
}

export function verifyCsrf(req: Request, res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    next()
    return
  }

  // Verify Origin header if supplied by browser
  const origin = req.headers.origin
  if (origin) {
    const host = req.get('x-forwarded-host') || req.get('host')
    const allowed = new Set(env.clientOrigins)
    if (host) {
      allowed.add(`${req.protocol}://${host}`)
      allowed.add(`https://${host}`)
    }
    if (!allowed.has(origin)) {
      res.status(403).json({ error: 'Forbidden: Invalid request origin.' })
      return
    }
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME]
  const headerToken = req.headers['x-csrf-token']

  if (
    typeof cookieToken !== 'string' ||
    typeof headerToken !== 'string' ||
    cookieToken.length !== 64 ||
    headerToken.length !== 64
  ) {
    res.status(403).json({ error: 'Invalid or missing CSRF token.' })
    return
  }

  const cookieBuf = Buffer.from(cookieToken, 'utf8')
  const headerBuf = Buffer.from(headerToken, 'utf8')
  if (cookieBuf.length !== headerBuf.length || !crypto.timingSafeEqual(cookieBuf, headerBuf)) {
    res.status(403).json({ error: 'CSRF token mismatch.' })
    return
  }

  next()
}
