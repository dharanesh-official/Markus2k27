import { useEffect, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  CalendarDays,
  ChevronRight,
  Clock,
  Layers3,
  Mail,
  MapPin,
  Phone,
  User
} from 'lucide-react'
import { Link } from 'react-router-dom'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { InstagramIcon, LinkedInIcon } from '../components/SocialIcons'
import { useSiteData } from '../context/SiteDataContext'
import { formatSymposiumSchedule } from '../utils/schedule'

type CountdownState = {
  days: number
  hours: number
  minutes: number
  seconds: number
  isPast: boolean
}

function getCountdown(targetTimestamp: number): CountdownState {
  const diff = targetTimestamp - Date.now()
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true }
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24)
  const minutes = Math.floor((diff / (1000 * 60)) % 60)
  const seconds = Math.floor((diff / 1000) % 60)
  return { days, hours, minutes, seconds, isPast: false }
}

function SectionHeading({
  eyebrow,
  title,
  note,
  eyebrowLarge = false
}: {
  eyebrow: string
  title: string
  note?: string
  eyebrowLarge?: boolean
}) {
  return (
    <div className="section-heading">
      <span className={eyebrowLarge ? 'eyebrow eyebrow-strong' : 'eyebrow'}>{eyebrow}</span>
      <h2>{title}</h2>
      {note && <p>{note}</p>}
    </div>
  )
}

