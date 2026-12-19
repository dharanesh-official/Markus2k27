import mongoose, { Schema, type Document, type Types } from 'mongoose'

export type EventAccent = 'coral' | 'teal' | 'purple' | 'amber'
export type ParticipationType = '' | 'Individual' | 'Team' | 'Individual or Team'

export interface IEventContent {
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

export interface IEvent extends Document {
  slug: string
  title: string
  accent: EventAccent
  icon: string
  visualLabel: string
  order: number
  intro: string
  coordinators: {
    staff: string[]
    students: string[]
  }
  registrationOpen: boolean
  googleFormUrl: string
  closingDate: string | null
  paymentInstructions: string | null
  content: IEventContent
  updatedBy: Types.ObjectId | null
  createdAt: Date
  updatedAt: Date
}

const eventSchema = new Schema<IEvent>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 80 },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    accent: { type: String, enum: ['coral', 'teal', 'purple', 'amber'], default: 'coral' },
    icon: { type: String, required: true, trim: true, maxlength: 10 },
    visualLabel: { type: String, default: '', trim: true, maxlength: 60 },
    order: { type: Number, default: 0 },
    intro: { type: String, default: '', trim: true, maxlength: 600 },
    coordinators: {
      staff: { type: [String], default: [] },
      students: { type: [String], default: [] }
    },
    registrationOpen: { type: Boolean, default: false },
    googleFormUrl: { type: String, default: '', trim: true, maxlength: 500 },
    closingDate: { type: String, default: null, trim: true, maxlength: 120 },
    paymentInstructions: { type: String, default: null, trim: true, maxlength: 600 },
    content: {
      about: {
        overview: { type: String, default: '', trim: true, maxlength: 2000 },
        description: { type: String, default: '', trim: true, maxlength: 4000 },
        importantInfo: { type: String, default: '', trim: true, maxlength: 2000 }
      },
      rules: {
        guidelines: { type: String, default: '', trim: true, maxlength: 3000 },
        rulesList: { type: [String], default: [] },
        participationInstructions: { type: String, default: '', trim: true, maxlength: 2000 }
      },
      eligibility: {
        criteria: { type: String, default: '', trim: true, maxlength: 2000 },
        participationType: {
          type: String,
          enum: ['', 'Individual', 'Team', 'Individual or Team'],
          default: ''
        },
        maxTeamSize: { type: Number, default: null, min: 1, max: 50 },
        otherRequirements: { type: String, default: '', trim: true, maxlength: 2000 }
      },
      rounds: {
        numberOfRounds: { type: Number, default: null, min: 1, max: 20 },
        roundDescriptions: { type: String, default: '', trim: true, maxlength: 4000 },
        judgingCriteria: { type: String, default: '', trim: true, maxlength: 3000 },
        evaluationProcedures: { type: String, default: '', trim: true, maxlength: 3000 },
        scoringDetails: { type: String, default: '', trim: true, maxlength: 2000 }
      }
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
)

eventSchema.index({ order: 1 })

export const Event = mongoose.model<IEvent>('Event', eventSchema)
