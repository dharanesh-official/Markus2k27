import express from 'express'
import mongoose, { Types } from 'mongoose'
import { z } from 'zod'
import { requireAuth, requireEventAccess, requireSuperAdmin } from '../middleware/auth.js'
import { verifyCsrf } from '../middleware/csrf.js'
import { Event, type IEvent } from '../models/Event.js'
import { User } from '../models/User.js'
import { createEventSchema, updateEventSchema, updateRegistrationSchema } from '../utils/validation.js'

const router = express.Router()

const REOPEN_FORBIDDEN_MESSAGE =
  'You do not have permission to reopen event registration. Please contact the Super Admin.'

function serializeAdminEvent(ev: IEvent) {
  return {
    id: String(ev._id),
    slug: ev.slug,
    title: ev.title,
    accent: ev.accent,
    icon: ev.icon,
    visualLabel: ev.visualLabel,
    order: ev.order,
    intro: ev.intro,
    coordinators: ev.coordinators,
    registrationOpen: ev.registrationOpen,
    googleFormUrl: ev.googleFormUrl,
    closingDate: ev.closingDate,
    paymentInstructions: ev.paymentInstructions,
    content: ev.content,
    updatedAt: ev.updatedAt
  }
}

router.use(requireAuth)

router.use((req, res, next) => {
  if (req.user?.role === 'coordinator' && req.user.mustChangePassword) {
    res.status(403).json({
      error: 'Password change required. Please change your default password before accessing your event panel.'
    })
    return
  }
  next()
})

router.get('/', async (req, res, next) => {
  try {
    if (req.user!.role === 'super_admin') {
      const events = await Event.find().sort({ order: 1, createdAt: 1 })
      res.json({ events: events.map(serializeAdminEvent) })
      return
    }

    if (!req.user!.assignedEventSlug) {
      res.json({ events: [] })
      return
    }

    const event = await Event.findOne({ slug: req.user!.assignedEventSlug })
    res.json({ events: event ? [serializeAdminEvent(event)] : [] })
  } catch (err) {
    next(err)
  }
})

router.get('/:slug', requireEventAccess, async (req, res, next) => {
  try {
    const slug = String(req.params.slug || '').toLowerCase().trim()
    const event = await Event.findOne({ slug })
    if (!event) {
      res.status(404).json({ error: 'Event not found.' })
      return
    }
    res.json({ event: serializeAdminEvent(event) })
  } catch (err) {
    next(err)
  }
})

router.post('/', requireSuperAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const parsed = createEventSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid event data.' })
      return
    }

    const data = parsed.data
    const existing = await Event.findOne({ slug: data.slug })
    if (existing) {
      res.status(409).json({ error: 'An event with this slug already exists.' })
      return
    }

    if (data.registrationOpen && !data.googleFormUrl.trim()) {
      res.status(400).json({ error: 'A valid Google Forms URL is required to enable registration.' })
      return
    }

    const maxOrderDoc = await Event.findOne().sort({ order: -1 }).select('order')
    const nextOrder = data.order ?? ((maxOrderDoc?.order ?? 0) + 1)

    const created = await Event.create({
      slug: data.slug,
      title: data.title,
      accent: data.accent,
      icon: data.icon,
      visualLabel: data.visualLabel,
      order: nextOrder,
      intro: data.intro,
      coordinators: data.coordinators ?? { staff: [], students: [] },
      registrationOpen: data.registrationOpen,
      googleFormUrl: data.googleFormUrl,
      closingDate: data.closingDate ?? null,
      paymentInstructions: data.paymentInstructions ?? null,
      content: {
        about: {
          overview: data.content?.about?.overview ?? '',
          description: data.content?.about?.description ?? '',
          importantInfo: data.content?.about?.importantInfo ?? ''
        },
        rules: {
          guidelines: data.content?.rules?.guidelines ?? '',
          rulesList: data.content?.rules?.rulesList ?? [],
          participationInstructions: data.content?.rules?.participationInstructions ?? ''
        },
        eligibility: {
          criteria: data.content?.eligibility?.criteria ?? '',
          participationType: data.content?.eligibility?.participationType ?? '',
          maxTeamSize: data.content?.eligibility?.maxTeamSize ?? null,
          otherRequirements: data.content?.eligibility?.otherRequirements ?? ''
        },
        rounds: {
          numberOfRounds: data.content?.rounds?.numberOfRounds ?? null,
          roundDescriptions: data.content?.rounds?.roundDescriptions ?? '',
          judgingCriteria: data.content?.rounds?.judgingCriteria ?? '',
          evaluationProcedures: data.content?.rounds?.evaluationProcedures ?? '',
          scoringDetails: data.content?.rounds?.scoringDetails ?? ''
        }
      },
      updatedBy: new Types.ObjectId(req.user!.id)
    })

    res.status(201).json({ event: serializeAdminEvent(created) })
  } catch (err) {
    next(err)
  }
})

