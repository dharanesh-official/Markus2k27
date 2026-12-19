import mongoose, { Schema, type Document, type Types } from 'mongoose'

export type ContactAccent = 'teal' | 'terracotta' | 'purple'

export interface IContactPerson {
  name: string
  role: string
  phoneDisplay: string
  phoneHref: string
  email?: string
  accent: ContactAccent
}

export interface ISymposiumSchedule {
  date: string
  time: string
  targetIso: string
}

export interface ISiteSettings extends Document {
  key: string
  symposiumSchedule: ISymposiumSchedule
  contacts: IContactPerson[]
  departmentContact: {
    email: string
    phone: string
    address: string
    note: string
  }
  socialLinks: {
    instagram: string
    linkedin: string
  }
  mascot: {
    data: Buffer | null
    contentType: string | null
    filename: string | null
    updatedAt: Date | null
    version: number
  }
  updatedBy: Types.ObjectId | null
  createdAt: Date
  updatedAt: Date
}

const contactSchema = new Schema<IContactPerson>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    role: { type: String, required: true, trim: true, maxlength: 120 },
    phoneDisplay: { type: String, required: true, trim: true, maxlength: 40 },
    phoneHref: { type: String, required: true, trim: true, maxlength: 50 },
    email: { type: String, default: '', trim: true, maxlength: 160 },
    accent: { type: String, enum: ['teal', 'terracotta', 'purple'], default: 'teal' }
  },
  { _id: true }
)

const siteSettingsSchema = new Schema<ISiteSettings>(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    symposiumSchedule: {
      date: { type: String, default: '2027-01-11', trim: true },
      time: { type: String, default: '00:00', trim: true },
      targetIso: { type: String, default: '2027-01-11T00:00:00+05:30', trim: true }
    },
    contacts: { type: [contactSchema], default: [] },
    departmentContact: {
      email: { type: String, default: '', trim: true, maxlength: 160 },
      phone: { type: String, default: '', trim: true, maxlength: 40 },
      address: { type: String, default: 'Department of Computer Technology – PG, Kongu Engineering College', trim: true, maxlength: 300 },
      note: { type: String, default: 'Reach out to the symposium organizers for official queries and coordination.', trim: true, maxlength: 300 }
    },
    socialLinks: {
      instagram: { type: String, default: '', trim: true, maxlength: 400 },
      linkedin: { type: String, default: '', trim: true, maxlength: 400 }
    },
    mascot: {
      data: { type: Buffer, default: null, select: false },
      contentType: { type: String, default: null },
      filename: { type: String, default: null },
      updatedAt: { type: Date, default: null },
      version: { type: Number, default: 1 }
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
)

export const SiteSettings = mongoose.model<ISiteSettings>('SiteSettings', siteSettingsSchema)