export default function Home() {
  const { events, settings } = useSiteData()
  const schedule = formatSymposiumSchedule(settings.symposiumSchedule)
  const [countdown, setCountdown] = useState<CountdownState>(() => getCountdown(schedule.targetTimestamp))

  useEffect(() => {
    setCountdown(getCountdown(schedule.targetTimestamp))
    const timer = window.setInterval(() => {
      setCountdown(getCountdown(schedule.targetTimestamp))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [schedule.targetTimestamp])

  const countdownUnits = [
    { label: 'DAYS', value: String(countdown.days).padStart(2, '0'), accent: 'navy' },
    { label: 'HOURS', value: String(countdown.hours).padStart(2, '0'), accent: 'teal' },
    { label: 'MINUTES', value: String(countdown.minutes).padStart(2, '0'), accent: 'terracotta' },
    { label: 'SECONDS', value: String(countdown.seconds).padStart(2, '0'), accent: 'purple' }
  ]

  const { instagram, linkedin } = settings.socialLinks
  const hasSocialLinks = Boolean(instagram || linkedin)

  return (
    <>
      <Header />
      <main>
        <section className="hero section-white" id="home">
          <div className="hero-grid container">
            <div className="hero-copy">
              <h1>Make your<br /><span>next move</span><br />count.</h1>
              <p className="hero-description">A space for ideas, creativity and technical curiosity. Join us at MARKUS 2K27.</p>
              <div className="hero-actions">
                <a href="#events" className="button button-primary">Explore Events <ArrowRight size={17} /></a>
              </div>
              <div className="hero-meta">
                <div>
                  <CalendarDays size={18} />
                  <span>
                    <b>{schedule.dateTitle}</b>
                    <small>{schedule.hasExplicitTime ? `${schedule.weekday} · ${schedule.timeFormatted}` : schedule.weekday}</small>
                  </span>
                </div>
                <div><Layers3 size={18} /><span><b>Computer Technology – PG</b><small>Kongu Engineering College</small></span></div>
              </div>
            </div>
            <div className="hero-art">
              <div className="hero-art-ring ring-a" aria-hidden="true" />
              <div className="hero-art-ring ring-b" aria-hidden="true" />
              <div className="hero-logo-panel">
                <div className="hero-panel-top">
                  <span className="hero-kicker-label">THINK · BUILD · DISCOVER</span>
                </div>
                <div className="hero-logo-frame">
                  {settings.mascotUrl ? (
                    <img src={settings.mascotUrl} alt="MARKUS 2K27 official event mascot" />
                  ) : (
                    <div className="mascot-empty-state" aria-label="MARKUS 2K27 mascot placeholder">
                      <span className="mascot-empty-wordmark">
                        MARKUS <b>2K27</b>
                      </span>
                      <small>Official mascot will appear once uploaded by the admin</small>
                    </div>
                  )}
                </div>
                <div className="hero-panel-bottom">
                  <span className="art-index">M / 27</span>
                </div>
              </div>
            </div>
          </div>
          <div className="hero-bottom container"><span>SCROLL TO EXPLORE</span><span>01 — 04</span></div>
        </section>

        <section className="countdown-section section-white" aria-label="Event countdown">
          <div className="container countdown-panel">
            <div className="countdown-header">
              <div className="countdown-title-wrap">
                <span className="eyebrow eyebrow-strong"><Clock size={14} aria-hidden="true" /> COUNTDOWN TO SYMPOSIUM</span>
                <h2>{schedule.dateTitle}</h2>
              </div>
              <p className="countdown-status">
                {countdown.isPast
                  ? 'MARKUS 2K27 has arrived!'
                  : schedule.hasExplicitTime
                    ? `${schedule.weekday} · ${schedule.timeFormatted} · Kongu Engineering College`
                    : `${schedule.weekday} · Kongu Engineering College`}
              </p>
            </div>
            <div className="countdown-grid" role="timer" aria-live="polite">
              {countdownUnits.map((unit) => (
                <div className={`countdown-card countdown-${unit.accent}`} key={unit.label}>
                  <span className="countdown-value">{unit.value}</span>
                  <span className="countdown-label">{unit.label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="about-section section-white" id="about">
          <div className="container about-layout">
            <div className="about-mark">
              <div className="about-mark-pair" aria-hidden="true">
                <span className="about-mark-small">M</span>
                <span className="about-mark-large">27</span>
              </div>
              <span className="about-mark-caption">MARKUS / 2027</span>
            </div>
            <div className="about-content">
              <span className="eyebrow eyebrow-strong">01 / ABOUT THE SYMPOSIUM</span>
              <h2>One day.<br /><span>Many possibilities.</span></h2>
              <p>MARKUS 2K27 is a one-day inter-department technical symposium organised by the Department of Computer Technology – PG at Kongu Engineering College.</p>
              <p>Bringing together a range of participant events, the symposium creates a space to explore ideas, take on challenges and share creativity.</p>
              <a href="#events" className="text-link">Discover the events <ArrowUpRight size={17} /></a>
            </div>
          </div>
        </section>

        <section className="events-section section-white" id="events">
          <div className="container">
            <div className="events-heading-row">
              <SectionHeading
                eyebrow="02 / EVENTS"
                title="Find your arena."
                note={`Explore the ${events.length} participant events at MARKUS 2K27. Click any event card to view details and register.`}
                eyebrowLarge
              />
              <span className="event-count"><b>{String(events.length).padStart(2, '0')}</b> EVENTS</span>
            </div>
            <div className="event-grid">
              {events.map((event) => (
                <Link
                  to={`/events/${event.slug}`}
                  className={`event-card event-card-link accent-${event.accent}`}
                  key={event.slug}
                  aria-label={`${event.title} — ${event.registrationOpen ? 'Registration Open' : 'Registration Closed'}. View event details`}
                >
                  <div className="event-card-top">
                    <span className="event-number">{event.icon} / EVENT</span>
                    <span className="event-arrow"><ArrowUpRight size={19} /></span>
                  </div>
                  <div className="event-card-symbol">{event.icon}</div>
                  <h3>{event.title}</h3>
                  <div className="card-reg-badge-row">
                    {event.registrationOpen ? (
                      <span className="reg-status-badge reg-status-open">REGISTRATION OPEN</span>
                    ) : (
                      <span className="reg-status-badge reg-status-closed">REGISTRATION CLOSED</span>
                    )}
                  </div>
                  <div className="event-card-bottom">
                    <span>MARKUS 2K27</span>
                    <span className="event-card-link-cta">View details <ChevronRight size={15} /></span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="coordinators-section section-white" id="coordinators">
          <div className="container">
            <SectionHeading
              eyebrow="03 / THE PEOPLE BEHIND IT"
              title="Meet the coordinators."
              note="Official staff and student coordinator assignments."
              eyebrowLarge
            />
            <div className="coordinator-list">
              {events.map((event) => (
                <details className="coordinator-row" key={event.slug}>
                  <summary>
                    <span className="coordinator-index">{event.icon}</span>
                    <strong>{event.title}</strong>
                    <span className="coordinator-staff-preview">{event.coordinators.staff.join(' · ')}</span>
                    <ChevronRight className="coordinator-chevron" size={18} />
                  </summary>
                  <div className="coordinator-details">
                    <div>
                      <span className="eyebrow">STAFF COORDINATORS</span>
                      {event.coordinators.staff.map((name) => <p key={name}>{name}</p>)}
                    </div>
                    <div>
                      <span className="eyebrow">STUDENT COORDINATORS</span>
                      {event.coordinators.students.map((name) => <p key={name}>{name}</p>)}
                    </div>
                  </div>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="register-section section-white" id="register">
          <div className="container register-panel">
            <div className="register-deco">2K27</div>
            <div className="register-copy">
              <span className="eyebrow eyebrow-strong">BE PART OF IT</span>
              <h2>Your next idea<br />starts here.</h2>
              <p>Join us for MARKUS 2K27 at Kongu Engineering College.</p>
            </div>
            <div className="register-action">
              <span>{schedule.dateUpper}</span>
              <Link className="button button-primary" to="/register">Explore registration <ArrowUpRight size={17} /></Link>
              <small>Choose from the {events.length} participant events.</small>
            </div>
          </div>
        </section>

        <section className="contact-section section-white" id="contact" aria-labelledby="contact-section-title">
          <div className="container">
            <div className="contact-heading">
              <span className="eyebrow eyebrow-strong">04 / OFFICIAL CONTACTS</span>
              <h2 id="contact-section-title">CONTACT THE ORGANIZING TEAM</h2>
              <p>{settings.departmentContact?.note || 'Reach out to the symposium organizers for official queries and coordination.'}</p>
            </div>

            <div className="contact-grid">
              {settings.contacts.map((person, idx) => (
                <article className={`contact-card contact-${person.accent}`} key={`${person.name}-${idx}`}>
                  <div className="contact-card-header">
                    <span className="contact-icon" aria-hidden="true">
                      <User size={20} />
                    </span>
                    <span className="contact-role-badge">
                      <Award size={13} aria-hidden="true" />
                      {person.role}
                    </span>
                  </div>
                  <h3>{person.name}</h3>
                  <a className="contact-phone-link" href={person.phoneHref}>
                    <Phone size={16} aria-hidden="true" />
                    <span>{person.phoneDisplay}</span>
                  </a>
                  {person.email && (
                    <a className="contact-email-link" href={`mailto:${person.email}`}>
                      <Mail size={15} aria-hidden="true" />
                      <span>{person.email}</span>
                    </a>
                  )}
                </article>
              ))}
            </div>

            {(settings.departmentContact?.email || settings.departmentContact?.phone || settings.departmentContact?.address || hasSocialLinks) && (
              <div className="department-contact-bar">
                <div className="department-contact-info">
                  {settings.departmentContact?.address && (
                    <span className="dept-meta-item">
                      <MapPin size={16} aria-hidden="true" />
                      <span>{settings.departmentContact.address}</span>
                    </span>
                  )}
                  {settings.departmentContact?.email && (
                    <a className="dept-meta-item dept-meta-link" href={`mailto:${settings.departmentContact.email}`}>
                      <Mail size={16} aria-hidden="true" />
                      <span>{settings.departmentContact.email}</span>
                    </a>
                  )}
                  {settings.departmentContact?.phone && (
                    <a className="dept-meta-item dept-meta-link" href={`tel:${settings.departmentContact.phone.replace(/\s+/g, '')}`}>
                      <Phone size={16} aria-hidden="true" />
                      <span>{settings.departmentContact.phone}</span>
                    </a>
                  )}
                </div>

                {hasSocialLinks && (
                  <div className="contact-social-links" aria-label="Department social media links">
                    <span className="contact-social-label">CONNECT WITH US</span>
                    <div className="social-icon-row">
                      {instagram && (
                        <a
                          href={instagram}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="social-icon-pill social-instagram"
                          aria-label="Official Instagram profile"
                        >
                          <InstagramIcon size={18} />
                          <span>Instagram</span>
                        </a>
                      )}
                      {linkedin && (
                        <a
                          href={linkedin}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="social-icon-pill social-linkedin"
                          aria-label="Official LinkedIn profile"
                        >
                          <LinkedInIcon size={18} />
                          <span>LinkedIn</span>
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}
