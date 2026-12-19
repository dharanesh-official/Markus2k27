import { createApp } from './app.js'
import { connectDatabase } from './config/db.js'
import { env } from './config/env.js'
import { ensureSeedData } from './seed/seedData.js'

async function start() {
  try {
    await connectDatabase()
    console.log('[DB] Connected to MongoDB')

    await ensureSeedData()
    console.log('[Seed] Initial data verified')

    const app = createApp()
    app.listen(env.port, () => {
      console.log(`[Server] Running on http://localhost:${env.port} (${env.nodeEnv})`)
    })
  } catch (err) {
    console.error('[Server] Startup failed:', err)
    process.exit(1)
  }
}

start()
