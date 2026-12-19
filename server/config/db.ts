import dns from 'dns'
import mongoose from 'mongoose'
import { env } from './env.js'

// Prevent MongoDB query selector injection globally
mongoose.set('sanitizeFilter', true)

export async function connectDatabase(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    return mongoose
  }

  try {
    return await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 8000
    })
  } catch (err) {
    const code = (err as { code?: string })?.code
    const syscall = (err as { syscall?: string })?.syscall
    if (
      env.mongodbUri.startsWith('mongodb+srv://') &&
      (syscall === 'querySrv' || code === 'EBADRESP' || code === 'ETIMEOUT' || code === 'ECONNREFUSED')
    ) {
      // Fallback to public DNS resolvers when local Windows/ISP DNS fails SRV lookups
      dns.setServers(['8.8.8.8', '1.1.1.1'])
      return await mongoose.connect(env.mongodbUri, {
        serverSelectionTimeoutMS: 10000
      })
    }
    throw err
  }
}
