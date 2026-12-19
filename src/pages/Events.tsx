import {
  ArrowLeft, ArrowUpRight, BookOpenCheck, BrainCircuit, Compass,
  FileText, Music2, PanelsTopLeft, Presentation
} from 'lucide-react'
import { Link } from 'react-router-dom'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { useSiteData } from '../context/SiteDataContext'
import { formatSymposiumSchedule } from '../utils/schedule'

const iconBySlug: Record<string, typeof FileText> = {
  'paper-presentation': FileText,
  'project-presentation': Presentation,
  'ui-ux': PanelsTopLeft,
  'tech-riddle': BrainCircuit,
  'treasure-hunt': Compass,
  'bgm-puzzle': Music2,
  'fables-to-facts': BookOpenCheck
}

export default function Events() {
  const { events, settings } = useSiteData()
  const schedule = formatSymposiumSchedule(settings.symposiumSchedule)

  return (
    <>
      <Header />
      <main className="events-page section-white">
        <section className="events-page-hero section-white">
          <div className="container">
            <Link to="/" className="events-home-link">
              <ArrowLeft size={15} aria-hidden="true" />
              Back to homepage
            </Link>
            <div className="events-page-heading">
              <span className="eyebrow">MARKUS 2K27 / PARTICIPANT EVENTS</span>
              <h1>Explore Our <span>Events</span></h1>
              <p>
                Discover the participant competitions at MARKUS 2K27.
                Click any event card to view its dedicated page and registration details.
              </p>
              <div className="events-page-meta">
                <span>{schedule.dateUpper}</span>
                <i aria-hidden="true" />
                <span>{schedule.hasExplicitTime ? `${schedule.weekdayUpper} · ${schedule.timeFormatted}` : schedule.weekdayUpper}</span>
                <i aria-hidden="true" />
                <span>{String(events.length).padStart(2, '0')} PARTICIPANT EVENTS</span>
              </div>
            </div>
          </div>
        </section>

        <section className="events-listing-section section-white" aria-labelledby="events-listing-title">
          <div className="container">
            <div className="events-listing-intro">
              <div>
                <span className="eyebrow">THE LINE-UP</span>
                <h2 id="events-listing-title">Find your arena.</h2>
                <p>Click any event card to view its rules, rounds, eligibility, and registration link.</p>
              </div>
              <span className="events-total"><strong>{String(events.length).padStart(2, '0')}</strong><small>EVENTS</small></span>
            </div>

            <div className="events-listing-grid">
              {events.map((event, index) => {
                const EventIcon = iconBySlug[event.slug] || FileText
                const summary = event.content?.about?.overview?.trim() || event.intro || 'Event details will be shared soon.'
                return (
                  <Link
                    to={`/events/${event.slug}`}
                    className={`listing-event-card listing-event-card-link accent-${event.accent}`}
                    key={event.slug}
                    aria-label={`View details for ${event.title}`}
                  >
                    <div className="listing-card-top">
                      <span className="listing-event-number">{event.icon || String(index + 1).padStart(2, '0')} <i /> PARTICIPANT EVENT</span>
                      <span className="listing-card-icon" aria-hidden="true"><EventIcon size={22} strokeWidth={1.8} /></span>
                    </div>
                    <div className="listing-card-main">
                      <span className="listing-card-index">{event.icon || String(index + 1).padStart(2, '0')}</span>
                      <h3>{event.title}</h3>
                      <p>{summary}</p>
                      <div className="card-reg-badge-row">
                        {event.registrationOpen ? (
                          <span className="reg-status-badge reg-status-open">REGISTRATION OPEN</span>
                        ) : (
                          <span className="reg-status-badge reg-status-closed">REGISTRATION CLOSED</span>
                        )}
                      </div>
                    </div>
                    <div className="listing-card-bottom">
                      <span>MARKUS 2K27</span>
                      <span className="listing-card-cta">
                        View Details <ArrowUpRight size={16} aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                )
              })}
            </div>
            <div className="events-page-footnote">
              <span className="events-footnote-mark" aria-hidden="true">i</span>
              <p>Click on any event card to view complete guidelines, coordinator assignments, and registration status.</p>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}
