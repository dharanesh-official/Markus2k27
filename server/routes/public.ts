import express from 'express'
import { Event, type IEvent } from '../models/Event.js'
import { SiteSettings, type ISiteSettings } from '../models/SiteSettings.js'

const router = express.Router()

export function serializePublicEvent(ev: IEvent) {
  const open = Boolean(ev.registrationOpen && ev.googleFormUrl && ev.googleFormUrl.trim())
  return {
    slug: ev.slug,
    title: ev.title,
    accent: ev.accent,
    icon: ev.icon,
    visualLabel: ev.visualLabel,
    order: ev.order,
    intro: ev.intro,
    coordinators: ev.coordinators,
    registrationOpen: open,
    googleFormUrl: open ? ev.googleFormUrl : '',
    closingDate: ev.closingDate,
    paymentInstructions: ev.paymentInstructions,
    content: ev.content
  }
}

export function serializePublicSettings(settings: ISiteSettings | null) {
  const version = settings?.mascot?.version ?? 1
  const hasCustomMascot = Boolean(settings?.mascot?.contentType)
  const schedule = settings?.symposiumSchedule?.date
    ? {
        date: settings.symposiumSchedule.date,
        time: settings.symposiumSchedule.time || '00:00',
        targetIso:
          settings.symposiumSchedule.targetIso ||
          `${settings.symposiumSchedule.date}T${settings.symposiumSchedule.time || '00:00'}:00+05:30`
      }
    : {
        date: '2027-01-11',
        time: '00:00',
        targetIso: '2027-01-11T00:00:00+05:30'
      }

  return {
    symposiumSchedule: schedule,
    contacts: settings?.contacts ?? [],
    departmentContact: settings?.departmentContact ?? {
      email: '',
      phone: '',
      address: 'Department of Computer Technology – PG, Kongu Engineering College',
      note: 'Reach out to the symposium organizers for official queries and coordination.'
    },
    socialLinks: settings?.socialLinks ?? {
      instagram: '',
      linkedin: ''
    },
    mascotUrl: hasCustomMascot ? `/api/public/mascot-image?v=${version}` : '/assets/markus-2k27-logo.png',
    hasCustomMascot
  }
}

router.get('/bootstrap', async (_req, res, next) => {
  try {
    const [events, settings] = await Promise.all([
      Event.find().sort({ order: 1, createdAt: 1 }),
      SiteSettings.findOne({ key: 'global' })
    ])
    res.json({
      events: events.map(serializePublicEvent),
      settings: serializePublicSettings(settings)
    })
  } catch (err) {
    next(err)
  }
})

router.get('/events', async (_req, res, next) => {
  try {
    const events = await Event.find().sort({ order: 1, createdAt: 1 })
    res.json({ events: events.map(serializePublicEvent) })
  } catch (err) {
    next(err)
  }
})

router.get('/events/:slug', async (req, res, next) => {
  try {
    const slug = String(req.params.slug || '').toLowerCase().trim()
    const event = await Event.findOne({ slug })
    if (!event) {
      res.status(404).json({ error: 'Event not found.' })
      return
    }
    res.json({ event: serializePublicEvent(event) })
  } catch (err) {
    next(err)
  }
})

router.get('/mascot-image', async (_req, res, next) => {
  try {
    const settings = await SiteSettings.findOne({ key: 'global' }).select('+mascot.data')
    if (!settings?.mascot?.data || !settings.mascot.contentType) {
      res.redirect(302, '/assets/markus-2k27-logo.png')
      return
    }

    res.setHeader('Content-Type', settings.mascot.contentType)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'public, max-age=3600')
    res.send(settings.mascot.data)
  } catch (err) {
    next(err)
  }
})

export default router
