import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Ban, BookOpen, BrainCircuit,
  CheckCircle2, Compass, FileText, Lightbulb, Music2, PanelsTopLeft,
  Presentation, ShieldCheck, UsersRound
} from 'lucide-react'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { api } from '../api/client'
import { useSiteData } from '../context/SiteDataContext'
import { EVENT_PLACEHOLDERS, type PublicEvent } from '../types/site'
import { formatSymposiumSchedule } from '../utils/schedule'

const eventVisuals: Record<string, { Icon: typeof FileText; descriptor: string }> = {
  'paper-presentation': { Icon: FileText, descriptor: 'RESEARCH / IDEAS' },
  'project-presentation': { Icon: Presentation, descriptor: 'BUILD / PRESENT' },
  'ui-ux': { Icon: PanelsTopLeft, descriptor: 'DESIGN / EXPERIENCE' },
  'tech-riddle': { Icon: BrainCircuit, descriptor: 'LOGIC / THINKING' },
  'treasure-hunt': { Icon: Compass, descriptor: 'DISCOVER / EXPLORE' },
  'bgm-puzzle': { Icon: Music2, descriptor: 'SOUND / LISTEN' },
  'fables-to-facts': { Icon: BookOpen, descriptor: 'STORIES / KNOWLEDGE' }
}

