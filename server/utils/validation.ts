import { z } from 'zod'

export function isValidHttpUrl(val: string): boolean {
  if (!val) return true
  try {
    const parsed = new URL(val)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

export function isValidTelHref(val: string): boolean {
  return /^tel:\+?[0-9\-\s]{6,25}$/.test(val.trim())
}

const optionalUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(isValidHttpUrl, { message: 'URL must start with https:// or http://' })

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').max(160).transform((s) => s.toLowerCase()),
  password: z.string().min(1, 'Password is required').max(128),
  portal: z.enum(['admin', 'coordinator']).optional().default('admin')
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters long')
    .max(128)
    .regex(/[A-Za-z]/, 'New password must include at least one letter')
    .regex(/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/, 'New password must include at least one number or special character')
})

export const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  email: z.string().trim().email('Valid email is required').max(160).transform((s) => s.toLowerCase()),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128),
  role: z.enum(['super_admin', 'coordinator']),
  assignedEventSlug: z.string().trim().lowercase().max(80).nullable().optional(),
  isActive: z.boolean().optional().default(true)
})

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: z.enum(['super_admin', 'coordinator']).optional(),
  assignedEventSlug: z.string().trim().lowercase().max(80).nullable().optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).max(128).optional()
})

export const eventContentSchema = z.object({
  about: z
    .object({
      overview: z.string().trim().max(2000).optional(),
      description: z.string().trim().max(4000).optional(),
      importantInfo: z.string().trim().max(2000).optional()
    })
    .optional(),
  rules: z
    .object({
      guidelines: z.string().trim().max(3000).optional(),
      rulesList: z.array(z.string().trim().max(400)).max(50).optional(),
      participationInstructions: z.string().trim().max(2000).optional()
    })
    .optional(),
  eligibility: z
    .object({
      criteria: z.string().trim().max(2000).optional(),
      participationType: z.enum(['', 'Individual', 'Team', 'Individual or Team']).optional(),
      maxTeamSize: z.number().int().min(1).max(50).nullable().optional(),
      otherRequirements: z.string().trim().max(2000).optional()
    })
    .optional(),
  rounds: z
    .object({
      numberOfRounds: z.number().int().min(1).max(20).nullable().optional(),
      roundDescriptions: z.string().trim().max(4000).optional(),
      judgingCriteria: z.string().trim().max(3000).optional(),
      evaluationProcedures: z.string().trim().max(3000).optional(),
      scoringDetails: z.string().trim().max(2000).optional()
    })
    .optional()
})

export const createEventSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens'),
  title: z.string().trim().min(2).max(120),
  accent: z.enum(['coral', 'teal', 'purple', 'amber']).default('coral'),
  icon: z.string().trim().min(1).max(10),
  visualLabel: z.string().trim().max(60).optional().default(''),
  order: z.number().int().min(0).max(999).optional(),
  intro: z.string().trim().max(600).optional().default(''),
  coordinators: z
    .object({
      staff: z.array(z.string().trim().max(120)).max(30).default([]),
      students: z.array(z.string().trim().max(120)).max(30).default([])
    })
    .optional(),
  registrationOpen: z.boolean().optional().default(false),
  googleFormUrl: optionalUrlSchema.optional().default(''),
  closingDate: z.string().trim().max(120).nullable().optional(),
  paymentInstructions: z.string().trim().max(600).nullable().optional(),
  content: eventContentSchema.optional()
})

export const updateEventSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  accent: z.enum(['coral', 'teal', 'purple', 'amber']).optional(),
  icon: z.string().trim().min(1).max(10).optional(),
  visualLabel: z.string().trim().max(60).optional(),
  order: z.number().int().min(0).max(999).optional(),
  intro: z.string().trim().max(600).optional(),
  coordinators: z
    .object({
      staff: z.array(z.string().trim().max(120)).max(30),
      students: z.array(z.string().trim().max(120)).max(30)
    })
    .optional(),
  registrationOpen: z.boolean().optional(),
  googleFormUrl: optionalUrlSchema.optional(),
  closingDate: z.string().trim().max(120).nullable().optional(),
  paymentInstructions: z.string().trim().max(600).nullable().optional(),
  content: eventContentSchema.optional()
})

export const updateRegistrationSchema = z.object({
  registrationOpen: z.boolean().optional(),
  googleFormUrl: optionalUrlSchema.optional(),
  closingDate: z.string().trim().max(120).nullable().optional(),
  paymentInstructions: z.string().trim().max(600).nullable().optional()
})

export const updateSettingsSchema = z.object({
  symposiumSchedule: z
    .object({
      date: z
        .string()
        .trim()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
        .refine((val) => {
          const [y, m, d] = val.split('-').map(Number)
          const dt = new Date(Date.UTC(y, m - 1, d))
          return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
        }, 'Please provide a valid calendar date'),
      time: z
        .string()
        .trim()
        .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be in 24-hour HH:MM format')
    })
    .optional(),
  contacts: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        role: z.string().trim().min(1).max(120),
        phoneDisplay: z.string().trim().min(5).max(40),
        phoneHref: z
          .string()
          .trim()
          .max(50)
          .refine(isValidTelHref, { message: 'Phone link must start with tel: followed by digits' }),
        email: z.string().trim().email().max(160).or(z.literal('')).optional().default(''),
        accent: z.enum(['teal', 'terracotta', 'purple']).default('teal')
      })
    )
    .max(20)
    .optional(),
  departmentContact: z
    .object({
      email: z.string().trim().email().max(160).or(z.literal('')).optional(),
      phone: z.string().trim().max(40).optional(),
      address: z.string().trim().max(300).optional(),
      note: z.string().trim().max(300).optional()
    })
    .optional(),
  socialLinks: z
    .object({
      instagram: optionalUrlSchema.optional(),
      linkedin: optionalUrlSchema.optional()
    })
    .optional()
})
