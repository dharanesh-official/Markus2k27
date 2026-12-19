import { useEffect, useState, type FormEvent } from 'react'
import { Eye, EyeOff, Lock, Mail, ShieldCheck, ArrowLeft } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../../api/client'
import type { UserRole } from '../../types/site'

interface Props {
  portalMode?: 'admin' | 'coordinator'
}

function getDashboardRoute(role: UserRole): string {
  return role === 'coordinator' ? '/eve/dashboard' : '/se/log/admin/dashboard'
}

export default function AdminLogin({ portalMode = 'admin' }: Props) {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    api
      .fetchMe()
      .then((res) => {
        if (!mounted) return
        const matchesPortal =
          (portalMode === 'admin' && res.user.role === 'super_admin') ||
          (portalMode === 'coordinator' && res.user.role === 'coordinator')

        if (matchesPortal) {
          navigate(getDashboardRoute(res.user.role), { replace: true })
        } else {
          setError(
            portalMode === 'admin'
              ? 'Access denied. Event Coordinators cannot access the Admin URL.'
              : 'Access denied. Please use the Super Admin login URL.'
          )
          setCheckingSession(false)
        }
      })
      .catch(() => {
        if (mounted) setCheckingSession(false)
      })
    return () => {
      mounted = false
    }
  }, [navigate, portalMode])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const res = await api.login(email.trim(), password, portalMode)
      navigate(getDashboardRoute(res.user.role), { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please check your credentials.')
    } finally {
      setSubmitting(false)
    }
  }

  if (checkingSession) {
    return (
      <main className="admin-auth-screen">
        <div className="admin-auth-card">
          <p className="admin-muted">Verifying session...</p>
        </div>
      </main>
    )
  }

  const isCoordinatorPortal = portalMode === 'coordinator'

  return (
    <main className="admin-auth-screen">
      <div className="admin-auth-card">
        <div className="admin-auth-brand">
          <span className="admin-auth-badge">
            <ShieldCheck size={16} aria-hidden="true" />
            {isCoordinatorPortal ? 'COORDINATOR ACCESS' : 'RESTRICTED ACCESS'}
          </span>
          <h1>MARKUS <span>2K27</span></h1>
          <p>{isCoordinatorPortal ? 'Event Coordinator Management Portal' : 'Symposium Super Admin Portal'}</p>
        </div>

        {error && (
          <div className="admin-alert admin-alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="admin-auth-form" noValidate>
          <div className="admin-field">
            <label htmlFor="admin-email">Email Address</label>
            <div className="admin-input-wrap">
              <Mail size={16} className="admin-input-icon" aria-hidden="true" />
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={isCoordinatorPortal ? 'Enter your coordinator email' : 'Enter your admin email'}
              />
            </div>
          </div>

          <div className="admin-field">
            <label htmlFor="admin-password">Password</label>
            <div className="admin-input-wrap">
              <Lock size={16} className="admin-input-icon" aria-hidden="true" />
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
              <button
                type="button"
                className="admin-eye-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button type="submit" className="button button-primary admin-submit-btn" disabled={submitting}>
            {submitting
              ? 'Signing in...'
              : isCoordinatorPortal
                ? 'Sign In to Coordinator Panel'
                : 'Sign In to Admin Panel'}
          </button>
        </form>

        <div className="admin-auth-footer">
          <Link to="/" className="admin-back-public">
            <ArrowLeft size={14} /> Return to Public Website
          </Link>
        </div>
      </div>
    </main>
  )
}
