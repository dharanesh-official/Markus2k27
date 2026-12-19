export type EventAccent = 'coral' | 'teal' | 'purple' | 'amber'
export type ParticipationType = '' | 'Individual' | 'Team' | 'Individual or Team'
export type ContactAccent = 'teal' | 'terracotta' | 'purple'
export type UserRole = 'super_admin' | 'coordinator'

export interface CoordinatorGroup {
  staff: string[]
  students: string[]
}

export interface EventContent {
  about: {
    overview: string
    description: string
    importantInfo: string
  }
  rules: {
    guidelines: string
    rulesList: string[]
    participationInstructions: string
  }
  eligibility: {
    criteria: string
    participationType: ParticipationType
    maxTeamSize: number | null
    otherRequirements: string
  }
  rounds: {
    numberOfRounds: number | null
    roundDescriptions: string
    judgingCriteria: string
    evaluationProcedures: string
    scoringDetails: string
  }
}

export interface PublicEvent {
  slug: string
  title: string
  accent: EventAccent
  icon: string
  visualLabel: string
  order: number
  intro: string
  coordinators: CoordinatorGroup
  registrationOpen: boolean
  googleFormUrl: string
  closingDate: string | null
  paymentInstructions: string | null
  content: EventContent
}

export interface AdminEvent extends PublicEvent {
  id: string
  updatedAt?: string
}

export interface ContactPerson {
  _id?: string
  name: string
  role: string
  phoneDisplay: string
  phoneHref: string
  email?: string
  accent: ContactAccent
}

export interface DepartmentContact {
  email: string
  phone: string
  address: string
  note: string
}

export interface SocialLinks {
  instagram: string
  linkedin: string
}

export interface SymposiumSchedule {
  date: string
  time: string
  targetIso: string
}

export interface PublicSiteSettings {
  symposiumSchedule: SymposiumSchedule
  contacts: ContactPerson[]
  departmentContact: DepartmentContact
  socialLinks: SocialLinks
  mascotUrl: string | null
  hasCustomMascot: boolean
}

export interface AdminSiteSettings extends PublicSiteSettings {
  mascotFilename: string | null
  mascotUpdatedAt: string | null
}

export interface AuthUser {
  id: string
  name: string
  email: string
  role: UserRole
  assignedEventSlug: string | null
  mustChangePassword: boolean
  isActive?: boolean
}

export interface AdminUserRecord {
  id: string
  name: string
  email: string
  role: UserRole
  assignedEventSlug: string | null
  isActive: boolean
  mustChangePassword: boolean
  lastLoginAt: string | null
  createdAt: string
}

export const EVENT_PLACEHOLDERS = {
  about: 'Event overview and description will be updated after confirmation from the event coordinators.',
  rules: 'Official guidelines and rules will be displayed after confirmation from the event coordinators.',
  eligibility: 'Eligibility, individual or team participation, and team size have not been confirmed.',
  rounds: 'Rounds, judging criteria, and evaluation details will be added when officially available.'
} as const
