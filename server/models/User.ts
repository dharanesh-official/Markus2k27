import mongoose, { Schema, type Document, type Types } from 'mongoose'

export type UserRole = 'super_admin' | 'coordinator'

export interface IUser extends Document {
  name: string
  email: string
  passwordHash: string
  role: UserRole
  assignedEventSlug: string | null
  isActive: boolean
  mustChangePassword: boolean
  tokenVersion: number
  lastLoginAt: Date | null
  createdBy: Types.ObjectId | null
  createdAt: Date
  updatedAt: Date
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 160 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['super_admin', 'coordinator'], required: true },
    assignedEventSlug: { type: String, default: null, trim: true, lowercase: true },
    isActive: { type: Boolean, default: true },
    mustChangePassword: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 0 },
    lastLoginAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
)

userSchema.index({ role: 1, assignedEventSlug: 1 })

export const User = mongoose.model<IUser>('User', userSchema)
