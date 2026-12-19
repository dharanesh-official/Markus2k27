import dotenv from 'dotenv'
import crypto from 'crypto'

dotenv.config()

const nodeEnv = process.env.NODE_ENV || 'development'
const isVercel = Boolean(process.env.VERCEL)
const isProd = nodeEnv === 'production' || isVercel

const rawJwtSecret = process.env.JWT_SECRET?.trim() || ''
const rawMongoUri = process.env.MONGODB_URI?.trim() || ''

const configErrors: string[] = []
if (isProd && rawJwtSecret.length < 32) {
  configErrors.push('JWT_SECRET must be set to a random string of at least 32 characters in production.')
}
if (isVercel && !rawMongoUri) {
  configErrors.push('MONGODB_URI environment variable is missing.')
}

// Ephemeral fallback avoids crashing module import so /api/health can report config diagnostics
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
  isVercel,
  configErrors,
  mongodbUri: rawMongoUri || 'mongodb://127.0.0.1:27017/markus_v27',
  jwtSecret: rawJwtSecret.length >= 32 ? rawJwtSecret : fallbackSecret,
  clientOrigins: Array.from(new Set(configuredOrigins)),
  cookieSecure: process.env.COOKIE_SECURE === 'true' || isVercel,
  seedSuperAdminEmail: (process.env.SEED_SUPER_ADMIN_EMAIL || 'dharanesh@admin.com').trim().toLowerCase(),
  seedSuperAdminPassword: process.env.SEED_SUPER_ADMIN_PASSWORD || 'dharanesh@9090'
}