const bulkRegistrationSchema = z.object({
  registrationOpen: z.boolean()
})

router.patch('/bulk-registration', requireSuperAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const parsed = bulkRegistrationSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid bulk registration payload.' })
      return
    }

    const { registrationOpen } = parsed.data
    const userId = new Types.ObjectId(req.user!.id)

    if (!registrationOpen) {
      const result = await Event.updateMany({}, { $set: { registrationOpen: false, updatedBy: userId } })
      const allEvents = await Event.find().sort({ order: 1, createdAt: 1 })
      res.json({
        events: allEvents.map(serializeAdminEvent),
        updatedCount: result.modifiedCount,
        skippedEvents: [],
        message: 'Registration has been turned OFF for all events.'
      })
      return
    }

    const allBefore = await Event.find().sort({ order: 1, createdAt: 1 })
    const eligibleSlugs: string[] = []
    const skippedEvents: string[] = []

    for (const ev of allBefore) {
      if (ev.googleFormUrl && ev.googleFormUrl.trim()) {
        eligibleSlugs.push(ev.slug)
      } else {
        skippedEvents.push(ev.title)
      }
    }

    if (eligibleSlugs.length === 0) {
      res.status(400).json({
        error: 'No events have a Google Forms registration URL yet. Add a form URL to at least one event first.'
      })
      return
    }

    await Event.updateMany(
      { slug: mongoose.trusted({ $in: eligibleSlugs }) },
      { $set: { registrationOpen: true, updatedBy: userId } }
    )

    const allAfter = await Event.find().sort({ order: 1, createdAt: 1 })
    const message =
      skippedEvents.length > 0
        ? `Registration turned ON for ${eligibleSlugs.length} event(s). Skipped ${skippedEvents.length} event(s) missing a Google Form URL: ${skippedEvents.join(', ')}.`
        : `Registration has been turned ON for all ${eligibleSlugs.length} events.`

    res.json({
      events: allAfter.map(serializeAdminEvent),
      updatedCount: eligibleSlugs.length,
      skippedEvents,
      message
    })
  } catch (err) {
    next(err)
  }
})

