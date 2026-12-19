import bcrypt from 'bcryptjs'
import { env } from '../config/env.js'
import { Event } from '../models/Event.js'
import { SiteSettings } from '../models/SiteSettings.js'
import { User } from '../models/User.js'

export const DEFAULT_EVENTS = [
  {
    slug: 'paper-presentation',
    title: 'Paper Presentation',
    accent: 'coral' as const,
    icon: '01',
    visualLabel: 'IDEAS / RESEARCH',
    order: 1,
    intro: 'Official event information for Paper Presentation will be published here once confirmed by the organisers.',
    coordinators: {
      staff: ['Dr. P. Ananthi', 'Ms. S. Varshini', 'Ms. B. Sathapriya', 'Dr. S. Devi'],
      students: ['Subaharini C. S. — III M.Sc', 'Vidhyakar S. — III M.Sc', 'Varuni K. — II M.Sc', 'Vedaviyas M. — I M.Sc']
    }
  },
  {
    slug: 'project-presentation',
    title: 'Project Presentation',
    accent: 'teal' as const,
    icon: '02',
    visualLabel: 'IDEAS / PROJECTS',
    order: 2,
    intro: 'Official event information for Project Presentation will be published here once confirmed by the organisers.',
    coordinators: {
      staff: ['Ms. K. Karthika', 'Mr. N. Vidhya', 'Mr. C. Rukmanikhandhan', 'Mr. K. RishiKumar'],
      students: ['Nivetha S. — III M.Sc', 'Kavindra N. — III M.Sc', 'Rithanaya P. — II M.Sc', 'Naveen V. — I M.Sc']
    }
  },
  {
    slug: 'ui-ux',
    title: 'UI/UX',
    accent: 'purple' as const,
    icon: '03',
    visualLabel: 'DESIGN / EXPERIENCE',
    order: 3,
    intro: 'Official event information for UI/UX will be published here once confirmed by the organisers.',
    coordinators: {
      staff: ['Mr. A. Vijay'],
      students: ['Rohit B. — III M.Sc', 'Shree Dharshan S. — III M.Sc', 'Janasruthi G. — II M.Sc', 'Santhosh T. — I M.Sc']
    }
  },
  {
    slug: 'tech-riddle',
    title: 'Tech Riddle',
    accent: 'amber' as const,
    icon: '04',
    visualLabel: 'LOGIC / THINKING',
    order: 4,
    intro: 'Official event information for Tech Riddle will be published here once confirmed by the organisers.',
    coordinators: {
      staff: ['Mr. A. Sridhar'],
      students: ['Dineesh M. — III M.Sc', 'Sujithaa A. — III M.Sc', 'Illango G. — II M.Sc', 'Kanishka C. — I M.Sc']
    }
  },
  {
    slug: 'treasure-hunt',
    title: 'Treasure Hunt',
    accent: 'teal' as const,
    icon: '05',
    visualLabel: 'DISCOVERY / EXPLORE',
    order: 5,
    intro: 'Official event information for Treasure Hunt will be published here once confirmed by the organisers.',
    coordinators: {
      staff: ['Ms. Malathi Eswaran'],
      students: ['Gopigaa S. V. — III M.Sc', 'Karsuvathini S. — III M.Sc', 'Kanishkumar M. — II M.Sc', 'Deepan S. — I M.Sc']
    }
  },
  {
    slug: 'bgm-puzzle',
    title: 'BGM Puzzle',
    accent: 'coral' as const,
    icon: '06',
    visualLabel: 'SOUND / LISTEN',
    order: 6,
    intro: 'Official event information for BGM Puzzle will be published here once confirmed by the organisers.',
    coordinators: {
      staff: ['Dr. C. JamunaDevi'],
      students: ['Dineshwaran S. — III M.Sc', 'Dharanidharan M. — III M.Sc', 'Subhanithi M. — III M.Sc', 'Keerthana G. — II M.Sc', 'Priyaswara — I M.Sc']
    }
  },
  {
    slug: 'fables-to-facts',
    title: 'Fables to Facts',
    accent: 'purple' as const,
    icon: '07',
    visualLabel: 'STORIES / KNOWLEDGE',
    order: 7,
    intro: 'Official event information for Fables to Facts will be published here once confirmed by the organisers.',
    coordinators: {
      staff: ['Dr. S. Deepa'],
      students: ['Goutham T. S. — III M.Sc', 'Gopika P. — III M.Sc', 'Sahana M. — II M.Sc', 'Rakshana S. — I M.Sc']
    }
  }
]

export const DEFAULT_CONTACTS = [
  {
    name: 'Dr. M. Arumugam',
    role: 'Association Incharge',
    phoneDisplay: '+91 98427 78152',
    phoneHref: 'tel:+919842778152',
    email: '',
    accent: 'teal' as const
  },
  {
    name: 'Dharanesh K',
    role: 'Secretary',
    phoneDisplay: '+91 93429 92454',
    phoneHref: 'tel:+919342992454',
    email: '',
    accent: 'terracotta' as const
  },
  {
    name: 'Akshaya P J',
    role: 'Additional Secretary',
    phoneDisplay: '+91 99420 88296',
    phoneHref: 'tel:+919942088296',
    email: '',
    accent: 'purple' as const
  }
]

export async function ensureSeedData(): Promise<void> {
  // 1. Seed initial Super Admin only if no super_admin account exists
  const superAdminExists = await User.exists({ role: 'super_admin' })
  if (!superAdminExists) {
    const passwordHash = await bcrypt.hash(env.seedSuperAdminPassword, 12)
    await User.create({
      name: 'Dharanesh (Super Admin)',
      email: env.seedSuperAdminEmail,
      passwordHash,
      role: 'super_admin',
      assignedEventSlug: null,
      isActive: true,
      mustChangePassword: true,
      tokenVersion: 0
    })
  }

  // 2. Seed initial 7 events if collection is empty
  const eventCount = await Event.countDocuments()
  if (eventCount === 0) {
    await Event.insertMany(
      DEFAULT_EVENTS.map((ev) => ({
        ...ev,
        registrationOpen: false,
        googleFormUrl: '',
        closingDate: null,
        paymentInstructions: null,
        content: {
          about: { overview: '', description: '', importantInfo: '' },
          rules: { guidelines: '', rulesList: [], participationInstructions: '' },
          eligibility: { criteria: '', participationType: '', maxTeamSize: null, otherRequirements: '' },
          rounds: {
            numberOfRounds: null,
            roundDescriptions: '',
            judgingCriteria: '',
            evaluationProcedures: '',
            scoringDetails: ''
          }
        }
      }))
    )
  }

  // 3. Seed global site settings if missing
  const settingsExists = await SiteSettings.exists({ key: 'global' })
  if (!settingsExists) {
    await SiteSettings.create({
      key: 'global',
      symposiumSchedule: {
        date: '2027-01-11',
        time: '00:00',
        targetIso: '2027-01-11T00:00:00+05:30'
      },
      contacts: DEFAULT_CONTACTS,
      departmentContact: {
        email: '',
        phone: '',
        address: 'Department of Computer Technology – PG, Kongu Engineering College',
        note: 'Reach out to the symposium organizers for official queries and coordination.'
      },
      socialLinks: {
        instagram: '',
        linkedin: ''
      },
      mascot: {
        data: null,
        contentType: null,
        filename: null,
        updatedAt: null,
        version: 1
      }
    })
  }
}
