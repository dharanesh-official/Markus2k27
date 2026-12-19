import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { useSiteData } from '../context/SiteDataContext'
import { formatSymposiumSchedule } from '../utils/schedule'

const nav = [
  { label: 'Home', to: '/', section: 'home', hashId: 'home' },
  { label: 'About', to: '/#about', section: 'about', hashId: 'about' },
  { label: 'Events', to: '/#events', section: 'events', hashId: 'events' },
  { label: 'Contact', to: '/#contact', section: 'contact', hashId: 'contact' }
]

function MarqueeGroup({
  items,
  hidden = false
}: {
  items: { text: string; accent: boolean }[]
  hidden?: boolean
}) {
  return (
    <div className="marquee-group" aria-hidden={hidden || undefined}>
      {items.map((item, idx) => (
        <span className="marquee-item" key={`${item.text}-${idx}`}>
          <span className="announcement-dot" />
          <span className={item.accent ? 'announcement-label' : undefined}>{item.text}</span>
        </span>
      ))}
    </div>
  )
}

export default function Header() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const { settings } = useSiteData()
  const schedule = formatSymposiumSchedule(settings.symposiumSchedule)

  const marqueeItems = [
    { text: 'MARKUS 2K27', accent: true },
    { text: schedule.dateUpper, accent: false },
    { text: schedule.hasExplicitTime ? `${schedule.weekdayUpper} · ${schedule.timeFormatted}` : schedule.weekdayUpper, accent: false },
    { text: 'DEPARTMENT OF COMPUTER TECHNOLOGY – PG', accent: false },
    { text: 'KONGU ENGINEERING COLLEGE', accent: false }
  ]

  const handleNavClick = (hashId: string) => {
    setOpen(false)
    if (location.pathname === '/') {
      const target = document.getElementById(hashId)
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' })
      } else if (hashId === 'home') {
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
    }
  }

  const activeSection = location.pathname === '/about'
    ? 'about'
    : location.pathname === '/events' || location.pathname.startsWith('/events/')
      ? 'events'
      : location.pathname === '/'
        ? (location.hash ? location.hash.slice(1) : 'home')
        : ''

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand-wordmark" onClick={() => handleNavClick('home')} aria-label="MARKUS 2K27 home">
            <span>MARKUS</span><b>2K27</b>
          </Link>

          <nav id="primary-navigation" className={`nav-links ${open ? 'nav-open' : ''}`} aria-label="Main navigation">
            {nav.map((item) => {
              const active = activeSection === item.section
              return (
                <Link
                  key={item.section}
                  to={item.to}
                  onClick={() => handleNavClick(item.hashId)}
                  className={active ? 'nav-active' : undefined}
                  aria-current={active ? 'page' : undefined}
                >
                  {item.label}
                </Link>
              )
            })}
          </nav>

          <Link className="nav-register" to="/register" onClick={() => setOpen(false)}>Register Now <ArrowUpRight size={15} /></Link>
          <button className="menu-toggle" onClick={() => setOpen(!open)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="primary-navigation">
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>

      <div className="event-announcement" aria-label="Event announcement">
        <div className="marquee-viewport">
          <div className="marquee-track">
            <MarqueeGroup items={marqueeItems} />
            <MarqueeGroup items={marqueeItems} hidden />
          </div>
        </div>
      </div>

      <section className="institution-identity" aria-label="Institution and department identity">
        <div className="container identity-inner">
          <div className="identity-college">
            <img src="/assets/kongu-engineering-college-logo-hd.png" alt="Kongu Engineering College" />
          </div>
          <div className="identity-department">
            <span>KONGU ENGINEERING COLLEGE</span>
            <strong>DEPARTMENT OF <em className="dept-ct-highlight">COMPUTER TECHNOLOGY</em> – PG</strong>
          </div>
          <div className="identity-event-logo">
            <img src="/assets/association-ctpg-logo.jpg" alt="Association of CT-PG department logo" />
          </div>
        </div>
      </section>
    </>
  )
}
