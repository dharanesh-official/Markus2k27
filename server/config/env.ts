import dotenv from 'dotenv'
import crypto from 'crypto'

dotenv.config()

const nodeEnv = process.env.NODE_ENV || 'development'
const isProd = nodeEnv === 'production'

const rawJwtSecret = process.env.JWT_SECRET?.trim()
if (isProd && (!rawJwtSecret || rawJwtSecret.length < 32)) {
  throw new Error('JWT_SECRET must be set and at least 32 characters in production.')
}

// Fallback ephemeral secret in dev/test only if .env is missing; never use hardcoded weak secrets in prod
const fallbackSecret = crypto.randomBytes(32).toString('hex')

const configuredOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)

if (process.env.VERCEL_URL) {
  configuredOrigins.push(`https://${process.env.VERCEL_URL}`)
}
if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
  configuredOrigins.push(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`)
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv,
  isProd,
  mongodbUri: process.env.MONGODB_URI?.trim() || 'mongodb://127.0.0.1:27017/markus_v27',
  jwtSecret: rawJwtSecret && rawJwtSecret.length >= 32 ? rawJwtSecret : fallbackSecret,
  clientOrigins: Array.from(new Set(configuredOrigins)),
  cookieSecure: process.env.COOKIE_SECURE === 'true' || Boolean(process.env.VERCEL),
  seedSuperAdminEmail: (process.env.SEED_SUPER_ADMIN_EMAIL || 'dharanesh@admin.com').trim().toLowerCase(),
  seedSuperAdminPassword: process.env.SEED_SUPER_ADMIN_PASSWORD || 'dharanesh@9090'
}
