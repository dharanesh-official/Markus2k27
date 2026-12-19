import { useEffect, useState, type FormEvent } from 'react'
import { AlertTriangle, CheckCircle2, ExternalLink, Lock, Save, Trash2 } from 'lucide-react'
import { api } from '../../api/client'
import {
  EVENT_PLACEHOLDERS,
  type AdminEvent,
  type EventAccent,
  type ParticipationType,
  type UserRole
} from '../../types/site'

const COORDINATOR_REOPEN_MESSAGE =
  'You do not have permission to reopen event registration. Please contact the Super Admin.'

interface Props {
  event: AdminEvent
  role: UserRole
  onUpdated: (updated: AdminEvent) => void
  onDeleted?: (slug: string) => void
}

export default function EventEditorPanel({ event, role, onUpdated, onDeleted }: Props) {
  const isSuperAdmin = role === 'super_admin'

  const [title, setTitle] = useState(event.title)
  const [intro, setIntro] = useState(event.intro)
  const [accent, setAccent] = useState<EventAccent>(event.accent)
  const [icon, setIcon] = useState(event.icon)
  const [visualLabel, setVisualLabel] = useState(event.visualLabel)
  const [order, setOrder] = useState(event.order)
  const [staffText, setStaffText] = useState(event.coordinators.staff.join('\n'))
  const [studentsText, setStudentsText] = useState(event.coordinators.students.join('\n'))

  // Registration state
  const [googleFormUrl, setGoogleFormUrl] = useState(event.googleFormUrl)
  const [registrationOpen, setRegistrationOpen] = useState(event.registrationOpen)
  const [closingDate, setClosingDate] = useState(event.closingDate || '')
  const [paymentInstructions, setPaymentInstructions] = useState(event.paymentInstructions || '')

  // 4 Content Sections
  const [overview, setOverview] = useState(event.content.about.overview)
  const [description, setDescription] = useState(event.content.about.description)
  const [importantInfo, setImportantInfo] = useState(event.content.about.importantInfo)

  const [guidelines, setGuidelines] = useState(event.content.rules.guidelines)
  const [rulesText, setRulesText] = useState((event.content.rules.rulesList || []).join('\n'))
  const [participationInstructions, setParticipationInstructions] = useState(
    event.content.rules.participationInstructions
  )

  const [eligibilityCriteria, setEligibilityCriteria] = useState(event.content.eligibility.criteria)
  const [participationType, setParticipationType] = useState<ParticipationType>(
    event.content.eligibility.participationType
  )
  const [maxTeamSize, setMaxTeamSize] = useState<string>(
    event.content.eligibility.maxTeamSize ? String(event.content.eligibility.maxTeamSize) : ''
  )
  const [otherRequirements, setOtherRequirements] = useState(event.content.eligibility.otherRequirements)

  const [numberOfRounds, setNumberOfRounds] = useState<string>(
    event.content.rounds.numberOfRounds ? String(event.content.rounds.numberOfRounds) : ''
  )
  const [roundDescriptions, setRoundDescriptions] = useState(event.content.rounds.roundDescriptions)
  const [judgingCriteria, setJudgingCriteria] = useState(event.content.rounds.judgingCriteria)
  const [evaluationProcedures, setEvaluationProcedures] = useState(event.content.rounds.evaluationProcedures)
  const [scoringDetails, setScoringDetails] = useState(event.content.rounds.scoringDetails)

  const [saving, setSaving] = useState(false)
  const [togglingReg, setTogglingReg] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    setTitle(event.title)
    setIntro(event.intro)
    setAccent(event.accent)
    setIcon(event.icon)
    setVisualLabel(event.visualLabel)
    setOrder(event.order)
    setStaffText(event.coordinators.staff.join('\n'))
    setStudentsText(event.coordinators.students.join('\n'))

    setGoogleFormUrl(event.googleFormUrl)
    setRegistrationOpen(event.registrationOpen)
    setClosingDate(event.closingDate || '')
    setPaymentInstructions(event.paymentInstructions || '')

    setOverview(event.content.about.overview)
    setDescription(event.content.about.description)
    setImportantInfo(event.content.about.importantInfo)

    setGuidelines(event.content.rules.guidelines)
    setRulesText((event.content.rules.rulesList || []).join('\n'))
    setParticipationInstructions(event.content.rules.participationInstructions)

    setEligibilityCriteria(event.content.eligibility.criteria)
    setParticipationType(event.content.eligibility.participationType)
    setMaxTeamSize(event.content.eligibility.maxTeamSize ? String(event.content.eligibility.maxTeamSize) : '')
    setOtherRequirements(event.content.eligibility.otherRequirements)

    setNumberOfRounds(event.content.rounds.numberOfRounds ? String(event.content.rounds.numberOfRounds) : '')
    setRoundDescriptions(event.content.rounds.roundDescriptions)
    setJudgingCriteria(event.content.rounds.judgingCriteria)
    setEvaluationProcedures(event.content.rounds.evaluationProcedures)
    setScoringDetails(event.content.rounds.scoringDetails)

    setStatusMsg(null)
  }, [event])

  const handleToggleRegistration = async (targetState: boolean) => {
    setStatusMsg(null)

    if (!isSuperAdmin && targetState === true) {
      setStatusMsg({ type: 'error', text: COORDINATOR_REOPEN_MESSAGE })
      return
    }

    setTogglingReg(true)
    try {
      const res = await api.updateEventRegistration(event.slug, {
        registrationOpen: targetState,
        googleFormUrl: googleFormUrl.trim(),
        closingDate: closingDate.trim() || null,
        paymentInstructions: paymentInstructions.trim() || null
      })
      setRegistrationOpen(res.event.registrationOpen)
      onUpdated(res.event)
      setStatusMsg({
        type: 'success',
        text: res.event.registrationOpen
          ? `Registration is now OPEN for ${res.event.title}.`
          : `Registration is now CLOSED for ${res.event.title}.`
      })
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not update registration status.'
      })
    } finally {
      setTogglingReg(false)
    }
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    setStatusMsg(null)
    setSaving(true)

    try {
      const parsedMaxTeam = maxTeamSize.trim() ? Number(maxTeamSize.trim()) : null
      const parsedRounds = numberOfRounds.trim() ? Number(numberOfRounds.trim()) : null

      const payload: Record<string, unknown> = {
        title: title.trim(),
        intro: intro.trim(),
        googleFormUrl: googleFormUrl.trim(),
        closingDate: closingDate.trim() || null,
        paymentInstructions: paymentInstructions.trim() || null,
        content: {
          about: {
            overview: overview.trim(),
            description: description.trim(),
            importantInfo: importantInfo.trim()
          },
          rules: {
            guidelines: guidelines.trim(),
            rulesList: rulesText
              .split('\n')
              .map((line) => line.trim())
              .filter(Boolean),
            participationInstructions: participationInstructions.trim()
          },
          eligibility: {
            criteria: eligibilityCriteria.trim(),
            participationType,
            maxTeamSize: parsedMaxTeam,
            otherRequirements: otherRequirements.trim()
          },
          rounds: {
            numberOfRounds: parsedRounds,
            roundDescriptions: roundDescriptions.trim(),
            judgingCriteria: judgingCriteria.trim(),
            evaluationProcedures: evaluationProcedures.trim(),
            scoringDetails: scoringDetails.trim()
          }
        }
      }

      if (isSuperAdmin) {
        payload.accent = accent
        payload.icon = icon.trim()
        payload.visualLabel = visualLabel.trim()
        payload.order = Number(order) || 0
        payload.coordinators = {
          staff: staffText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
          students: studentsText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)
        }
      }

      const res = await api.updateAdminEvent(event.slug, payload)
      onUpdated(res.event)
      setStatusMsg({ type: 'success', text: `Saved updates for ${res.event.title}.` })
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save event changes.'
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!isSuperAdmin || !onDeleted) return
    if (!window.confirm(`Delete event "${event.title}"? This cannot be undone.`)) return

    setDeleting(true)
    setStatusMsg(null)
    try {
      await api.deleteAdminEvent(event.slug)
      onDeleted(event.slug)
    } catch (err) {
      setStatusMsg({ type: 'error', text: err instanceof Error ? err.message : 'Failed to delete event.' })
      setDeleting(false)
    }
  }

  return (
    <div className="admin-editor-panel">
      <div className="admin-editor-header">
        <div>
          <span className="eyebrow">EVENT MANAGEMENT · /{event.slug}</span>
          <h2>{event.title}</h2>
        </div>
        <div className="admin-editor-header-actions">
          <a
            href={`/events/${event.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="admin-btn-outline"
          >
            Preview Public Page <ExternalLink size={14} />
          </a>
          {isSuperAdmin && onDeleted && (
            <button
              type="button"
              className="admin-btn-danger-outline"
              onClick={handleDelete}
              disabled={deleting}
            >
              <Trash2 size={14} /> {deleting ? 'Deleting...' : 'Delete Event'}
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div
          className={`admin-alert ${statusMsg.type === 'success' ? 'admin-alert-success' : 'admin-alert-error'}`}
          role="alert"
        >
          {statusMsg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Registration Control Card */}
      <section className="admin-card admin-reg-control-card">
        <div className="admin-reg-control-top">
          <div>
            <span className="eyebrow">REGISTRATION CONTROL</span>
            <h3>Registration Status &amp; Google Forms Link</h3>
            <p className="admin-muted">
              Current Status:{' '}
              <strong className={registrationOpen ? 'status-text-open' : 'status-text-closed'}>
                {registrationOpen ? 'OPEN (Accepting Registrations)' : 'REGISTRATION CLOSED'}
              </strong>
            </p>
          </div>
          <div className="admin-reg-toggle-actions">
            {isSuperAdmin ? (
              <button
                type="button"
                disabled={togglingReg}
                onClick={() => handleToggleRegistration(!registrationOpen)}
                className={`admin-toggle-btn ${registrationOpen ? 'toggle-is-open' : 'toggle-is-closed'}`}
              >
                {togglingReg
                  ? 'Updating...'
                  : registrationOpen
                    ? 'Turn Registration OFF'
                    : 'Turn Registration ON'}
              </button>
            ) : registrationOpen ? (
              <button
                type="button"
                disabled={togglingReg}
                onClick={() => handleToggleRegistration(false)}
                className="admin-toggle-btn toggle-is-open"
              >
                {togglingReg ? 'Closing...' : 'Close Registration (Turn OFF)'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleToggleRegistration(true)}
                className="admin-toggle-btn toggle-locked"
                title={COORDINATOR_REOPEN_MESSAGE}
              >
                <Lock size={14} /> Turn Registration ON
              </button>
            )}
          </div>
        </div>

        <div className="admin-form-grid-2">
          <div className="admin-field">
            <label htmlFor={`form-url-${event.slug}`}>Google Forms Registration URL</label>
            <input
              id={`form-url-${event.slug}`}
              type="url"
              value={googleFormUrl}
              onChange={(e) => setGoogleFormUrl(e.target.value)}
              placeholder="https://docs.google.com/forms/d/e/..."
            />
          </div>
          <div className="admin-field">
            <label htmlFor={`closing-date-${event.slug}`}>Closing Date (Optional)</label>
            <input
              id={`closing-date-${event.slug}`}
              type="text"
              value={closingDate}
              onChange={(e) => setClosingDate(e.target.value)}
              placeholder="e.g., 9 January 2027"
            />
          </div>
        </div>
        <div className="admin-field">
          <label htmlFor={`payment-note-${event.slug}`}>Registration / Payment Instructions (Optional)</label>
          <input
            id={`payment-note-${event.slug}`}
            type="text"
            value={paymentInstructions}
            onChange={(e) => setPaymentInstructions(e.target.value)}
            placeholder="Any official registration instructions displayed on the registration page"
          />
        </div>
      </section>

      <form onSubmit={handleSave} className="admin-event-form">
        {/* Basic Event Info */}
        <section className="admin-card">
          <span className="eyebrow">GENERAL DETAILS</span>
          <h3>Event Header &amp; Summary</h3>
          <div className="admin-form-grid-2">
            <div className="admin-field">
              <label htmlFor={`title-${event.slug}`}>Event Title</label>
              <input
                id={`title-${event.slug}`}
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            {isSuperAdmin && (
              <div className="admin-form-grid-3">
                <div className="admin-field">
                  <label htmlFor={`icon-${event.slug}`}>Number / Badge</label>
                  <input
                    id={`icon-${event.slug}`}
                    type="text"
                    value={icon}
                    onChange={(e) => setIcon(e.target.value)}
                    maxLength={10}
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor={`accent-${event.slug}`}>Accent Color</label>
                  <select
                    id={`accent-${event.slug}`}
                    value={accent}
                    onChange={(e) => setAccent(e.target.value as EventAccent)}
                  >
                    <option value="coral">Coral</option>
                    <option value="teal">Teal</option>
                    <option value="purple">Purple</option>
                    <option value="amber">Amber</option>
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor={`order-${event.slug}`}>Display Order</label>
                  <input
                    id={`order-${event.slug}`}
                    type="number"
                    min={0}
                    value={order}
                    onChange={(e) => setOrder(Number(e.target.value))}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="admin-field">
            <label htmlFor={`intro-${event.slug}`}>Hero Summary / Intro Line</label>
            <textarea
              id={`intro-${event.slug}`}
              rows={2}
              value={intro}
              onChange={(e) => setIntro(e.target.value)}
            />
          </div>

          {isSuperAdmin && (
            <>
              <div className="admin-field">
                <label htmlFor={`visual-${event.slug}`}>Visual Label</label>
                <input
                  id={`visual-${event.slug}`}
                  type="text"
                  value={visualLabel}
                  onChange={(e) => setVisualLabel(e.target.value)}
                  placeholder="e.g., IDEAS / RESEARCH"
                />
              </div>
              <div className="admin-form-grid-2">
                <div className="admin-field">
                  <label htmlFor={`staff-${event.slug}`}>Staff Coordinators (One per line)</label>
                  <textarea
                    id={`staff-${event.slug}`}
                    rows={4}
                    value={staffText}
                    onChange={(e) => setStaffText(e.target.value)}
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor={`students-${event.slug}`}>Student Coordinators (One per line)</label>
                  <textarea
                    id={`students-${event.slug}`}
                    rows={4}
                    value={studentsText}
                    onChange={(e) => setStudentsText(e.target.value)}
                  />
                </div>
              </div>
            </>
          )}
        </section>

        {/* 1. ABOUT THE EVENT */}
        <section className="admin-card">
          <span className="eyebrow">SECTION 01</span>
          <h3>ABOUT THE EVENT</h3>
          <p className="admin-placeholder-hint">
            Default placeholder when empty: &ldquo;{EVENT_PLACEHOLDERS.about}&rdquo;
          </p>
          <div className="admin-field">
            <label htmlFor={`overview-${event.slug}`}>Event Overview</label>
            <textarea
              id={`overview-${event.slug}`}
              rows={2}
              value={overview}
              onChange={(e) => setOverview(e.target.value)}
              placeholder="Brief overview of the event..."
            />
          </div>
          <div className="admin-field">
            <label htmlFor={`desc-${event.slug}`}>Description of the Event</label>
            <textarea
              id={`desc-${event.slug}`}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detailed description of what participants will do..."
            />
          </div>
          <div className="admin-field">
            <label htmlFor={`imp-info-${event.slug}`}>Important Event Information</label>
            <textarea
              id={`imp-info-${event.slug}`}
              rows={2}
              value={importantInfo}
              onChange={(e) => setImportantInfo(e.target.value)}
              placeholder="Timings, reporting instructions, or key highlights..."
            />
          </div>
        </section>

        {/* 2. RULES & REGULATIONS */}
        <section className="admin-card">
          <span className="eyebrow">SECTION 02</span>
          <h3>RULES &amp; REGULATIONS</h3>
          <p className="admin-placeholder-hint">
            Default placeholder when empty: &ldquo;{EVENT_PLACEHOLDERS.rules}&rdquo;
          </p>
          <div className="admin-field">
            <label htmlFor={`guidelines-${event.slug}`}>Official Guidelines</label>
            <textarea
              id={`guidelines-${event.slug}`}
              rows={3}
              value={guidelines}
              onChange={(e) => setGuidelines(e.target.value)}
              placeholder="General official guidelines..."
            />
          </div>
          <div className="admin-field">
            <label htmlFor={`rules-list-${event.slug}`}>Rules &amp; Regulations (One rule per line)</label>
            <textarea
              id={`rules-list-${event.slug}`}
              rows={5}
              value={rulesText}
              onChange={(e) => setRulesText(e.target.value)}
              placeholder="Enter each rule on a new line..."
            />
          </div>
          <div className="admin-field">
            <label htmlFor={`part-inst-${event.slug}`}>Participation Instructions</label>
            <textarea
              id={`part-inst-${event.slug}`}
              rows={2}
              value={participationInstructions}
              onChange={(e) => setParticipationInstructions(e.target.value)}
              placeholder="What participants need to bring or follow..."
            />
          </div>
        </section>

        {/* 3. WHO CAN PARTICIPATE? */}
        <section className="admin-card">
          <span className="eyebrow">SECTION 03</span>
          <h3>WHO CAN PARTICIPATE?</h3>
          <p className="admin-placeholder-hint">
            Default placeholder when empty: &ldquo;{EVENT_PLACEHOLDERS.eligibility}&rdquo;
          </p>
          <div className="admin-form-grid-2">
            <div className="admin-field">
              <label htmlFor={`part-type-${event.slug}`}>Individual or Team Participation</label>
              <select
                id={`part-type-${event.slug}`}
                value={participationType}
                onChange={(e) => setParticipationType(e.target.value as ParticipationType)}
              >
                <option value="">Not confirmed yet</option>
                <option value="Individual">Individual</option>
                <option value="Team">Team</option>
                <option value="Individual or Team">Individual or Team</option>
              </select>
            </div>
            <div className="admin-field">
              <label htmlFor={`team-size-${event.slug}`}>Maximum Team Size</label>
              <input
                id={`team-size-${event.slug}`}
                type="number"
                min={1}
                max={50}
                value={maxTeamSize}
                onChange={(e) => setMaxTeamSize(e.target.value)}
                placeholder="e.g., 2 or 4"
              />
            </div>
          </div>
          <div className="admin-field">
            <label htmlFor={`eligibility-${event.slug}`}>Eligibility Criteria</label>
            <textarea
              id={`eligibility-${event.slug}`}
              rows={3}
              value={eligibilityCriteria}
              onChange={(e) => setEligibilityCriteria(e.target.value)}
              placeholder="Who is eligible to participate (e.g., UG/PG students, valid college ID)..."
            />
          </div>
          <div className="admin-field">
            <label htmlFor={`other-req-${event.slug}`}>Other Participation Requirements</label>
            <textarea
              id={`other-req-${event.slug}`}
              rows={2}
              value={otherRequirements}
              onChange={(e) => setOtherRequirements(e.target.value)}
              placeholder="Laptop, software, prerequisites, etc."
            />
          </div>
        </section>

        {/* 4. ROUNDS & EVALUATION */}
        <section className="admin-card">
          <span className="eyebrow">SECTION 04</span>
          <h3>ROUNDS &amp; EVALUATION</h3>
          <p className="admin-placeholder-hint">
            Default placeholder when empty: &ldquo;{EVENT_PLACEHOLDERS.rounds}&rdquo;
          </p>
          <div className="admin-field admin-field-short">
            <label htmlFor={`num-rounds-${event.slug}`}>Number of Rounds</label>
            <input
              id={`num-rounds-${event.slug}`}
              type="number"
              min={1}
              max={20}
              value={numberOfRounds}
              onChange={(e) => setNumberOfRounds(e.target.value)}
              placeholder="e.g., 2"
            />
          </div>
          <div className="admin-field">
            <label htmlFor={`round-desc-${event.slug}`}>Round Descriptions</label>
            <textarea
              id={`round-desc-${event.slug}`}
              rows={4}
              value={roundDescriptions}
              onChange={(e) => setRoundDescriptions(e.target.value)}
              placeholder="Describe Round 1, Round 2, etc."
            />
          </div>
          <div className="admin-field">
            <label htmlFor={`judging-${event.slug}`}>Judging Criteria</label>
            <textarea
              id={`judging-${event.slug}`}
              rows={3}
              value={judgingCriteria}
              onChange={(e) => setJudgingCriteria(e.target.value)}
              placeholder="Criteria judges will evaluate..."
            />
          </div>
          <div className="admin-form-grid-2">
            <div className="admin-field">
              <label htmlFor={`eval-proc-${event.slug}`}>Evaluation Procedures</label>
              <textarea
                id={`eval-proc-${event.slug}`}
                rows={3}
                value={evaluationProcedures}
                onChange={(e) => setEvaluationProcedures(e.target.value)}
                placeholder="How entries are shortlisted and evaluated..."
              />
            </div>
            <div className="admin-field">
              <label htmlFor={`scoring-${event.slug}`}>Scoring Details</label>
              <textarea
                id={`scoring-${event.slug}`}
                rows={3}
                value={scoringDetails}
                onChange={(e) => setScoringDetails(e.target.value)}
                placeholder="Point breakdown or tie-breaker details..."
              />
            </div>
          </div>
        </section>

        <div className="admin-sticky-save">
          <button type="submit" className="button button-primary" disabled={saving}>
            <Save size={16} /> {saving ? 'Saving Changes...' : `Save ${event.title} Changes`}
          </button>
        </div>
      </form>
    </div>
  )
}
