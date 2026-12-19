import bcrypt from 'bcryptjs'
import express from 'express'
import {
  clearAuthCookie,
  getRequestedPortal,
  requireAuth,
  setAuthCookie,
  signAuthToken
} from '../middleware/auth.js'
import { issueCsrfToken, verifyCsrf } from '../middleware/csrf.js'
import { loginRateLimiter } from '../middleware/rateLimit.js'
import { User } from '../models/User.js'
import { changePasswordSchema, loginSchema } from '../utils/validation.js'

const router = express.Router()

// Precomputed dummy hash for constant-time rejection when email does not exist
const DUMMY_BCRYPT_HASH = '$2a$12$C6UzMDM.H6dfI/f/IKcEeO9aS3vS8q3s5F1Q8U4G2s5B7W1r0P4Xe'

router.get('/csrf-token', (req, res) => {
  const csrfToken = issueCsrfToken(req, res)
  res.json({ csrfToken })
})

router.post('/login', loginRateLimiter, verifyCsrf, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials payload.' })
      return
    }

    const { email, password, portal } = parsed.data
    const user = await User.findOne({ email }).select('+passwordHash')

    const passwordMatches = user
      ? await bcrypt.compare(password, user.passwordHash)
      : await bcrypt.compare(password, DUMMY_BCRYPT_HASH)

    if (!user || !passwordMatches) {
      res.status(401).json({ error: 'Invalid email or password.' })
      return
    }

    if (!user.isActive) {
      res.status(403).json({ error: 'This account has been deactivated. Contact the Super Admin.' })
      return
    }

    if (portal === 'admin' && user.role !== 'super_admin') {
      res.status(403).json({ error: 'Access denied. Event Coordinators cannot log in through the Admin URL.' })
      return
    }

    if (portal === 'coordinator' && user.role !== 'coordinator') {
      res.status(403).json({ error: 'Access denied. Only Event Coordinators can log in through this URL.' })
      return
    }

    user.lastLoginAt = new Date()
    await user.save()

    const token = signAuthToken(user)
    setAuthCookie(res, req, token, user.role)
    issueCsrfToken(req, res)

    res.json({
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        assignedEventSlug: user.assignedEventSlug,
        mustChangePassword: user.mustChangePassword
      }
    })
  } catch (err) {
    next(err)
  }
})

router.post('/logout', verifyCsrf, (req, res) => {
  clearAuthCookie(res, req, getRequestedPortal(req))
  res.json({ ok: true })
})

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user })
})

router.post('/change-password', requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const parsed = changePasswordSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password input.' })
      return
    }

    const { currentPassword, newPassword } = parsed.data
    if (currentPassword === newPassword) {
      res.status(400).json({ error: 'New password must be different from your current password.' })
      return
    }

    const user = await User.findById(req.user!.id).select('+passwordHash')
    if (!user) {
      res.status(404).json({ error: 'User account not found.' })
      return
    }

    const valid = await bcrypt.compare(currentPassword, user.passwordHash)
    if (!valid) {
      res.status(400).json({ error: 'Current password is incorrect.' })
      return
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12)
    user.mustChangePassword = false
    user.tokenVersion += 1
    await user.save()

    // Rotate session cookie so current user remains logged in while old sessions invalidate
    const token = signAuthToken(user)
    setAuthCookie(res, req, token, user.role)

    res.json({
      message: 'Password updated successfully.',
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        assignedEventSlug: user.assignedEventSlug,
        mustChangePassword: user.mustChangePassword
      }
    })
  } catch (err) {
    next(err)
  }
})

export default router
