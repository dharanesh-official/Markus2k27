import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { AlertTriangle, CalendarDays, CheckCircle2, Image as ImageIcon, Loader2, Plus, RotateCcw, Save, Trash2, Upload } from 'lucide-react'
import { api } from '../../api/client'
import { InstagramIcon, LinkedInIcon } from '../../components/SocialIcons'
import type { AdminSiteSettings, ContactAccent, ContactPerson } from '../../types/site'
import { formatUserFriendlyError } from '../../utils/errorMessages'
import { formatSymposiumSchedule } from '../../utils/schedule'

interface Props {
  onSettingsChanged: () => void
}

export default function SuperAdminSettingsPanel({ onSettingsChanged }: Props) {
  const [settings, setSettings] = useState<AdminSiteSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const [eventDate, setEventDate] = useState('2027-01-11')
  const [eventTime, setEventTime] = useState('00:00')
  const [contacts, setContacts] = useState<ContactPerson[]>([])
  const [deptEmail, setDeptEmail] = useState('')
  const [deptPhone, setDeptPhone] = useState('')
  const [deptAddress, setDeptAddress] = useState('')
  const [deptNote, setDeptNote] = useState('')
  const [instagram, setInstagram] = useState('')
  const [linkedin, setLinkedin] = useState('')

  const [savingSettings, setSavingSettings] = useState(false)
  const [uploadingMascot, setUploadingMascot] = useState(false)

  useEffect(() => {
    api
      .fetchAdminSettings()
      .then((res) => {
        setSettings(res.settings)
        setEventDate(res.settings.symposiumSchedule?.date || '2027-01-11')
        setEventTime(res.settings.symposiumSchedule?.time || '00:00')
        setContacts(res.settings.contacts || [])
        setDeptEmail(res.settings.departmentContact?.email || '')
        setDeptPhone(res.settings.departmentContact?.phone || '')
        setDeptAddress(res.settings.departmentContact?.address || '')
        setDeptNote(res.settings.departmentContact?.note || '')
        setInstagram(res.settings.socialLinks?.instagram || '')
        setLinkedin(res.settings.socialLinks?.linkedin || '')
      })
      .catch((err) => {
        setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Failed to load site settings.' })
      })
      .finally(() => setLoading(false))
  }, [])

  const handleMascotUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFeedback(null)
    setUploadingMascot(true)
    try {
      const res = await api.uploadMascotImage(file)
      setSettings(res.settings)
      onSettingsChanged()
      setFeedback({ type: 'success', text: 'Mascot image updated across the website.' })
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Failed to upload mascot image.' })
    } finally {
      setUploadingMascot(false)
      e.target.value = ''
    }
  }

  const handleResetMascot = async () => {
    if (!window.confirm('Remove the uploaded mascot image from the website?')) return
    setFeedback(null)
    setUploadingMascot(true)
    try {
      const res = await api.resetMascotImage()
      setSettings(res.settings)
      onSettingsChanged()
      setFeedback({ type: 'success', text: 'Mascot image removed.' })
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Failed to remove mascot.' })
    } finally {
      setUploadingMascot(false)
    }
  }

  const handleAddContact = () => {
    setContacts((prev) => [
      ...prev,
      {
        name: '',
        role: '',
        phoneDisplay: '+91 ',
        phoneHref: 'tel:+91',
        email: '',
        accent: 'teal'
      }
    ])
  }

  const handleContactChange = (idx: number, field: keyof ContactPerson, value: string) => {
    setContacts((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item
        const next = { ...item, [field]: value }
        if (field === 'phoneDisplay') {
          const digits = value.replace(/[^+\d]/g, '')
          next.phoneHref = `tel:${digits}`
        }
        return next
      })
    )
  }

  const handleRemoveContact = (idx: number) => {
    setContacts((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault()
    setFeedback(null)
    setSavingSettings(true)
    try {
      const normalizedContacts = contacts.map((c) => {
        const cleanDigits = c.phoneDisplay.replace(/[^+\d]/g, '')
        return {
          name: c.name.trim(),
          role: c.role.trim(),
          phoneDisplay: c.phoneDisplay.trim(),
          phoneHref: c.phoneHref.startsWith('tel:') && c.phoneHref.length > 6 ? c.phoneHref.trim() : `tel:${cleanDigits}`,
          email: (c.email || '').trim(),
          accent: c.accent as ContactAccent
        }
      })

      const res = await api.updateAdminSettings({
        symposiumSchedule: {
          date: eventDate,
          time: eventTime
        },
        contacts: normalizedContacts,
        departmentContact: {
          email: deptEmail.trim(),
          phone: deptPhone.trim(),
          address: deptAddress.trim(),
          note: deptNote.trim()
        },
        socialLinks: {
          instagram: instagram.trim(),
          linkedin: linkedin.trim()
        }
      })

      setSettings(res.settings)
      setEventDate(res.settings.symposiumSchedule?.date || eventDate)
      setEventTime(res.settings.symposiumSchedule?.time || eventTime)
      setContacts(res.settings.contacts)
      onSettingsChanged()
      setFeedback({ type: 'success', text: 'Symposium schedule, contact information, and social links updated.' })
    } catch (err) {
      setFeedback({
        type: 'error',
        text: formatUserFriendlyError(err, 'Failed to save settings. Please check your inputs and try again.')
      })
    } finally {
      setSavingSettings(false)
    }
  }

  if (loading) {
    return <p className="admin-muted">Loading website settings...</p>
  }

  return (
    <div className="admin-settings-panel">
      {feedback && (
        <div
          className={`admin-alert ${feedback.type === 'success' ? 'admin-alert-success' : 'admin-alert-error'}`}
          role="alert"
        >
          <CheckCircle2 size={16} />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Mascot Image Management */}
      <section className="admin-card">
        <span className="eyebrow">BRANDING &amp; MASCOT</span>
        <h3>Website Mascot Image</h3>
        <div className="admin-mascot-manager">
          <div className="admin-mascot-preview">
            {settings?.mascotUrl ? (
              <img src={settings.mascotUrl} alt="Current website mascot" />
            ) : (
              <ImageIcon size={40} />
            )}
          </div>
          <div className="admin-mascot-controls">
            <p className="admin-muted">
              Upload a PNG, JPEG, or WEBP image (max 5 MB). The website mascot is managed exclusively through this
              admin panel and appears on the Welcome, Homepage hero, and About pages.
            </p>
            <div className="admin-mascot-buttons">
              <label className="button button-primary admin-upload-label">
                <Upload size={16} />
                <span>{uploadingMascot ? 'Uploading...' : settings?.mascotUrl ? 'Replace Mascot Image' : 'Upload Mascot Image'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleMascotUpload}
                  disabled={uploadingMascot}
                  hidden
                />
              </label>

              {settings?.hasCustomMascot && (
                <button
                  type="button"
                  className="admin-btn-outline"
                  onClick={handleResetMascot}
                  disabled={uploadingMascot}
                >
                  <RotateCcw size={14} /> Remove Mascot
                </button>
              )}
            </div>
            {settings?.mascotFilename && (
              <small className="admin-muted">Current uploaded file: {settings.mascotFilename}</small>
            )}
          </div>
        </div>
      </section>

      <form onSubmit={handleSaveSettings} className="admin-settings-form">
        {/* Symposium Event Date & Time (drives sitewide date & live countdown) */}
        <section className="admin-card">
          <span className="eyebrow">SYMPOSIUM DATE &amp; COUNTDOWN</span>
          <h3>Event Date &amp; Start Time</h3>
          <p className="admin-muted" style={{ marginBottom: 14 }}>
            Updating the event date and time automatically updates the live countdown timer and all event date banners
            across the website.
          </p>
          <div className="admin-form-grid-2">
            <div className="admin-field">
              <label htmlFor="symposium-date">
                <CalendarDays size={15} /> Event Date
              </label>
              <input
                id="symposium-date"
                type="date"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
              />
            </div>
            <div className="admin-field">
              <label htmlFor="symposium-time">Event Start Time (IST)</label>
              <input
                id="symposium-time"
                type="time"
                required
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
              />
            </div>
          </div>
          {(() => {
            const preview = formatSymposiumSchedule({
              date: eventDate,
              time: eventTime,
              targetIso: `${eventDate}T${eventTime}:00+05:30`
            })
            return (
              <p className="admin-placeholder-hint" style={{ marginBottom: 0 }}>
                Live Website Preview: <strong>{preview.dateTitle}</strong> ({preview.weekday} ·{' '}
                {preview.timeFormatted} IST)
              </p>
            )
          })()}
        </section>

        {/* Social Media Links */}
        <section className="admin-card">
          <span className="eyebrow">SOCIAL MEDIA PROFILES</span>
          <h3>Instagram &amp; LinkedIn Links</h3>
          <p className="admin-muted">
            Displayed as clickable Instagram and LinkedIn icons in the Contact section and Website Footer.
          </p>
          <div className="admin-form-grid-2">
            <div className="admin-field">
              <label htmlFor="social-instagram">
                <InstagramIcon size={15} /> Instagram Profile URL
              </label>
              <input
                id="social-instagram"
                type="url"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="https://www.instagram.com/your-department-handle"
              />
            </div>
            <div className="admin-field">
              <label htmlFor="social-linkedin">
                <LinkedInIcon size={15} /> LinkedIn Profile URL
              </label>
              <input
                id="social-linkedin"
                type="url"
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
                placeholder="https://www.linkedin.com/in/your-department-profile"
              />
            </div>
          </div>
        </section>

        {/* Department Contact Details */}
        <section className="admin-card">
          <span className="eyebrow">DEPARTMENT CONTACT</span>
          <h3>Department Contact Information</h3>
          <div className="admin-form-grid-2">
            <div className="admin-field">
              <label htmlFor="dept-email">Official Department Email</label>
              <input
                id="dept-email"
                type="email"
                value={deptEmail}
                onChange={(e) => setDeptEmail(e.target.value)}
                placeholder="ctpg@kongu.ac.in"
              />
            </div>
            <div className="admin-field">
              <label htmlFor="dept-phone">Official Department Phone (Optional)</label>
              <input
                id="dept-phone"
                type="text"
                value={deptPhone}
                onChange={(e) => setDeptPhone(e.target.value)}
                placeholder="+91 ..."
              />
            </div>
          </div>
          <div className="admin-field">
            <label htmlFor="dept-address">Department / Venue Address</label>
            <input
              id="dept-address"
              type="text"
              value={deptAddress}
              onChange={(e) => setDeptAddress(e.target.value)}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="dept-note">Contact Section Subtitle</label>
            <input
              id="dept-note"
              type="text"
              value={deptNote}
              onChange={(e) => setDeptNote(e.target.value)}
            />
          </div>
        </section>

        {/* Organizing Team Contact Cards */}
        <section className="admin-card">
          <div className="admin-card-header-row">
            <div>
              <span className="eyebrow">ORGANIZING CONTACTS</span>
              <h3>Contact Cards</h3>
            </div>
            <button type="button" className="admin-btn-outline" onClick={handleAddContact}>
              <Plus size={14} /> Add Contact Person
            </button>
          </div>

          <div className="admin-contacts-editor">
            {contacts.map((person, idx) => (
              <div className="admin-contact-edit-row" key={idx}>
                <div className="admin-form-grid-2">
                  <div className="admin-field">
                    <label>Name</label>
                    <input
                      type="text"
                      required
                      value={person.name}
                      onChange={(e) => handleContactChange(idx, 'name', e.target.value)}
                      placeholder="Full Name"
                    />
                  </div>
                  <div className="admin-field">
                    <label>Role / Designation</label>
                    <input
                      type="text"
                      required
                      value={person.role}
                      onChange={(e) => handleContactChange(idx, 'role', e.target.value)}
                      placeholder="e.g., Secretary"
                    />
                  </div>
                </div>
                <div className="admin-form-grid-3">
                  <div className="admin-field">
                    <label>Phone Number</label>
                    <input
                      type="text"
                      required
                      value={person.phoneDisplay}
                      onChange={(e) => handleContactChange(idx, 'phoneDisplay', e.target.value)}
                      placeholder="+91 98765 43210"
                    />
                  </div>
                  <div className="admin-field">
                    <label>Email (Optional)</label>
                    <input
                      type="email"
                      value={person.email || ''}
                      onChange={(e) => handleContactChange(idx, 'email', e.target.value)}
                      placeholder="Optional email"
                    />
                  </div>
                  <div className="admin-field">
                    <label>Card Accent</label>
                    <select
                      value={person.accent}
                      onChange={(e) => handleContactChange(idx, 'accent', e.target.value)}
                    >
                      <option value="teal">Teal</option>
                      <option value="terracotta">Coral / Terracotta</option>
                      <option value="purple">Purple</option>
                    </select>
                  </div>
                </div>
                <button
                  type="button"
                  className="admin-btn-danger-outline"
                  onClick={() => handleRemoveContact(idx)}
                >
                  <Trash2 size={14} /> Remove
                </button>
              </div>
            ))}
          </div>
        </section>

        <div className="admin-sticky-save">
          <div className="admin-save-feedback" aria-live="polite">
            {savingSettings ? (
              <span className="admin-save-status status-saving">
                <Loader2 size={16} className="admin-spinner" /> Saving website settings...
              </span>
            ) : feedback ? (
              <span
                className={`admin-save-status ${feedback.type === 'success' ? 'status-success' : 'status-error'}`}
              >
                {feedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                <span>{feedback.text}</span>
              </span>
            ) : (
              <span className="admin-muted">Schedule, contacts, and social links update live across the site.</span>
            )}
          </div>
          <button type="submit" className="button button-primary" disabled={savingSettings}>
            {savingSettings ? <Loader2 size={16} className="admin-spinner" /> : <Save size={16} />}
            {savingSettings ? 'Saving Settings...' : 'Save Schedule, Contact & Social Settings'}
          </button>
        </div>
      </form>
    </div>
  )
}
