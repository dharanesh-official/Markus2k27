import mongoose from 'mongoose'
import { connectDatabase } from '../config/db.js'
import { ensureSeedData } from './seedData.js'
import { Event } from '../models/Event.js'
import { SiteSettings } from '../models/SiteSettings.js'
import { User } from '../models/User.js'

async function run() {
  try {
    await connectDatabase()
    console.log('[Seed] Connected to MongoDB')

    await ensureSeedData()

    const [eventCount, userCount, settingsCount] = await Promise.all([
      Event.countDocuments(),
      User.countDocuments(),
      SiteSettings.countDocuments()
    ])

    console.log(`[Seed] Complete — Events: ${eventCount}, Users: ${userCount}, Settings: ${settingsCount}`)
    await mongoose.disconnect()
    process.exit(0)
  } catch (err) {
    console.error('[Seed] Failed:', err)
    await mongoose.disconnect().catch(() => {})
    process.exit(1)
  }
}

run()
