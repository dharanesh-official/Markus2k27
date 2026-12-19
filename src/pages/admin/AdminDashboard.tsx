import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  LogOut,
  Plus,
  Settings,
  ShieldCheck,
  Users
} from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api } from '../../api/client'
import { useSiteData } from '../../context/SiteDataContext'
import type { AdminEvent, AuthUser, EventAccent } from '../../types/site'
import EventEditorPanel from './EventEditorPanel'
import SuperAdminSettingsPanel from './SuperAdminSettingsPanel'
import SuperAdminUsersPanel from './SuperAdminUsersPanel'

type AdminTab = 'events' | 'users' | 'settings' | 'security'

export default function AdminDashboard() {
  const navigate = useNavigate()
  const location = useLocation()
  const { refreshPublicData } = useSiteData()

  const [user, setUser] = useState<AuthUser | null>(null)
  const [events, setEvents] = useState<AdminEvent[]>([])
  const [selectedSlug, setSelectedSlug] = useState<string>('')
  const [activeTab, setActiveTab] = useState<AdminTab>('events')
  const [loading, setLoading] = useState(true)

  // Bulk registration state (Super Admin only)
  const [bulkUpdating, setBulkUpdating] = useState(false)
  const [bulkFeedback, setBulkFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Add New Event Modal/Panel for Super Admin
  const [showNewEventForm, setShowNewEventForm] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newSlug, setNewSlug] = useState('')
  const [newIcon, setNewIcon] = useState('08')
  const [newAccent, setNewAccent] = useState<EventAccent>('teal')
  const [creatingEvent, setCreatingEvent] = useState(false)
  const [newEventError, setNewEventError] = useState('')

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [changingPass, setChangingPass] = useState(false)
  const [passMsg, setPassMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const loadDashboard = useCallback(async () => {
    try {
      const meRes = await api.fetchMe()
      const currentUser = meRes.user
      if (currentUser.role === 'coordinator' && !location.pathname.startsWith('/eve')) {
        navigate('/eve/dashboard', { replace: true })
        return
      }
      if (currentUser.role === 'super_admin' && location.pathname.startsWith('/eve')) {
        navigate('/se/log/admin/dashboard', { replace: true })
        return
      }

      setUser(currentUser)
      if (currentUser.role === 'coordinator' && currentUser.mustChangePassword) {
        setEvents([])
        return
      }
      const evRes = await api.fetchAdminEvents()
      setEvents(evRes.events)
      if (evRes.events.length > 0) {
        setSelectedSlug((prev) =>
          prev && evRes.events.some((e) => e.slug === prev) ? prev : evRes.events[0].slug
        )
      }
    } catch {
      navigate(location.pathname.startsWith('/eve') ? '/eve/login' : '/se/log/admin', { replace: true })
    } finally {
      setLoading(false)
    }
  }, [navigate, location.pathname])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  const handleLogout = async () => {
    const loginPath = user?.role === 'coordinator' ? '/eve/login' : '/se/log/admin'
    await api.logout().catch(() => {})
    navigate(loginPath, { replace: true })
  }

  const handleBulkRegistration = async (registrationOpen: boolean) => {
    setBulkFeedback(null)
    setBulkUpdating(true)
    try {
      const res = await api.bulkUpdateRegistration(registrationOpen)
      setEvents(res.events)
      refreshPublicData()
      setBulkFeedback({ type: 'success', text: res.message })
    } catch (err) {
      setBulkFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update all event registrations.'
      })
    } finally {
      setBulkUpdating(false)
    }
  }

  const handleEventUpdated = (updated: AdminEvent) => {
    setEvents((prev) => prev.map((ev) => (ev.slug === updated.slug ? updated : ev)))
    refreshPublicData()
  }

  const handleEventDeleted = (slug: string) => {
    setEvents((prev) => {
      const next = prev.filter((ev) => ev.slug !== slug)
      if (selectedSlug === slug) {
        setSelectedSlug(next[0]?.slug || '')
      }
      return next
    })
    refreshPublicData()
  }

  const handleCreateEvent = async (e: FormEvent) => {
    e.preventDefault()
    setNewEventError('')
    setCreatingEvent(true)
    try {
      const slugVal =
        newSlug.trim() ||
        newTitle
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')

      const res = await api.createAdminEvent({
        slug: slugVal,
        title: newTitle.trim(),
        icon: newIcon.trim() || String(events.length + 1).padStart(2, '0'),
        accent: newAccent,
        intro: `Official event information for ${newTitle.trim()} will be published here once confirmed by the organisers.`
      })
      setEvents((prev) => [...prev, res.event])
      setSelectedSlug(res.event.slug)
      setShowNewEventForm(false)
      setNewTitle('')
      setNewSlug('')
      refreshPublicData()
    } catch (err) {
      setNewEventError(err instanceof Error ? err.message : 'Failed to create event.')
    } finally {
      setCreatingEvent(false)
    }
  }

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault()
    setPassMsg(null)
    if (newPassword !== confirmPassword) {
      setPassMsg({ type: 'error', text: 'New password and confirmation do not match.' })
      return
    }
    setChangingPass(true)
    try {
      const res = await api.changePassword(currentPassword, newPassword)
      setUser(res.user)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPassMsg({ type: 'success', text: 'Password updated securely. All prior sessions have been invalidated.' })
      if (res.user.role === 'coordinator') {
        const evRes = await api.fetchAdminEvents()
        setEvents(evRes.events)
        if (evRes.events.length > 0) {
          setSelectedSlug(evRes.events[0].slug)
        }
        setActiveTab('events')
      }
    } catch (err) {
      setPassMsg({ type: 'error', text: err instanceof Error ? err.message : 'Password update failed.' })
    } finally {
      setChangingPass(false)
    }
  }

  if (loading || !user) {
    return (
      <main className="admin-shell-loading">
        <p>Loading admin workspace...</p>
      </main>
    )
  }

  const isSuperAdmin = user.role === 'super_admin'
  const mustForceCoordinatorPasswordChange = !isSuperAdmin && user.mustChangePassword
  const selectedEvent = events.find((ev) => ev.slug === selectedSlug) || events[0] || null

  if (mustForceCoordinatorPasswordChange) {
    return (
      <div className="admin-dashboard">
        <header className="admin-topbar">
          <div className="container admin-topbar-inner">
            <div className="admin-topbar-brand">
              <span className="brand-wordmark">
                <span>MARKUS</span>
                <b>2K27</b>
              </span>
              <span className="admin-topbar-divider" />
              <div>
                <strong>Event Coordinator Panel</strong>
                <small>
                  {user.name} · {user.email}
                </small>
              </div>
            </div>
            <div className="admin-topbar-actions">
              <button type="button" className="admin-btn-outline" onClick={handleLogout}>
                <LogOut size={14} /> Sign Out
              </button>
            </div>
          </div>
        </header>

        <div className="container admin-body">
          <div className="admin-alert admin-alert-warning" role="alert">
            <AlertTriangle size={18} />
            <div className="admin-warning-body">
              <strong>Mandatory Password Change Required</strong>
              <p>
                You signed in with a temporary or default password. You must set a new personal password before you
                can view or manage your assigned event.
              </p>
            </div>
          </div>

          <section className="admin-card admin-security-card">
            <div className="admin-security-header">
              <ShieldCheck size={24} />
              <div>
                <span className="eyebrow">FIRST LOGIN SECURITY</span>
                <h3>Set Your New Password</h3>
              </div>
            </div>

            {passMsg && (
              <div
                className={`admin-alert ${passMsg.type === 'success' ? 'admin-alert-success' : 'admin-alert-error'}`}
                role="alert"
              >
                <CheckCircle2 size={16} />
                <span>{passMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleChangePassword} className="admin-password-form">
              <div className="admin-field">
                <label htmlFor="force-current-pw">Current (Default) Password</label>
                <input
                  id="force-current-pw"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div className="admin-field">
                <label htmlFor="force-new-pw">New Password (min 8 chars, include letters &amp; numbers/symbols)</label>
                <input
                  id="force-new-pw"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <div className="admin-field">
                <label htmlFor="force-confirm-pw">Confirm New Password</label>
                <input
                  id="force-confirm-pw"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
              <button type="submit" className="button button-primary" disabled={changingPass}>
                <KeyRound size={16} /> {changingPass ? 'Updating Password...' : 'Save New Password & Continue'}
              </button>
            </form>
          </section>
        </div>
      </div>
    )
  }

  return (
    <div className="admin-dashboard">
      <header className="admin-topbar">
        <div className="container admin-topbar-inner">
          <div className="admin-topbar-brand">
            <span className="brand-wordmark">
              <span>MARKUS</span>
              <b>2K27</b>
            </span>
            <span className="admin-topbar-divider" />
            <div>
              <strong>{isSuperAdmin ? 'Super Admin Panel' : 'Event Coordinator Panel'}</strong>
              <small>
                {user.name} · {user.email}
              </small>
            </div>
          </div>

          <div className="admin-topbar-actions">
            <a href="/" target="_blank" rel="noopener noreferrer" className="admin-btn-outline">
              Public Site <ExternalLink size={14} />
            </a>
            <button type="button" className="admin-btn-outline" onClick={handleLogout}>
              <LogOut size={14} /> Sign Out
            </button>
          </div>
        </div>
      </header>

      <div className="container admin-body">
        {user.mustChangePassword && (
          <div className="admin-alert admin-alert-warning" role="alert">
            <AlertTriangle size={18} />
            <div className="admin-warning-body">
              <strong>Security Action Recommended: Default Password Active</strong>
              <p>
                You are currently signed in with the initial setup password. Please change your password immediately to
                secure the Super Admin account.
              </p>
            </div>
            <button type="button" className="button button-primary" onClick={() => setActiveTab('security')}>
              Change Password Now
            </button>
          </div>
        )}

        <nav className="admin-tabs" aria-label="Admin sections">
          <button
            type="button"
            className={`admin-tab ${activeTab === 'events' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('events')}
          >
            <Calendar size={16} />
            {isSuperAdmin ? 'Events & Content' : 'My Assigned Event'}
          </button>

          {isSuperAdmin && (
            <>
              <button
                type="button"
                className={`admin-tab ${activeTab === 'users' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('users')}
              >
                <Users size={16} /> Coordinators &amp; Access
              </button>
              <button
                type="button"
                className={`admin-tab ${activeTab === 'settings' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('settings')}
              >
                <Settings size={16} /> Date, Mascot, Contacts &amp; Social
              </button>
            </>
          )}

          <button
            type="button"
            className={`admin-tab ${activeTab === 'security' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('security')}
          >
            <KeyRound size={16} /> Account Security
          </button>
        </nav>

        {activeTab === 'events' && (
          <>
            {isSuperAdmin && (
              <section className="admin-card admin-bulk-reg-bar" aria-label="Bulk registration control">
                <div className="admin-bulk-reg-info">
                  <span className="eyebrow">BULK REGISTRATION CONTROL</span>
                  <h3>
                    All Events Registration ({events.filter((e) => e.registrationOpen).length} of {events.length} Open)
                  </h3>
                  <p className="admin-muted">
                    Turn registration ON or OFF across all events at once.
                  </p>
                </div>
                <div className="admin-bulk-reg-actions">
                  <button
                    type="button"
                    className="admin-toggle-btn toggle-is-closed"
                    disabled={bulkUpdating}
                    onClick={() => handleBulkRegistration(true)}
                  >
                    {bulkUpdating ? 'Updating...' : 'Turn All Registration ON'}
                  </button>
                  <button
                    type="button"
                    className="admin-toggle-btn toggle-is-open"
                    disabled={bulkUpdating}
                    onClick={() => handleBulkRegistration(false)}
                  >
                    {bulkUpdating ? 'Updating...' : 'Turn All Registration OFF'}
                  </button>
                </div>
                {bulkFeedback && (
                  <div
                    className={`admin-alert ${bulkFeedback.type === 'success' ? 'admin-alert-success' : 'admin-alert-error'}`}
                    style={{ width: '100%', marginTop: 12, marginBottom: 0 }}
                    role="alert"
                  >
                    <span>{bulkFeedback.text}</span>
                  </div>
                )}
              </section>
            )}
            <div className={`admin-events-workspace ${isSuperAdmin ? 'has-sidebar' : ''}`}>
            {isSuperAdmin && (
              <aside className="admin-event-sidebar">
                <div className="admin-sidebar-header">
                  <span className="eyebrow">ALL EVENTS ({events.length})</span>
                  <button
                    type="button"
                    className="admin-btn-add-sm"
                    onClick={() => {
                      setShowNewEventForm((prev) => !prev)
                      setNewIcon(String(events.length + 1).padStart(2, '0'))
                      setNewEventError('')
                    }}
                  >
                    <Plus size={14} /> Add
                  </button>
                </div>

                {showNewEventForm && (
                  <form onSubmit={handleCreateEvent} className="admin-new-event-box">
                    <h4>New Event</h4>
                    {newEventError && <p className="admin-error-inline">{newEventError}</p>}
                    <input
                      type="text"
                      required
                      placeholder="Event Title"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                    />
                    <input
                      type="text"
                      placeholder="URL slug (optional)"
                      value={newSlug}
                      onChange={(e) => setNewSlug(e.target.value)}
                    />
                    <div className="admin-form-grid-2">
                      <input
                        type="text"
                        placeholder="08"
                        value={newIcon}
                        onChange={(e) => setNewIcon(e.target.value)}
                      />
                      <select
                        value={newAccent}
                        onChange={(e) => setNewAccent(e.target.value as EventAccent)}
                      >
                        <option value="coral">Coral</option>
                        <option value="teal">Teal</option>
                        <option value="purple">Purple</option>
                        <option value="amber">Amber</option>
                      </select>
                    </div>
                    <button type="submit" className="button button-primary" disabled={creatingEvent}>
                      {creatingEvent ? 'Creating...' : 'Create Event'}
                    </button>
                  </form>
                )}

                <div className="admin-event-list">
                  {events.map((ev) => (
                    <button
                      type="button"
                      key={ev.slug}
                      className={`admin-event-nav-item ${selectedEvent?.slug === ev.slug ? 'is-selected' : ''}`}
                      onClick={() => setSelectedSlug(ev.slug)}
                    >
                      <span className="admin-event-nav-num">{ev.icon}</span>
                      <div className="admin-event-nav-meta">
                        <strong>{ev.title}</strong>
                        <small className={ev.registrationOpen ? 'status-text-open' : 'status-text-closed'}>
                          {ev.registrationOpen ? 'OPEN' : 'CLOSED'}
                        </small>
                      </div>
                    </button>
                  ))}
                </div>
              </aside>
            )}

            <div className="admin-event-main">
              {selectedEvent ? (
                <EventEditorPanel
                  event={selectedEvent}
                  role={user.role}
                  onUpdated={handleEventUpdated}
                  onDeleted={isSuperAdmin ? handleEventDeleted : undefined}
                />
              ) : (
                <div className="admin-card">
                  <p className="admin-muted">
                    {isSuperAdmin
                      ? 'No events found. Add an event from the sidebar.'
                      : 'No event is currently assigned to your coordinator account. Please contact the Super Admin.'}
                  </p>
                </div>
              )}
            </div>
          </div>
          </>
        )}

        {activeTab === 'users' && isSuperAdmin && (
          <SuperAdminUsersPanel currentUser={user} events={events} />
        )}

        {activeTab === 'settings' && isSuperAdmin && (
          <SuperAdminSettingsPanel onSettingsChanged={refreshPublicData} />
        )}

        {activeTab === 'security' && (
          <section className="admin-card admin-security-card">
            <div className="admin-security-header">
              <ShieldCheck size={24} />
              <div>
                <span className="eyebrow">ACCOUNT SECURITY</span>
                <h3>Change Your Password</h3>
              </div>
            </div>

            {passMsg && (
              <div
                className={`admin-alert ${passMsg.type === 'success' ? 'admin-alert-success' : 'admin-alert-error'}`}
                role="alert"
              >
                <CheckCircle2 size={16} />
                <span>{passMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleChangePassword} className="admin-password-form">
              <div className="admin-field">
                <label htmlFor="sec-current-pw">Current Password</label>
                <input
                  id="sec-current-pw"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div className="admin-field">
                <label htmlFor="sec-new-pw">New Password (min 8 chars, include letters &amp; numbers/symbols)</label>
                <input
                  id="sec-new-pw"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <div className="admin-field">
                <label htmlFor="sec-confirm-pw">Confirm New Password</label>
                <input
                  id="sec-confirm-pw"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
              <button type="submit" className="button button-primary" disabled={changingPass}>
                <KeyRound size={16} /> {changingPass ? 'Updating Password...' : 'Update Password'}
              </button>
            </form>
          </section>
        )}
      </div>
    </div>
  )
}
