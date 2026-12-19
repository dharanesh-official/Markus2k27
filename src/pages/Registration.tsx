import { ArrowLeft, ArrowUpRight, Ban, CalendarDays, CheckCircle2, ExternalLink, FileText, Info } from 'lucide-react'
import { Link } from 'react-router-dom'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { useSiteData } from '../context/SiteDataContext'
import { formatSymposiumSchedule } from '../utils/schedule'

export default function Registration() {
  const { events, settings } = useSiteData()
  const schedule = formatSymposiumSchedule(settings.symposiumSchedule)

  return (
    <>
      <Header />
      <main className="registration-page">
        <section className="registration-hero">
          <div className="container registration-container">
            <nav className="detail-breadcrumbs" aria-label="Breadcrumb">
              <Link to="/">Home</Link><span>/</span><span aria-current="page">Registration</span>
            </nav>
            <Link to="/events" className="detail-back-link"><ArrowLeft size={15} /> Explore Events</Link>
            <div className="registration-heading">
              <span className="eyebrow"><i className="registration-eyebrow-dot" /> MARKUS 2K27 / PARTICIPANT REGISTRATION</span>
              <h1>MARKUS 2K27 <span>Registration</span></h1>
              <p>Choose the event you wish to participate in. Each event has its own independent registration status and official Google Form link.</p>
              <div className="registration-meta"><span><CalendarDays size={15} /> {schedule.dateUpper} · {schedule.hasExplicitTime ? `${schedule.weekdayUpper} · ${schedule.timeFormatted}` : schedule.weekdayUpper}</span><span>DEPARTMENT OF COMPUTER TECHNOLOGY – PG</span></div>
            </div>
          </div>
        </section>

        <section className="registration-list-section">
          <div className="container registration-container">
            <div className="registration-section-heading">
              <div><span className="eyebrow">SELECT YOUR EVENT</span><h2>Choose your event. <em>Your next idea.</em></h2><p>Open the event details to review rules, rounds, and eligibility before registering.</p></div>
              <span className="registration-count"><b>{String(events.length).padStart(2, '0')}</b><small>EVENTS</small></span>
            </div>

            <div className="registration-event-list">
              {events.map((event, index) => {
                const open = Boolean(event.registrationOpen && event.googleFormUrl?.trim())
                return (
                  <article className={`registration-event-card accent-${event.accent}`} key={event.slug}>
                    <div className="registration-event-number">{event.icon || String(index + 1).padStart(2, '0')}</div>
                    <div className="registration-event-copy">
                      <span className="eyebrow">MARKUS 2K27 / PARTICIPANT EVENT</span>
                      <h3>{event.title}</h3>
                      <p>{event.content?.about?.overview?.trim() || event.intro}</p>
                      <div className="registration-event-status">
                        {open ? (
                          <span className="reg-status-badge reg-status-open"><CheckCircle2 size={14} /> Registration Open</span>
                        ) : (
                          <span className="reg-status-badge reg-status-closed"><Ban size={14} /> REGISTRATION CLOSED</span>
                        )}
                        {event.closingDate && <span>Closes: {event.closingDate}</span>}
                      </div>
                      {event.paymentInstructions && <p className="registration-payment-note">Official instructions: {event.paymentInstructions}</p>}
                    </div>
                    <div className="registration-event-actions">
                      <Link to={`/events/${event.slug}`} className="registration-details-link">Event details <ArrowUpRight size={15} /></Link>
                      {open ? (
                        <a className="button button-primary" href={event.googleFormUrl} target="_blank" rel="noopener noreferrer">
                          Register Now <ExternalLink size={16} />
                        </a>
                      ) : (
                        <button
                          className="button button-primary registration-disabled"
                          type="button"
                          disabled
                          aria-disabled="true"
                          title="Registration for this event is currently closed"
                        >
                          REGISTRATION CLOSED
                        </button>
                      )}
                      {!open && <small>Registration is currently closed for this event</small>}
                    </div>
                  </article>
                )
              })}
            </div>

            <aside className="registration-instructions" aria-labelledby="registration-instructions-title">
              <span className="registration-instructions-icon"><Info size={19} /></span>
              <div><span className="eyebrow">PLEASE NOTE</span><h3 id="registration-instructions-title">Before you register</h3><ul>
                <li>Select the event you intend to participate in.</li>
                <li>Review the event details, rules, and eligibility criteria before submitting a registration.</li>
                <li>Each event opens an independent Google Forms registration page when registration is active.</li>
                <li>Follow payment or participation instructions only as officially published on the event page.</li>
              </ul></div>
            </aside>
            <div className="registration-bottom-link"><Link to="/events"><FileText size={16} /> Return to all events</Link></div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}
