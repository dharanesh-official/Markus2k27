import bcrypt from 'bcryptjs'
import express from 'express'
import { isValidObjectId, Types } from 'mongoose'
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js'
import { verifyCsrf } from '../middleware/csrf.js'
import { Event } from '../models/Event.js'
import { User, type IUser } from '../models/User.js'
import { createUserSchema, updateUserSchema } from '../utils/validation.js'

const router = express.Router()

function serializeUser(u: IUser) {
  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    role: u.role,
    assignedEventSlug: u.assignedEventSlug,
    isActive: u.isActive,
    mustChangePassword: u.mustChangePassword,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt
  }
}

router.use(requireAuth, requireSuperAdmin)

router.get('/', async (_req, res, next) => {
  try {
    const users = await User.find().sort({ role: 1, createdAt: 1 })
    res.json({ users: users.map(serializeUser) })
  } catch (err) {
    next(err)
  }
})

router.post('/', verifyCsrf, async (req, res, next) => {
  try {
    const parsed = createUserSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid user data.' })
      return
    }

    const data = parsed.data
    const exists = await User.exists({ email: data.email })
    if (exists) {
      res.status(409).json({ error: 'An account with this email already exists.' })
      return
    }

    let assignedEventSlug: string | null = null
    if (data.role === 'coordinator') {
      if (!data.assignedEventSlug) {
        res.status(400).json({ error: 'Please assign an event to the coordinator.' })
        return
      }
      const evExists = await Event.exists({ slug: data.assignedEventSlug })
      if (!evExists) {
        res.status(400).json({ error: 'Assigned event does not exist.' })
        return
      }
      assignedEventSlug = data.assignedEventSlug
    }

    const passwordHash = await bcrypt.hash(data.password, 12)
    const user = await User.create({
      name: data.name,
      email: data.email,
      passwordHash,
      role: data.role,
      assignedEventSlug,
      isActive: data.isActive,
      mustChangePassword: data.role === 'coordinator',
      tokenVersion: 0,
      createdBy: new Types.ObjectId(req.user!.id)
    })

    res.status(201).json({ user: serializeUser(user) })
  } catch (err) {
    next(err)
  }
})

router.patch('/:id', verifyCsrf, async (req, res, next) => {
  try {
    const id = String(req.params.id || '')
    if (!isValidObjectId(id)) {
      res.status(400).json({ error: 'Invalid user ID.' })
      return
    }

    const parsed = updateUserSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid user update payload.' })
      return
    }

    const user = await User.findById(id)
    if (!user) {
      res.status(404).json({ error: 'User not found.' })
      return
    }

    const data = parsed.data
    const isSelf = String(user._id) === req.user!.id

    if (isSelf && data.isActive === false) {
      res.status(400).json({ error: 'You cannot deactivate your own active Super Admin account.' })
      return
    }
    if (isSelf && data.role && data.role !== 'super_admin') {
      res.status(400).json({ error: 'You cannot demote your own Super Admin role.' })
      return
    }

    const nextRole = data.role ?? user.role
    let nextSlug = data.assignedEventSlug !== undefined ? data.assignedEventSlug : user.assignedEventSlug

    if (nextRole === 'coordinator') {
      if (!nextSlug) {
        res.status(400).json({ error: 'Coordinators must be assigned to an event.' })
        return
      }
      const evExists = await Event.exists({ slug: nextSlug })
      if (!evExists) {
        res.status(400).json({ error: 'Assigned event does not exist.' })
        return
      }
    } else {
      nextSlug = null
    }

    if (data.name !== undefined) user.name = data.name
    user.role = nextRole
    user.assignedEventSlug = nextSlug

    if (data.isActive !== undefined) {
      if (user.isActive && !data.isActive) {
        user.tokenVersion += 1
      }
      user.isActive = data.isActive
    }

    if (data.password) {
      user.passwordHash = await bcrypt.hash(data.password, 12)
      user.mustChangePassword = user.role === 'coordinator'
      user.tokenVersion += 1
    }

    await user.save()
    res.json({ user: serializeUser(user) })
  } catch (err) {
    next(err)
  }
})

router.delete('/:id', verifyCsrf, async (req, res, next) => {
  try {
    const id = String(req.params.id || '')
    if (!isValidObjectId(id)) {
      res.status(400).json({ error: 'Invalid user ID.' })
      return
    }
    if (id === req.user!.id) {
      res.status(400).json({ error: 'You cannot delete your own account.' })
      return
    }

    const deleted = await User.findByIdAndDelete(id)
    if (!deleted) {
      res.status(404).json({ error: 'User not found.' })
      return
    }

    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

export default router
