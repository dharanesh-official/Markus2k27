import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../server/app.js'
import { ensureSeedData } from '../server/seed/seedData.js'
import { User } from '../server/models/User.js'

let mongod: MongoMemoryServer
const app = createApp()

// Minimal valid 1x1 PNG buffer
const VALID_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
)

async function getCsrfAndCookie(agent: ReturnType<typeof request.agent>) {
  const res = await agent.get('/api/auth/csrf-token').expect(200)
  return res.body.csrfToken as string
}

describe('MARKUS 2K27 Backend API, MongoDB & RBAC Security', () => {
  beforeAll(async () => {
    mongod = await MongoMemoryServer.create()
    const uri = mongod.getUri()
    await mongoose.connect(uri)
    await ensureSeedData()
  })

  afterAll(async () => {
    await mongoose.disconnect()
    if (mongod) await mongod.stop()
  })

  it('seeds initial Super Admin with hashed password and 7 closed events', async () => {
    const admin = await User.findOne({ email: 'dharanesh@admin.com' }).select('+passwordHash')
    expect(admin).toBeTruthy()
    expect(admin?.role).toBe('super_admin')
    expect(admin?.mustChangePassword).toBe(true)
    expect(admin?.passwordHash).not.toBe('dharanesh@9090')
    expect(admin?.passwordHash.startsWith('$2')).toBe(true)

    const pub = await request(app).get('/api/public/bootstrap').expect(200)
    expect(pub.body.events).toHaveLength(7)
    for (const ev of pub.body.events) {
      expect(ev.registrationOpen).toBe(false)
      expect(ev.googleFormUrl).toBe('')
    }
    expect(pub.body.settings.contacts).toHaveLength(3)
    expect(pub.body.settings.mascotUrl).toBeNull()
    expect(pub.body.settings.hasCustomMascot).toBe(false)
    await request(app).get('/api/public/mascot-image').expect(404)
  })

  it('rejects unauthenticated admin requests and missing CSRF tokens', async () => {
    await request(app).get('/api/admin/events').expect(401)
    await request(app).get('/api/admin/users').expect(401)
    await request(app).get('/api/admin/settings').expect(401)

    await request(app)
      .post('/api/auth/login')
      .send({ email: 'dharanesh@admin.com', password: 'dharanesh@9090' })
      .expect(403)
  })

  it('authenticates Super Admin, enforces default password change, and rotates session', async () => {
    const superAgent = request.agent(app)
    const csrf = await getCsrfAndCookie(superAgent)

    // Wrong password
    await superAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', csrf)
      .send({ email: 'dharanesh@admin.com', password: 'wrong-password' })
      .expect(401)

    // Valid initial login
    const loginRes = await superAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', csrf)
      .send({ email: 'dharanesh@admin.com', password: 'dharanesh@9090' })
      .expect(200)

    expect(loginRes.body.user.role).toBe('super_admin')
    expect(loginRes.body.user.mustChangePassword).toBe(true)
    expect(loginRes.body.user.passwordHash).toBeUndefined()

    // Change default password
    const changeRes = await superAgent
      .post('/api/auth/change-password')
      .set('X-CSRF-Token', csrf)
      .send({ currentPassword: 'dharanesh@9090', newPassword: 'NewStrongPassword#2027' })
      .expect(200)

    expect(changeRes.body.user.mustChangePassword).toBe(false)

    // Old password no longer works
    const anotherAgent = request.agent(app)
    const csrf2 = await getCsrfAndCookie(anotherAgent)
    await anotherAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', csrf2)
      .send({ email: 'dharanesh@admin.com', password: 'dharanesh@9090' })
      .expect(401)
  })

  it('enforces strict Super Admin vs Event Coordinator RBAC and registration reopen restrictions', async () => {
    const superAgent = request.agent(app)
    const superCsrf = await getCsrfAndCookie(superAgent)

    await superAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', superCsrf)
      .send({ email: 'dharanesh@admin.com', password: 'NewStrongPassword#2027' })
      .expect(200)

    // Super Admin creates Coordinator A for paper-presentation
    const createCoordRes = await superAgent
      .post('/api/admin/users')
      .set('X-CSRF-Token', superCsrf)
      .send({
        name: 'Coordinator A',
        email: 'coord.a@markus.edu',
        password: 'CoordPassword123!',
        role: 'coordinator',
        assignedEventSlug: 'paper-presentation'
      })
      .expect(201)

    const coordAId = createCoordRes.body.user.id

    // Super Admin opens registration for paper-presentation with Google Form URL
    await superAgent
      .patch('/api/admin/events/paper-presentation/registration')
      .set('X-CSRF-Token', superCsrf)
      .send({
        registrationOpen: true,
        googleFormUrl: 'https://docs.google.com/forms/d/e/test-paper/viewform'
      })
      .expect(200)

    // Verify independent event state on public endpoint
    const paperPub = await request(app).get('/api/public/events/paper-presentation').expect(200)
    const projectPub = await request(app).get('/api/public/events/project-presentation').expect(200)
    expect(paperPub.body.event.registrationOpen).toBe(true)
    expect(paperPub.body.event.googleFormUrl).toBe('https://docs.google.com/forms/d/e/test-paper/viewform')
    expect(projectPub.body.event.registrationOpen).toBe(false)

    // Coordinator A attempting to log in via Super Admin URL (/se/log/admin) is denied
    const coordAgent = request.agent(app)
    const coordCsrf = await getCsrfAndCookie(coordAgent)
    await coordAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', coordCsrf)
      .send({ email: 'coord.a@markus.edu', password: 'CoordPassword123!', portal: 'admin' })
      .expect(403)
    await coordAgent.get('/api/auth/me').expect(401)

    // Super Admin attempting to log in via Coordinator URL (/eve/login) is denied
    const wrongPortalAgent = request.agent(app)
    const wrongPortalCsrf = await getCsrfAndCookie(wrongPortalAgent)
    await wrongPortalAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', wrongPortalCsrf)
      .send({ email: 'dharanesh@admin.com', password: 'NewStrongPassword#2027', portal: 'coordinator' })
      .expect(403)

    // Coordinator A logs in via Coordinator URL (/eve/login) with default password -> mustChangePassword is true
    const coordLoginRes = await coordAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', coordCsrf)
      .send({ email: 'coord.a@markus.edu', password: 'CoordPassword123!', portal: 'coordinator' })
      .expect(200)
    expect(coordLoginRes.body.user.mustChangePassword).toBe(true)

    // Coordinator A is strictly blocked from accessing event panel until changing default password
    await coordAgent.get('/api/admin/events').expect(403)
    await coordAgent
      .patch('/api/admin/events/paper-presentation')
      .set('X-CSRF-Token', coordCsrf)
      .send({ intro: 'Blocked before password change' })
      .expect(403)

    // Coordinator A changes default password -> mustChangePassword becomes false
    const coordChangeRes = await coordAgent
      .post('/api/auth/change-password')
      .set('X-CSRF-Token', coordCsrf)
      .send({ currentPassword: 'CoordPassword123!', newPassword: 'CoordPersonalPass#99' })
      .expect(200)
    expect(coordChangeRes.body.user.mustChangePassword).toBe(false)

    // Coordinator A sees ONLY their assigned event
    const coordEvents = await coordAgent.get('/api/admin/events').expect(200)
    expect(coordEvents.body.events).toHaveLength(1)
    expect(coordEvents.body.events[0].slug).toBe('paper-presentation')

    // Coordinator A cannot access or edit project-presentation, users, or settings
    await coordAgent.get('/api/admin/events/project-presentation').expect(403)
    await coordAgent
      .patch('/api/admin/events/project-presentation')
      .set('X-CSRF-Token', coordCsrf)
      .send({ intro: 'Unauthorized edit' })
      .expect(403)
    await coordAgent.get('/api/admin/users').expect(403)
    await coordAgent.get('/api/admin/settings').expect(403)

    // Coordinator A CAN edit their event's 4 content sections
    await coordAgent
      .patch('/api/admin/events/paper-presentation')
      .set('X-CSRF-Token', coordCsrf)
      .send({
        content: {
          about: { overview: 'Present innovative research papers.', description: 'Two-track paper symposium.' },
          rules: { rulesList: ['Max 2 authors per paper', 'IEEE format required'] },
          eligibility: { participationType: 'Team', maxTeamSize: 2, criteria: 'All UG & PG students' },
          rounds: { numberOfRounds: 2, roundDescriptions: 'Round 1: Abstract screening. Round 2: Final presentation.' }
        }
      })
      .expect(200)

    const updatedPaper = await request(app).get('/api/public/events/paper-presentation').expect(200)
    expect(updatedPaper.body.event.content.about.overview).toBe('Present innovative research papers.')
    expect(updatedPaper.body.event.content.eligibility.maxTeamSize).toBe(2)

    // Coordinator A CAN close registration
    await coordAgent
      .patch('/api/admin/events/paper-presentation/registration')
      .set('X-CSRF-Token', coordCsrf)
      .send({ registrationOpen: false })
      .expect(200)

    const closedPaper = await request(app).get('/api/public/events/paper-presentation').expect(200)
    expect(closedPaper.body.event.registrationOpen).toBe(false)
    expect(closedPaper.body.event.googleFormUrl).toBe('')

    // Coordinator A CANNOT reopen registration -> must return exact forbidden message
    const reopenAttempt = await coordAgent
      .patch('/api/admin/events/paper-presentation/registration')
      .set('X-CSRF-Token', coordCsrf)
      .send({ registrationOpen: true })
      .expect(403)

    expect(reopenAttempt.body.error).toBe(
      'You do not have permission to reopen event registration. Please contact the Super Admin.'
    )

    // Also blocked via main PATCH endpoint
    const reopenViaPatch = await coordAgent
      .patch('/api/admin/events/paper-presentation')
      .set('X-CSRF-Token', coordCsrf)
      .send({ registrationOpen: true })
      .expect(403)
    expect(reopenViaPatch.body.error).toBe(
      'You do not have permission to reopen event registration. Please contact the Super Admin.'
    )

    // Coordinator A cannot access bulk registration toggle
    await coordAgent
      .patch('/api/admin/events/bulk-registration')
      .set('X-CSRF-Token', coordCsrf)
      .send({ registrationOpen: false })
      .expect(403)

    // Super Admin can turn registration ON & OFF for all events at once
    const bulkOnRes = await superAgent
      .patch('/api/admin/events/bulk-registration')
      .set('X-CSRF-Token', superCsrf)
      .send({ registrationOpen: true })
      .expect(200)
    expect(bulkOnRes.body.updatedCount).toBeGreaterThanOrEqual(1)

    const bulkOffRes = await superAgent
      .patch('/api/admin/events/bulk-registration')
      .set('X-CSRF-Token', superCsrf)
      .send({ registrationOpen: false })
      .expect(200)
    expect(bulkOffRes.body.events.every((ev: { registrationOpen: boolean }) => !ev.registrationOpen)).toBe(true)

    // Dual-portal cookie isolation: logging out coordinator does not clear Super Admin session
    const sharedBrowserAgent = request.agent(app)
    const sharedCsrf = await getCsrfAndCookie(sharedBrowserAgent)
    await sharedBrowserAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', sharedCsrf)
      .set('X-Portal-Mode', 'admin')
      .send({ email: 'dharanesh@admin.com', password: 'NewStrongPassword#2027', portal: 'admin' })
      .expect(200)
    await sharedBrowserAgent
      .post('/api/auth/logout')
      .set('X-CSRF-Token', sharedCsrf)
      .set('X-Portal-Mode', 'coordinator')
      .expect(200)
    await sharedBrowserAgent
      .get('/api/auth/me')
      .set('X-Portal-Mode', 'admin')
      .expect(200)

    // Super Admin deactivates Coordinator A -> immediately blocks their session
    await superAgent
      .patch(`/api/admin/users/${coordAId}`)
      .set('X-CSRF-Token', superCsrf)
      .send({ isActive: false })
      .expect(200)

    await coordAgent.get('/api/admin/events').expect(401)
  })

  it('allows Super Admin to update mascot image (with magic-byte validation), contacts, and social links', async () => {
    const superAgent = request.agent(app)
    const superCsrf = await getCsrfAndCookie(superAgent)

    await superAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', superCsrf)
      .send({ email: 'dharanesh@admin.com', password: 'NewStrongPassword#2027' })
      .expect(200)

    // Rejects XSS URLs
    await superAgent
      .patch('/api/admin/settings')
      .set('X-CSRF-Token', superCsrf)
      .send({
        socialLinks: {
          instagram: 'javascript:alert(1)',
          linkedin: 'https://www.linkedin.com/in/ctpg-kec'
        }
      })
      .expect(400)

    // Valid schedule, contacts & social links update
    await superAgent
      .patch('/api/admin/settings')
      .set('X-CSRF-Token', superCsrf)
      .send({
        symposiumSchedule: {
          date: '2027-02-14',
          time: '09:30'
        },
        departmentContact: {
          email: 'ctpg@kongu.ac.in',
          phone: '+91 98427 78152',
          address: 'CT-PG Block, Kongu Engineering College',
          note: 'Official contact desk'
        },
        socialLinks: {
          instagram: 'https://www.instagram.com/markus_v27',
          linkedin: 'https://www.linkedin.com/company/ctpg-kec'
        }
      })
      .expect(200)

    // Rejects spoofed/non-image upload (e.g. SVG payload named .png)
    await superAgent
      .post('/api/admin/settings/mascot')
      .set('X-CSRF-Token', superCsrf)
      .attach('mascot', Buffer.from('<svg onload=alert(1)></svg>'), 'evil.png')
      .expect(400)

    // Accepts valid PNG mascot upload
    const uploadRes = await superAgent
      .post('/api/admin/settings/mascot')
      .set('X-CSRF-Token', superCsrf)
      .attach('mascot', VALID_PNG_BUFFER, 'mascot.png')
      .expect(200)

    expect(uploadRes.body.settings.hasCustomMascot).toBe(true)
    expect(uploadRes.body.settings.mascotUrl).toMatch(/^\/api\/public\/mascot-image\?v=\d+$/)

    const imgRes = await request(app).get('/api/public/mascot-image').expect(200)
    expect(imgRes.headers['content-type']).toContain('image/png')

    const pub = await request(app).get('/api/public/bootstrap').expect(200)
    expect(pub.body.settings.symposiumSchedule.date).toBe('2027-02-14')
    expect(pub.body.settings.symposiumSchedule.time).toBe('09:30')
    expect(pub.body.settings.symposiumSchedule.targetIso).toBe('2027-02-14T09:30:00+05:30')
    expect(pub.body.settings.socialLinks.instagram).toBe('https://www.instagram.com/markus_v27')
    expect(pub.body.settings.socialLinks.linkedin).toBe('https://www.linkedin.com/company/ctpg-kec')
    expect(pub.body.settings.departmentContact.email).toBe('ctpg@kongu.ac.in')
  })
})
