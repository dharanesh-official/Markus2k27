import type { SymposiumSchedule } from '../types/site'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
]

const WEEKDAYS = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
]

export interface FormattedSymposiumSchedule {
  dateTitle: string
  dateUpper: string
  weekday: string
  weekdayUpper: string
  timeFormatted: string
  hasExplicitTime: boolean
  year: number
  targetTimestamp: number
}

export function formatSymposiumSchedule(schedule?: SymposiumSchedule): FormattedSymposiumSchedule {
  const dateStr = schedule?.date && /^\d{4}-\d{2}-\d{2}$/.test(schedule.date) ? schedule.date : '2027-01-11'
  const timeStr = schedule?.time && /^([01]\d|2[0-3]):[0-5]\d$/.test(schedule.time) ? schedule.time : '00:00'
  const targetIso = schedule?.targetIso || `${dateStr}T${timeStr}:00+05:30`

  const [y, m, d] = dateStr.split('-').map(Number)
  const utcDate = new Date(Date.UTC(y, m - 1, d))
  const monthName = MONTHS[utcDate.getUTCMonth()] || 'January'
  const dayNum = utcDate.getUTCDate()
  const year = utcDate.getUTCFullYear()
  const weekday = WEEKDAYS[utcDate.getUTCDay()] || 'Monday'

  const [hour24, minute] = timeStr.split(':').map(Number)
  const period = hour24 >= 12 ? 'PM' : 'AM'
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12
  const timeFormatted = `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${period}`

  const parsedTarget = Date.parse(targetIso)
  const targetTimestamp = Number.isNaN(parsedTarget)
    ? new Date(`${dateStr}T${timeStr}:00+05:30`).getTime()
    : parsedTarget

  return {
    dateTitle: `${dayNum} ${monthName} ${year}`,
    dateUpper: `${dayNum} ${monthName.toUpperCase()} ${year}`,
    weekday,
    weekdayUpper: weekday.toUpperCase(),
    timeFormatted,
    hasExplicitTime: timeStr !== '00:00',
    year,
    targetTimestamp
  }
}