export default function EventDetail() {
  const { slug } = useParams()
  const { events, settings } = useSiteData()
  const schedule = formatSymposiumSchedule(settings.symposiumSchedule)
  const contextEvent = events.find((item) => item.slug === slug)
  const [liveEvent, setLiveEvent] = useState<PublicEvent | null>(null)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    if (!slug) return
    let active = true
    setNotFound(false)
    api
      .fetchPublicEvent(slug)
      .then((res) => {
        if (active) setLiveEvent(res.event)
      })
      .catch(() => {
        if (active && !contextEvent) setNotFound(true)
      })
    return () => {
      active = false
    }
  }, [slug, contextEvent])

  const event = liveEvent?.slug === slug ? liveEvent : contextEvent
  if (notFound || (!event && events.length > 0 && slug && !events.some((e) => e.slug === slug))) {
    return <Navigate to="/events" replace />
  }
  if (!event) return null

  const visual = eventVisuals[event.slug] || { Icon: FileText, descriptor: event.visualLabel || 'MARKUS / EVENT' }
  const EventIcon = visual.Icon
  const registrationAvailable = Boolean(event.registrationOpen && event.googleFormUrl?.trim())

  const { about, rules, eligibility, rounds } = event.content

  const hasAbout = Boolean(about?.overview?.trim() || about?.description?.trim() || about?.importantInfo?.trim())
  const hasRules = Boolean(
    rules?.guidelines?.trim() ||
      (rules?.rulesList && rules.rulesList.some((r) => r.trim())) ||
      rules?.participationInstructions?.trim()
  )
  const hasEligibility = Boolean(
    eligibility?.criteria?.trim() ||
      eligibility?.participationType ||
      eligibility?.maxTeamSize ||
      eligibility?.otherRequirements?.trim()
  )
  const hasRounds = Boolean(
    rounds?.numberOfRounds ||
      rounds?.roundDescriptions?.trim() ||
      rounds?.judgingCriteria?.trim() ||
      rounds?.evaluationProcedures?.trim() ||
      rounds?.scoringDetails?.trim()
  )

  const currentIdx = events.findIndex((item) => item.slug === event.slug)
  const nextEvent = events.length > 0 ? events[(currentIdx + 1) % events.length] : null

  return (
    <>
      <Header />
      <main className={`event-detail-page accent-${event.accent}`}>
        <section className="detail-hero section-white">
          <div className="container detail-container">
            <nav className="detail-breadcrumbs" aria-label="Breadcrumb">
              <Link to="/">Home</Link><span>/</span><Link to="/events">Events</Link><span>/</span><span aria-current="page">{event.title}</span>
            </nav>
            <Link to="/events" className="detail-back-link"><ArrowLeft size={15} /> Back to Events</Link>
            <div className="detail-hero-grid">
              <div className="detail-title-block">
                <span className="eyebrow">MARKUS 2K27 <i /> PARTICIPANT EVENT {event.icon}</span>
                <h1>{event.title}</h1>
                <div className="detail-status-banner">
                  {registrationAvailable ? (
                    <span className="reg-status-badge reg-status-open">
                      <CheckCircle2 size={14} /> REGISTRATION OPEN
                    </span>
                  ) : (
                    <span className="reg-status-badge reg-status-closed">
                      <Ban size={14} /> REGISTRATION CLOSED
                    </span>
                  )}
                </div>
                <p className="detail-intro">{about?.overview?.trim() || event.intro}</p>
                <div className="detail-meta-row">
                  <span><b>{schedule.dateUpper}</b><small>{schedule.hasExplicitTime ? `${schedule.weekdayUpper} · ${schedule.timeFormatted}` : schedule.weekdayUpper}</small></span>
                  <span><b>COMPUTER TECHNOLOGY – PG</b><small>KONGU ENGINEERING COLLEGE</small></span>
                </div>
              </div>
              <div className="detail-art" aria-hidden="true">
                <div className="detail-art-orbit detail-orbit-primary" />
                <div className="detail-art-orbit detail-orbit-secondary" />
                <span className="detail-art-index">{event.icon}</span>
                <div className="detail-art-icon"><EventIcon size={72} strokeWidth={1.15} /></div>
                <span className="detail-art-caption">{visual.descriptor}</span>
                <span className="detail-art-mark">M / 27</span>
              </div>
            </div>
          </div>
        </section>

        <section className="detail-content-section section-white">
          <div className="container detail-container">
            <div className="detail-section-heading">
              <span className="eyebrow">EVENT INFORMATION</span>
              <h2>Everything you need<br /><span>to know.</span></h2>
              <p>Official guidelines, eligibility criteria, and round formats managed by the event coordinators.</p>
            </div>

            <div className="detail-info-grid detail-info-grid-2col">
              <article className="detail-info-card">
                <span className="detail-info-icon"><Lightbulb size={20} /></span>
                <span className="eyebrow">ABOUT THE EVENT</span>
                <h3>Event overview &amp; details</h3>
                {hasAbout ? (
                  <div className="detail-rich-fields">
                    {about.overview && (
                      <div className="detail-field-block">
                        <strong>Event Overview</strong>
                        <p>{about.overview}</p>
                      </div>
                    )}
                    {about.description && (
                      <div className="detail-field-block">
                        <strong>Description</strong>
                        <p>{about.description}</p>
                      </div>
                    )}
                    {about.importantInfo && (
                      <div className="detail-field-block">
                        <strong>Important Information</strong>
                        <p>{about.importantInfo}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <p>{EVENT_PLACEHOLDERS.about}</p>
                    <span className="detail-confirmation">Information to be confirmed</span>
                  </>
                )}
              </article>

              <article className="detail-info-card">
                <span className="detail-info-icon"><ShieldCheck size={20} /></span>
                <span className="eyebrow">RULES &amp; REGULATIONS</span>
                <h3>Official guidelines</h3>
                {hasRules ? (
                  <div className="detail-rich-fields">
                    {rules.guidelines && (
                      <div className="detail-field-block">
                        <strong>Official Guidelines</strong>
                        <p>{rules.guidelines}</p>
                      </div>
                    )}
                    {rules.rulesList && rules.rulesList.filter((r) => r.trim()).length > 0 && (
                      <div className="detail-field-block">
                        <strong>Rules &amp; Regulations</strong>
                        <ul className="detail-rules-list">
                          {rules.rulesList
                            .filter((r) => r.trim())
                            .map((rule, idx) => (
                              <li key={idx}>{rule}</li>
                            ))}
                        </ul>
                      </div>
                    )}
                    {rules.participationInstructions && (
                      <div className="detail-field-block">
                        <strong>Participation Instructions</strong>
                        <p>{rules.participationInstructions}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <p>{EVENT_PLACEHOLDERS.rules}</p>
                    <span className="detail-confirmation">Information to be confirmed</span>
                  </>
                )}
              </article>

              <article className="detail-info-card">
                <span className="detail-info-icon"><UsersRound size={20} /></span>
                <span className="eyebrow">WHO CAN PARTICIPATE?</span>
                <h3>Eligibility &amp; team size</h3>
                {hasEligibility ? (
                  <div className="detail-rich-fields">
                    {(eligibility.participationType || eligibility.maxTeamSize) && (
                      <div className="detail-badges-row">
                        {eligibility.participationType && (
                          <span className="detail-pill-tag">{eligibility.participationType}</span>
                        )}
                        {eligibility.maxTeamSize && (
                          <span className="detail-pill-tag">Max Team Size: {eligibility.maxTeamSize}</span>
                        )}
                      </div>
                    )}
                    {eligibility.criteria && (
                      <div className="detail-field-block">
                        <strong>Eligibility Criteria</strong>
                        <p>{eligibility.criteria}</p>
                      </div>
                    )}
                    {eligibility.otherRequirements && (
                      <div className="detail-field-block">
                        <strong>Other Requirements</strong>
                        <p>{eligibility.otherRequirements}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <p>{EVENT_PLACEHOLDERS.eligibility}</p>
                    <span className="detail-confirmation">Information to be confirmed</span>
                  </>
                )}
              </article>

              <article className="detail-info-card">
                <span className="detail-info-icon"><BrainCircuit size={20} /></span>
                <span className="eyebrow">ROUNDS &amp; EVALUATION</span>
                <h3>Format &amp; judging criteria</h3>
                {hasRounds ? (
                  <div className="detail-rich-fields">
                    {rounds.numberOfRounds && (
                      <div className="detail-badges-row">
                        <span className="detail-pill-tag">
                          {rounds.numberOfRounds} {rounds.numberOfRounds === 1 ? 'Round' : 'Rounds'}
                        </span>
                      </div>
                    )}
                    {rounds.roundDescriptions && (
                      <div className="detail-field-block">
                        <strong>Round Descriptions</strong>
                        <p>{rounds.roundDescriptions}</p>
                      </div>
                    )}
                    {rounds.judgingCriteria && (
                      <div className="detail-field-block">
                        <strong>Judging Criteria</strong>
                        <p>{rounds.judgingCriteria}</p>
                      </div>
                    )}
                    {rounds.evaluationProcedures && (
                      <div className="detail-field-block">
                        <strong>Evaluation Procedures</strong>
                        <p>{rounds.evaluationProcedures}</p>
                      </div>
                    )}
                    {rounds.scoringDetails && (
                      <div className="detail-field-block">
                        <strong>Scoring Details</strong>
                        <p>{rounds.scoringDetails}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <p>{EVENT_PLACEHOLDERS.rounds}</p>
                    <span className="detail-confirmation">Information to be confirmed</span>
                  </>
                )}
              </article>
            </div>

            <section className="detail-coordinator-section" aria-labelledby="detail-coordinators-title">
              <div className="detail-coordinator-heading">
                <div><span className="eyebrow">GET IN TOUCH</span><h2 id="detail-coordinators-title">Event coordinators</h2></div>
                <p>Assignments for {event.title} at MARKUS 2K27.</p>
              </div>
              <div className="detail-coordinator-grid">
                <article className="detail-coordinator-card">
                  <span className="eyebrow">STAFF COORDINATORS</span>
                  {event.coordinators.staff.length > 0
                    ? event.coordinators.staff.map((name) => <p key={name}>{name}</p>)
                    : <p>To be announced</p>}
                </article>
                <article className="detail-coordinator-card">
                  <span className="eyebrow">STUDENT COORDINATORS</span>
                  {event.coordinators.students.length > 0
                    ? event.coordinators.students.map((name) => <p key={name}>{name}</p>)
                    : <p>To be announced</p>}
                </article>
              </div>
            </section>

            <section className="detail-register-panel" aria-label="Event registration">
              <div>
                <span className="eyebrow">MARKUS 2K27 / {event.icon}</span>
                <h2>{registrationAvailable ? 'Ready to take part?' : 'REGISTRATION CLOSED'}</h2>
                <p>
                  {registrationAvailable
                    ? event.closingDate
                      ? `Registration is open. Closes on ${event.closingDate}.`
                      : 'Registration is open. Click Register Now to open the official Google Form.'
                    : 'Registration for this event is currently closed. Please check back later or contact the event coordinators.'}
                </p>
                {event.paymentInstructions && (
                  <p className="detail-payment-note">Note: {event.paymentInstructions}</p>
                )}
              </div>
              {registrationAvailable ? (
                <a className="button button-primary" href={event.googleFormUrl} target="_blank" rel="noopener noreferrer">
                  Register Now <ArrowUpRight size={17} />
                </a>
              ) : (
                <div className="detail-register-action">
                  <button
                    className="button button-primary registration-disabled"
                    type="button"
                    disabled
                    aria-disabled="true"
                    title="Registration is closed for this event"
                  >
                    REGISTRATION CLOSED
                  </button>
                  <small>Registration is currently disabled for {event.title}.</small>
                </div>
              )}
            </section>

            <div className="detail-bottom-nav">
              <Link to="/events"><ArrowLeft size={16} /> All Events</Link>
              {nextEvent && nextEvent.slug !== event.slug && (
                <Link to={`/events/${nextEvent.slug}`}>Next Event <ArrowRight size={16} /></Link>
              )}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}
