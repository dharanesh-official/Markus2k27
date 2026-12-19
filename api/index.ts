import type { Request, Response } from 'express'
import { createApp } from '../server/app.js'
import { connectDatabase } from '../server/config/db.js'
import { ensureSeedData } from '../server/seed/seedData.js'

const app = createApp()

let readyPromise: Promise<void> | null = null

async function ensureReady(): Promise<void> {
  if (!readyPromise) {
    readyPromise = (async () => {
      await connectDatabase()
      await ensureSeedData()
    })().catch((err) => {
      readyPromise = null
      throw err
    })
  }
  return readyPromise
}

export default async function handler(req: Request, res: Response) {
  await ensureReady()
  return app(req, res)
}