router.patch('/:slug', requireEventAccess, verifyCsrf, async (req, res, next) => {
  try {
    const slug = String(req.params.slug || '').toLowerCase().trim()
    const event = await Event.findOne({ slug })
    if (!event) {
      res.status(404).json({ error: 'Event not found.' })
      return
    }

    const parsed = updateEventSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid event update payload.' })
      return
    }

    const data = parsed.data
    const isSuperAdmin = req.user!.role === 'super_admin'

    // Enforce strict coordinator registration restriction on backend
    if (!isSuperAdmin && data.registrationOpen === true) {
      res.status(403).json({ error: REOPEN_FORBIDDEN_MESSAGE })
      return
    }

    // Coordinators cannot mutate super-admin-only structural fields
    if (!isSuperAdmin) {
      if (
        data.accent !== undefined ||
        data.icon !== undefined ||
        data.visualLabel !== undefined ||
        data.order !== undefined ||
        data.coordinators !== undefined
      ) {
        res.status(403).json({ error: 'Forbidden: Only Super Admin can modify structural event settings or coordinator assignments.' })
        return
      }
    }

    const nextFormUrl = data.googleFormUrl !== undefined ? data.googleFormUrl : event.googleFormUrl
    const nextRegOpen = data.registrationOpen !== undefined ? data.registrationOpen : event.registrationOpen

    if (nextRegOpen && !nextFormUrl.trim()) {
      res.status(400).json({ error: 'Please provide a valid Google Forms registration link before enabling registration.' })
      return
    }

    if (data.title !== undefined) event.title = data.title
    if (data.intro !== undefined) event.intro = data.intro
    if (data.googleFormUrl !== undefined) event.googleFormUrl = data.googleFormUrl
    if (data.closingDate !== undefined) event.closingDate = data.closingDate
    if (data.paymentInstructions !== undefined) event.paymentInstructions = data.paymentInstructions
    if (data.registrationOpen !== undefined) event.registrationOpen = data.registrationOpen

    if (isSuperAdmin) {
      if (data.accent !== undefined) event.accent = data.accent
      if (data.icon !== undefined) event.icon = data.icon
      if (data.visualLabel !== undefined) event.visualLabel = data.visualLabel
      if (data.order !== undefined) event.order = data.order
      if (data.coordinators !== undefined) event.coordinators = data.coordinators
    }

    if (data.content) {
      if (data.content.about) {
        if (data.content.about.overview !== undefined) event.content.about.overview = data.content.about.overview
        if (data.content.about.description !== undefined) event.content.about.description = data.content.about.description
        if (data.content.about.importantInfo !== undefined) event.content.about.importantInfo = data.content.about.importantInfo
      }
      if (data.content.rules) {
        if (data.content.rules.guidelines !== undefined) event.content.rules.guidelines = data.content.rules.guidelines
        if (data.content.rules.rulesList !== undefined) event.content.rules.rulesList = data.content.rules.rulesList
        if (data.content.rules.participationInstructions !== undefined) {
          event.content.rules.participationInstructions = data.content.rules.participationInstructions
        }
      }
      if (data.content.eligibility) {
        if (data.content.eligibility.criteria !== undefined) event.content.eligibility.criteria = data.content.eligibility.criteria
        if (data.content.eligibility.participationType !== undefined) {
          event.content.eligibility.participationType = data.content.eligibility.participationType
        }
        if (data.content.eligibility.maxTeamSize !== undefined) {
          event.content.eligibility.maxTeamSize = data.content.eligibility.maxTeamSize
        }
        if (data.content.eligibility.otherRequirements !== undefined) {
          event.content.eligibility.otherRequirements = data.content.eligibility.otherRequirements
        }
      }
      if (data.content.rounds) {
        if (data.content.rounds.numberOfRounds !== undefined) event.content.rounds.numberOfRounds = data.content.rounds.numberOfRounds
        if (data.content.rounds.roundDescriptions !== undefined) {
          event.content.rounds.roundDescriptions = data.content.rounds.roundDescriptions
        }
        if (data.content.rounds.judgingCriteria !== undefined) event.content.rounds.judgingCriteria = data.content.rounds.judgingCriteria
        if (data.content.rounds.evaluationProcedures !== undefined) {
          event.content.rounds.evaluationProcedures = data.content.rounds.evaluationProcedures
        }
        if (data.content.rounds.scoringDetails !== undefined) event.content.rounds.scoringDetails = data.content.rounds.scoringDetails
      }
    }

    event.updatedBy = new Types.ObjectId(req.user!.id)
    await event.save()

    res.json({ event: serializeAdminEvent(event) })
  } catch (err) {
    next(err)
  }
})

router.patch('/:slug/registration', requireEventAccess, verifyCsrf, async (req, res, next) => {
  try {
    const slug = String(req.params.slug || '').toLowerCase().trim()
    const event = await Event.findOne({ slug })
    if (!event) {
      res.status(404).json({ error: 'Event not found.' })
      return
    }

    const parsed = updateRegistrationSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration settings.' })
      return
    }

    const data = parsed.data
    if (req.user!.role !== 'super_admin' && data.registrationOpen === true) {
      res.status(403).json({ error: REOPEN_FORBIDDEN_MESSAGE })
      return
    }

    const nextFormUrl = data.googleFormUrl !== undefined ? data.googleFormUrl : event.googleFormUrl
    const nextRegOpen = data.registrationOpen !== undefined ? data.registrationOpen : event.registrationOpen

    if (nextRegOpen && !nextFormUrl.trim()) {
      res.status(400).json({ error: 'Please provide a valid Google Forms registration link before enabling registration.' })
      return
    }

    if (data.googleFormUrl !== undefined) event.googleFormUrl = data.googleFormUrl
    if (data.registrationOpen !== undefined) event.registrationOpen = data.registrationOpen
    if (data.closingDate !== undefined) event.closingDate = data.closingDate
    if (data.paymentInstructions !== undefined) event.paymentInstructions = data.paymentInstructions

    event.updatedBy = new Types.ObjectId(req.user!.id)
    await event.save()

    res.json({ event: serializeAdminEvent(event) })
  } catch (err) {
    next(err)
  }
})

router.delete('/:slug', requireSuperAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const slug = String(req.params.slug || '').toLowerCase().trim()
    const deleted = await Event.findOneAndDelete({ slug })
    if (!deleted) {
      res.status(404).json({ error: 'Event not found.' })
      return
    }

    await User.updateMany(
      { assignedEventSlug: slug },
      { $set: { assignedEventSlug: null } }
    )

    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

export default router
