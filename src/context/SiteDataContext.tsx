import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from '../api/client'
import { defaultEvents, defaultSettings } from '../data/events'
import type { PublicEvent, PublicSiteSettings } from '../types/site'

interface SiteDataContextValue {
  events: PublicEvent[]
  settings: PublicSiteSettings
  loading: boolean
  refreshPublicData: () => Promise<void>
}

const SiteDataContext = createContext<SiteDataContextValue>({
  events: defaultEvents,
  settings: defaultSettings,
  loading: false,
  refreshPublicData: async () => {}
})

export function SiteDataProvider({ children }: { children: ReactNode }) {
  const [events, setEvents] = useState<PublicEvent[]>(defaultEvents)
  const [settings, setSettings] = useState<PublicSiteSettings>(defaultSettings)
  const [loading, setLoading] = useState(true)

  const refreshPublicData = useCallback(async () => {
    try {
      const data = await api.fetchPublicBootstrap()
      if (Array.isArray(data.events) && data.events.length > 0) {
        setEvents(data.events)
      }
      if (data.settings) {
        setSettings(data.settings)
      }
    } catch {
      // Keep default/last known state if API is unreachable during static preview
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshPublicData()
  }, [refreshPublicData])

  return (
    <SiteDataContext.Provider value={{ events, settings, loading, refreshPublicData }}>
      {children}
    </SiteDataContext.Provider>
  )
}

export function useSiteData() {
  return useContext(SiteDataContext)
}
