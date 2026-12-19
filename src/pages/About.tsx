import { ArrowLeft, ArrowRight, ArrowUpRight, CalendarDays, GraduationCap, Landmark } from 'lucide-react'
import { Link } from 'react-router-dom'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { useSiteData } from '../context/SiteDataContext'
import { formatSymposiumSchedule } from '../utils/schedule'

export default function About() {
  const { events, settings } = useSiteData()
  const schedule = formatSymposiumSchedule(settings.symposiumSchedule)

  return (
    <>
      <Header />
      <main className="about-page">
        <section className="about-page-hero">
          <div className="container about-page-container">
            <nav className="detail-breadcrumbs" aria-label="Breadcrumb">
              <Link to="/">Home</Link><span>/</span><span aria-current="page">About</span>
            </nav>
            <Link to="/" className="detail-back-link"><ArrowLeft size={15} /> Back to Home</Link>
            <div className="about-page-heading">
              <span className="eyebrow">THE STORY / MARKUS 2K27</span>
              <h1>ABOUT <span>MARKUS 2K27</span></h1>
              <p>A one-day inter-department technical symposium organised by the Department of Computer Technology – PG at Kongu Engineering College.</p>
              <div className="about-page-meta">
                <span><CalendarDays size={16} /> {schedule.dateUpper} · {schedule.weekdayUpper}</span>
                <i />
                <span>DEPARTMENT OF COMPUTER TECHNOLOGY – PG</span>
              </div>
            </div>
          </div>
        </section>

        <section className="about-symposium-section">
          <div className="container about-page-container about-symposium-grid">
            <div className="about-symposium-copy">
              <span className="eyebrow">01 / ABOUT THE SYMPOSIUM</span>
              <h2>One day.<br /><em>Seven arenas.</em></h2>
              <p>MARKUS 2K27 is a one-day inter-department technical symposium of the Department of Computer Technology – PG, Kongu Engineering College, scheduled for {schedule.dateTitle}.</p>
              <p>The symposium brings together {events.length} participant events. Explore the event line-up and visit each event page for the information currently available.</p>
              <Link to="/events" className="button button-primary">Explore all events <ArrowRight size={16} /></Link>
            </div>
            <div className="about-symposium-identity" aria-label="MARKUS 2K27 event identity">
              <span className="about-identity-index">M / 27</span>
              {settings.mascotUrl ? (
                <img src={settings.mascotUrl} alt="MARKUS 2K27 official event mascot" />
              ) : (
                <div className="mascot-empty-state" aria-label="MARKUS 2K27 identity">
                  <span className="mascot-empty-wordmark">
                    MARKUS <b>2K27</b>
                  </span>
                </div>
              )}
              <span className="about-identity-caption">KONGU ENGINEERING COLLEGE</span>
            </div>
          </div>
        </section>

        <section className="about-department-section">
          <div className="container about-page-container">
            <div className="about-section-heading">
              <span className="eyebrow">02 / THE ORGANISING DEPARTMENT</span>
              <h2>Department of Computer<br /><em>Technology – PG</em></h2>
            </div>
            <div className="about-department-card">
              <div className="about-department-icon"><GraduationCap size={25} strokeWidth={1.6} /></div>
              <div>
                <h3>Department of Computer Technology – PG</h3>
                <p>The department is the organising department of MARKUS 2K27 at Kongu Engineering College.</p>
                <span className="about-confirmation">Official symposium website managed by the Department of Computer Technology – PG</span>
              </div>
            </div>
          </div>
        </section>

        <section className="about-highlights-section">
          <div className="container about-page-container">
            <div className="about-section-heading about-highlights-heading">
              <div><span className="eyebrow">03 / SYMPOSIUM HIGHLIGHTS</span><h2>Explore the <em>participant events.</em></h2><p>Choose an event to view its dedicated information page.</p></div>
              <span className="about-event-count"><b>{String(events.length).padStart(2, '0')}</b><small>PARTICIPANT EVENTS</small></span>
            </div>
            <div className="about-event-grid">
              {events.map((event) => (
                <Link className={`about-event-card accent-${event.accent}`} to={`/events/${event.slug}`} key={event.slug}>
                  <span className="about-event-number">{event.icon}</span>
                  <span className="about-event-name">{event.title}</span>
                  {!event.registrationOpen && (
                    <span className="reg-status-badge reg-status-closed">REGISTRATION CLOSED</span>
                  )}
                  <span className="about-event-link">View event <ArrowUpRight size={16} /></span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="about-information-section">
          <div className="container about-page-container">
            <div className="about-section-heading">
              <span className="eyebrow">04 / EVENT INFORMATION</span>
              <h2>Essential <em>details.</em></h2>
            </div>
            <div className="about-information-grid">
              <article><span className="about-info-icon"><Landmark size={19} /></span><span className="eyebrow">EVENT</span><h3>MARKUS 2K27</h3><p>One-day inter-department technical symposium</p></article>
              <article><span className="about-info-icon"><GraduationCap size={19} /></span><span className="eyebrow">ORGANISED BY</span><h3>Department of Computer Technology – PG</h3><p>Kongu Engineering College</p></article>
              <article><span className="about-info-icon"><CalendarDays size={19} /></span><span className="eyebrow">DATE</span><h3>{schedule.dateTitle}</h3><p>{schedule.hasExplicitTime ? `${schedule.weekday} · ${schedule.timeFormatted}` : schedule.weekday}</p></article>
            </div>
            <div className="about-page-cta">
              <div><span className="eyebrow">BE PART OF MARKUS 2K27</span><h2>Find your event.<br /><em>Take your next step.</em></h2></div>
              <div className="about-page-cta-actions"><Link to="/register" className="button button-primary">Registration details <ArrowUpRight size={16} /></Link><Link to="/events" className="about-text-link">Browse events <ArrowRight size={15} /></Link></div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}
