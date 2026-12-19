import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { SiteDataProvider } from './context/SiteDataContext'
import Welcome from './pages/Welcome'
import Home from './pages/Home'
import Events from './pages/Events'
import EventDetail from './pages/EventDetail'
import Registration from './pages/Registration'
import About from './pages/About'
import AdminLogin from './pages/admin/AdminLogin'
import AdminDashboard from './pages/admin/AdminDashboard'

function ScrollManager({ entered }: { entered: boolean }) {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (!entered && pathname === '/') return

    if (hash) {
      const targetId = hash.slice(1)
      const timer = window.setTimeout(() => {
        const el = document.getElementById(targetId)
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
      }, 60)
      return () => window.clearTimeout(timer)
    }

    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [pathname, hash, entered])

  return null
}

export default function App() {
  const [entered, setEntered] = useState(() => sessionStorage.getItem('markus-entered') === 'yes')
  const enter = () => {
    sessionStorage.setItem('markus-entered', 'yes')
    setEntered(true)
  }

  return (
    <SiteDataProvider>
      <ScrollManager entered={entered} />
      <Routes>
        <Route path="/" element={entered ? <Home /> : <Welcome onEnter={enter} />} />
        <Route path="/about" element={<About />} />
        <Route path="/events" element={<Events />} />
        <Route path="/events/:slug" element={<EventDetail />} />
        <Route path="/register" element={<Registration />} />
        <Route path="/se/log/admin" element={<AdminLogin portalMode="admin" />} />
        <Route path="/se/log/admin/dashboard" element={<AdminDashboard />} />
        <Route path="/eve/login" element={<AdminLogin portalMode="coordinator" />} />
        <Route path="/eve/dashboard" element={<AdminDashboard />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </SiteDataProvider>
  )
}
