import { ArrowRight, MoveUpRight } from 'lucide-react'
import { useSiteData } from '../context/SiteDataContext'
import { formatSymposiumSchedule } from '../utils/schedule'

type Props = { onEnter: () => void }

export default function Welcome({ onEnter }: Props) {
  const { settings } = useSiteData()
  const schedule = formatSymposiumSchedule(settings.symposiumSchedule)

  return (
    <main className="welcome-screen">
      <div className="welcome-top">
        <img className="welcome-college-logo" src="/assets/kongu-engineering-college-logo-hd.png" alt="Kongu Engineering College" />
        <span>DEPARTMENT OF COMPUTER TECHNOLOGY – PG</span>
        <img className="welcome-event-mark" src="/assets/association-ctpg-logo.jpg" alt="Association of CT-PG logo" />
      </div>
      <div className="welcome-center">
        <div className="welcome-kicker"><span /> ONE DAY INTER DEPARTMENT TECHNICAL SYMPOSIUM <span /></div>
        {settings.mascotUrl ? (
          <img className="welcome-logo" src={settings.mascotUrl} alt="MARKUS 2K27 official event mascot" />
        ) : (
          <div className="welcome-logo-placeholder">
            MARKUS <span>2K27</span>
          </div>
        )}
        <h1>Ideas meet <em>innovation.</em></h1>
        <p>A day to think, create and connect.</p>
        <button className="enter-button" onClick={onEnter}>Explore MARKUS 2K27 <ArrowRight size={18} /></button>
      </div>
      <div className="welcome-bottom">
        <span>KONGU ENGINEERING COLLEGE</span>
        <span>{schedule.dateUpper} <MoveUpRight size={14} /></span>
      </div>
      <div className="welcome-orbit orbit-one" />
      <div className="welcome-orbit orbit-two" />
    </main>
  )
}
