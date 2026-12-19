import cookieParser from 'cookie-parser'
import cors from 'cors'
import express, { type NextFunction, type Request, type Response } from 'express'
import fs from 'fs'
import helmet from 'helmet'
import multer from 'multer'
import path from 'path'
import { connectDatabase } from './config/db.js'
import { env } from './config/env.js'
import { apiRateLimiter } from './middleware/rateLimit.js'
import adminEventsRoutes from './routes/adminEvents.js'
import adminSettingsRoutes from './routes/adminSettings.js'
import adminUsersRoutes from './routes/adminUsers.js'
import authRoutes from './routes/auth.js'
import publicRoutes from './routes/public.js'
import { ensureSeedData } from './seed/seedData.js'

let dbReadyPromise: Promise<void> | null = null

async function ensureDbReady(): Promise<void> {
  if (!dbReadyPromise) {
    dbReadyPromise = (async () => {
      await connectDatabase()
      await ensureSeedData()
    })().catch((err) => {
      dbReadyPromise = null
      throw err
    })
  }
  return dbReadyPromise
}

export function createApp() {
  const app = express()

  app.set('trust proxy', 1)
  app.disable('x-powered-by')

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'", ...env.clientOrigins],
          frameAncestors: ["'none'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"]
        }
      },
      crossOriginEmbedderPolicy: false
    })
  )

  app.use((req, res, next) => {
    const host = req.get('x-forwarded-host') || req.get('host')
    const dynamicOrigins = host
      ? [...env.clientOrigins, `${req.protocol}://${host}`, `https://${host}`]
      : env.clientOrigins

    return cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true)
        if (dynamicOrigins.includes(origin)) return callback(null, true)
        return callback(new Error('Origin not allowed by CORS'))
      },
      credentials: true,
      allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'X-Portal-Mode']
    })(req, res, next)
  })

  app.use(express.json({ limit: '1mb' }))
  app.use(express.urlencoded({ extended: false, limit: '1mb' }))
  app.use(cookieParser())

  app.use('/api', (req, res, next) => {
    if (req.path !== '/public/mascot-image') {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
    }
    next()
  })

  app.use('/api', apiRateLimiter)

  app.get('/api/health', async (_req, res) => {
    if (env.configErrors.length > 0) {
      res.status(500).json({ ok: false, configErrors: env.configErrors })
      return
    }
    try {
      await ensureDbReady()
      res.json({ ok: true, db: 'connected' })
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Database connection failed'
      })
    }
  })

  // Ensure DB & seed data for DB-backed routes (skipped in tests which manage mongoose directly)
  app.use('/api', async (req, res, next) => {
    if (env.nodeEnv === 'test' || req.path === '/auth/csrf-token' || req.path === '/health') {
      next()
      return
    }
    if (env.configErrors.length > 0) {
      res.status(500).json({ error: env.configErrors[0] })
      return
    }
    try {
      await ensureDbReady()
      next()
    } catch (err) {
      console.error('[DB Ready Error]', err)
      res.status(500).json({
        error: 'Database connection failed. Verify MONGODB_URI and MongoDB Atlas IP Network Access (0.0.0.0/0).'
      })
    }
  })

  app.use('/api/public', publicRoutes)
  app.use('/api/auth', authRoutes)
  app.use('/api/admin/events', adminEventsRoutes)
  app.use('/api/admin/users', adminUsersRoutes)
  app.use('/api/admin/settings', adminSettingsRoutes)

  // Unknown API route handler
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' })
  })

  // Serve built frontend in non-Vercel production when dist exists
  if (env.isProd && !env.isVercel) {
    const distDir = path.resolve(process.cwd(), 'dist')
    const indexHtml = path.join(distDir, 'index.html')
    if (fs.existsSync(indexHtml)) {
      app.use(express.static(distDir))
      app.use((_req, res) => {
        res.sendFile(indexHtml)
      })
    }
  }

  // Centralized error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: 'Image file is too large. Maximum allowed size is 5 MB.' })
        return
      }
      res.status(400).json({ error: 'Invalid file upload request.' })
      return
    }

    if (err instanceof Error && err.message === 'Origin not allowed by CORS') {
      res.status(403).json({ error: 'Forbidden origin.' })
      return
    }

    console.error('[API Error]', err)
    res.status(500).json({ error: 'An internal server error occurred.' })
  })

  return app
}
