import { ArrowUpRight } from 'lucide-react'
import { useSiteData } from '../context/SiteDataContext'
import { formatSymposiumSchedule } from '../utils/schedule'
import { InstagramIcon, LinkedInIcon } from './SocialIcons'

export default function Footer() {
  const { settings } = useSiteData()
  const { instagram, linkedin } = settings.socialLinks
  const hasSocial = Boolean(instagram || linkedin)
  const schedule = formatSymposiumSchedule(settings.symposiumSchedule)

  return (
    <footer className="footer">
      <div className="container footer-main">
        <div>
          <div className="footer-wordmark">MARKUS <span>2K27</span></div>
          <p>One Day Inter Department Technical Symposium</p>
          <p className="footer-dept">Department of Computer Technology – PG<br />Kongu Engineering College</p>
          {settings.departmentContact?.email && (
            <p className="footer-contact-line">
              <a href={`mailto:${settings.departmentContact.email}`}>{settings.departmentContact.email}</a>
            </p>
          )}
          {hasSocial && (
            <div className="footer-social-links" aria-label="Official social media profiles">
              {instagram && (
                <a
                  href={instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="social-icon-link social-instagram"
                  aria-label="Instagram"
                  title="Follow on Instagram"
                >
                  <InstagramIcon size={18} />
                </a>
              )}
              {linkedin && (
                <a
                  href={linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="social-icon-link social-linkedin"
                  aria-label="LinkedIn"
                  title="Connect on LinkedIn"
                >
                  <LinkedInIcon size={18} />
                </a>
              )}
            </div>
          )}
        </div>
        <div className="footer-date">
          <span className="eyebrow">SAVE THE DATE</span>
          <strong>{schedule.dateUpper}</strong>
          <a href="#home">Back to top <ArrowUpRight size={15} /></a>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© 2027 MARKUS 2K27</span>
        <span>Transform yourself.</span>
      </div>
    </footer>
  )
}
