import express from 'express'
import { Types } from 'mongoose'
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js'
import { verifyCsrf } from '../middleware/csrf.js'
import { detectValidImageMime, imageUpload } from '../middleware/upload.js'
import { SiteSettings } from '../models/SiteSettings.js'
import { updateSettingsSchema } from '../utils/validation.js'
import { serializePublicSettings } from './public.js'

const router = express.Router()

router.use(requireAuth, requireSuperAdmin)

async function getOrCreateSettings() {
  let settings = await SiteSettings.findOne({ key: 'global' })
  if (!settings) {
    settings = await SiteSettings.create({ key: 'global' })
  }
  return settings
}

router.get('/', async (_req, res, next) => {
  try {
    const settings = await getOrCreateSettings()
    res.json({
      settings: {
        ...serializePublicSettings(settings),
        mascotFilename: settings.mascot?.filename ?? null,
        mascotUpdatedAt: settings.mascot?.updatedAt ?? null
      }
    })
  } catch (err) {
    next(err)
  }
})

router.patch('/', verifyCsrf, async (req, res, next) => {
  try {
    const parsed = updateSettingsSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid site settings.' })
      return
    }

    const settings = await getOrCreateSettings()
    const data = parsed.data

    if (data.symposiumSchedule !== undefined) {
      const { date, time } = data.symposiumSchedule
      settings.symposiumSchedule = {
        date,
        time,
        targetIso: `${date}T${time}:00+05:30`
      }
    }
    if (data.contacts !== undefined) {
      settings.contacts = data.contacts
    }
    if (data.departmentContact !== undefined) {
      if (data.departmentContact.email !== undefined) settings.departmentContact.email = data.departmentContact.email
      if (data.departmentContact.phone !== undefined) settings.departmentContact.phone = data.departmentContact.phone
      if (data.departmentContact.address !== undefined) settings.departmentContact.address = data.departmentContact.address
      if (data.departmentContact.note !== undefined) settings.departmentContact.note = data.departmentContact.note
    }
    if (data.socialLinks !== undefined) {
      if (data.socialLinks.instagram !== undefined) settings.socialLinks.instagram = data.socialLinks.instagram
      if (data.socialLinks.linkedin !== undefined) settings.socialLinks.linkedin = data.socialLinks.linkedin
    }

    settings.updatedBy = new Types.ObjectId(req.user!.id)
    await settings.save()

    res.json({
      settings: {
        ...serializePublicSettings(settings),
        mascotFilename: settings.mascot?.filename ?? null,
        mascotUpdatedAt: settings.mascot?.updatedAt ?? null
      }
    })
  } catch (err) {
    next(err)
  }
})

router.post('/mascot', verifyCsrf, imageUpload.single('mascot'), async (req, res, next) => {
  try {
    if (!req.file?.buffer) {
      res.status(400).json({ error: 'Please select an image file to upload.' })
      return
    }

    const detectedMime = detectValidImageMime(req.file.buffer)
    if (!detectedMime) {
      res.status(400).json({ error: 'Invalid image format. Only PNG, JPEG, and WEBP files are allowed.' })
      return
    }

    const settings = await getOrCreateSettings()
    settings.mascot = {
      data: req.file.buffer,
      contentType: detectedMime,
      filename: req.file.originalname.slice(0, 120),
      updatedAt: new Date(),
      version: (settings.mascot?.version ?? 1) + 1
    }
    settings.updatedBy = new Types.ObjectId(req.user!.id)
    await settings.save()

    res.json({
      message: 'Mascot image updated successfully.',
      settings: {
        ...serializePublicSettings(settings),
        mascotFilename: settings.mascot.filename,
        mascotUpdatedAt: settings.mascot.updatedAt
      }
    })
  } catch (err) {
    next(err)
  }
})

router.delete('/mascot', verifyCsrf, async (req, res, next) => {
  try {
    const settings = await getOrCreateSettings()
    settings.mascot = {
      data: null,
      contentType: null,
      filename: null,
      updatedAt: null,
      version: (settings.mascot?.version ?? 1) + 1
    }
    settings.updatedBy = new Types.ObjectId(req.user!.id)
    await settings.save()

    res.json({
      message: 'Mascot image reset to default.',
      settings: {
        ...serializePublicSettings(settings),
        mascotFilename: null,
        mascotUpdatedAt: null
      }
    })
  } catch (err) {
    next(err)
  }
})

export default router
