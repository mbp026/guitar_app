import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import BottomNav from './components/navigation/BottomNav'
import TabinatorLogo from './components/ui/TabinatorLogo'
import Home from './pages/Home'
import Record from './pages/Record'
import Library from './pages/Library'
import Profile from './pages/Profile'
import AuthPage from './pages/Auth'

export default function App() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full bg-surface">
        <div className="flex flex-col items-center gap-5">
          <TabinatorLogo size="icon" className="w-16 h-16 animate-pulse" />
          <span className="text-text-secondary text-sm tracking-wide">Loading…</span>
        </div>
      </div>
    )
  }

  if (!user) {
    return <AuthPage />
  }

  return (
    <div className="flex flex-col h-full bg-surface">
      <main className="flex-1 overflow-hidden">
        <div className="h-full max-w-4xl mx-auto w-full">
          <Routes>
            <Route path="/" element={<Navigate to="/home" replace />} />
            <Route path="/home" element={<Home />} />
            <Route path="/record" element={<Record />} />
            <Route path="/library" element={<Library />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="*" element={<Navigate to="/home" replace />} />
          </Routes>
        </div>
      </main>
      <BottomNav />
    </div>
  )
}
