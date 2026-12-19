import { useEffect, useState, type FormEvent } from 'react'
import { CheckCircle2, KeyRound, Plus, Shield, Trash2, UserCheck, UserX } from 'lucide-react'
import { api } from '../../api/client'
import type { AdminEvent, AdminUserRecord, AuthUser } from '../../types/site'

interface Props {
  currentUser: AuthUser
  events: AdminEvent[]
}

export default function SuperAdminUsersPanel({ currentUser, events }: Props) {
  const [users, setUsers] = useState<AdminUserRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // New user form
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'coordinator' | 'super_admin'>('coordinator')
  const [assignedEventSlug, setAssignedEventSlug] = useState(events[0]?.slug || '')
  const [creating, setCreating] = useState(false)

  // Reset password target
  const [resetTargetId, setResetTargetId] = useState<string | null>(null)
  const [resetPasswordVal, setResetPasswordVal] = useState('')

  const loadUsers = async () => {
    setLoading(true)
    try {
      const res = await api.fetchAdminUsers()
      setUsers(res.users)
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Failed to load accounts.' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadUsers()
  }, [])

  useEffect(() => {
    if (!assignedEventSlug && events.length > 0) {
      setAssignedEventSlug(events[0].slug)
    }
  }, [events, assignedEventSlug])

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault()
    setFeedback(null)
    setCreating(true)
    try {
      const res = await api.createAdminUser({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        assignedEventSlug: role === 'coordinator' ? assignedEventSlug : null,
        isActive: true
      })
      setUsers((prev) => [...prev, res.user])
      setName('')
      setEmail('')
      setPassword('')
      setFeedback({ type: 'success', text: `Created account for ${res.user.name} (${res.user.email}).` })
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Failed to create account.' })
    } finally {
      setCreating(false)
    }
  }

  const handleUpdateUser = async (id: string, patch: Record<string, unknown>, successText: string) => {
    setFeedback(null)
    try {
      const res = await api.updateAdminUser(id, patch)
      setUsers((prev) => prev.map((u) => (u.id === id ? res.user : u)))
      setFeedback({ type: 'success', text: successText })
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Failed to update account.' })
    }
  }

  const handleResetPassword = async (id: string) => {
    if (!resetPasswordVal || resetPasswordVal.length < 8) {
      setFeedback({ type: 'error', text: 'New password must be at least 8 characters.' })
      return
    }
    await handleUpdateUser(id, { password: resetPasswordVal }, 'Account password reset successfully.')
    setResetTargetId(null)
    setResetPasswordVal('')
  }

  const handleDeleteUser = async (user: AdminUserRecord) => {
    if (!window.confirm(`Delete account for ${user.name} (${user.email})?`)) return
    setFeedback(null)
    try {
      await api.deleteAdminUser(user.id)
      setUsers((prev) => prev.filter((u) => u.id !== user.id))
      setFeedback({ type: 'success', text: `Deleted account ${user.email}.` })
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Failed to delete account.' })
    }
  }

  const eventTitleMap = new Map(events.map((e) => [e.slug, e.title]))

  return (
    <div className="admin-users-panel">
      {feedback && (
        <div
          className={`admin-alert ${feedback.type === 'success' ? 'admin-alert-success' : 'admin-alert-error'}`}
          role="alert"
        >
          <CheckCircle2 size={16} />
          <span>{feedback.text}</span>
        </div>
      )}

      <section className="admin-card">
        <span className="eyebrow">CREATE ACCOUNT</span>
        <h3>Add Event Coordinator or Admin</h3>
        <form onSubmit={handleCreateUser} className="admin-create-user-form">
          <div className="admin-form-grid-2">
            <div className="admin-field">
              <label htmlFor="new-user-name">Full Name</label>
              <input
                id="new-user-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Coordinator Name"
              />
            </div>
            <div className="admin-field">
              <label htmlFor="new-user-email">Login Email</label>
              <input
                id="new-user-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="coordinator@domain.com"
              />
            </div>
          </div>

          <div className="admin-form-grid-3">
            <div className="admin-field">
              <label htmlFor="new-user-pass">Password (min 8 chars)</label>
              <input
                id="new-user-pass"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Assign initial password"
              />
            </div>
            <div className="admin-field">
              <label htmlFor="new-user-role">Role</label>
              <select
                id="new-user-role"
                value={role}
                onChange={(e) => setRole(e.target.value as 'coordinator' | 'super_admin')}
              >
                <option value="coordinator">Event Coordinator</option>
                <option value="super_admin">Super Admin</option>
              </select>
            </div>
            {role === 'coordinator' && (
              <div className="admin-field">
                <label htmlFor="new-user-event">Assigned Event</label>
                <select
                  id="new-user-event"
                  value={assignedEventSlug}
                  onChange={(e) => setAssignedEventSlug(e.target.value)}
                  required
                >
                  {events.map((ev) => (
                    <option key={ev.slug} value={ev.slug}>
                      {ev.icon} — {ev.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <button type="submit" className="button button-primary" disabled={creating}>
            <Plus size={16} /> {creating ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>
      </section>

      <section className="admin-card">
        <span className="eyebrow">ACCESS MANAGEMENT</span>
        <h3>Existing Admin &amp; Coordinator Accounts</h3>

        {loading ? (
          <p className="admin-muted">Loading accounts...</p>
        ) : (
          <div className="admin-users-list">
            {users.map((u) => {
              const isSelf = u.id === currentUser.id
              return (
                <div className={`admin-user-row ${!u.isActive ? 'admin-user-inactive' : ''}`} key={u.id}>
                  <div className="admin-user-info">
                    <div className="admin-user-title-line">
                      <strong>{u.name}</strong>
                      <span className={`admin-role-pill ${u.role === 'super_admin' ? 'pill-super' : 'pill-coord'}`}>
                        <Shield size={12} />
                        {u.role === 'super_admin' ? 'Super Admin' : 'Coordinator'}
                      </span>
                      <span className={`admin-status-pill ${u.isActive ? 'pill-active' : 'pill-disabled'}`}>
                        {u.isActive ? 'Active' : 'Deactivated'}
                      </span>
                    </div>
                    <div className="admin-user-meta">
                      <span>{u.email}</span>
                      {u.role === 'coordinator' && (
                        <span>
                          Assigned:{' '}
                          <b>
                            {u.assignedEventSlug
                              ? eventTitleMap.get(u.assignedEventSlug) || u.assignedEventSlug
                              : 'Unassigned'}
                          </b>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="admin-user-actions">
                    {u.role === 'coordinator' && (
                      <select
                        aria-label={`Assigned event for ${u.name}`}
                        value={u.assignedEventSlug || ''}
                        onChange={(e) =>
                          handleUpdateUser(
                            u.id,
                            { assignedEventSlug: e.target.value },
                            `Updated assigned event for ${u.name}.`
                          )
                        }
                      >
                        <option value="" disabled>
                          Select Event
                        </option>
                        {events.map((ev) => (
                          <option key={ev.slug} value={ev.slug}>
                            {ev.title}
                          </option>
                        ))}
                      </select>
                    )}

                    {!isSelf && (
                      <button
                        type="button"
                        className="admin-btn-outline"
                        onClick={() =>
                          handleUpdateUser(
                            u.id,
                            { isActive: !u.isActive },
                            `${u.name} has been ${u.isActive ? 'deactivated' : 'activated'}.`
                          )
                        }
                      >
                        {u.isActive ? <UserX size={14} /> : <UserCheck size={14} />}
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    )}

                    <button
                      type="button"
                      className="admin-btn-outline"
                      onClick={() => {
                        setResetTargetId(resetTargetId === u.id ? null : u.id)
                        setResetPasswordVal('')
                      }}
                    >
                      <KeyRound size={14} /> Reset Password
                    </button>

                    {!isSelf && (
                      <button
                        type="button"
                        className="admin-btn-danger-outline"
                        onClick={() => handleDeleteUser(u)}
                        aria-label={`Delete ${u.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>

                  {resetTargetId === u.id && (
                    <div className="admin-reset-row">
                      <input
                        type="password"
                        minLength={8}
                        value={resetPasswordVal}
                        onChange={(e) => setResetPasswordVal(e.target.value)}
                        placeholder="Enter new password (min 8 chars)"
                      />
                      <button
                        type="button"
                        className="button button-primary"
                        onClick={() => handleResetPassword(u.id)}
                      >
                        Save New Password
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
