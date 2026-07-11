import { useEffect, useMemo, useState } from 'react'
import { AdminLayout } from './layouts/AdminLayout'
import { AdminDashboard } from './routes/AdminDashboard'
import { AdminErrors } from './routes/AdminErrors'
import { AdminInquiries } from './routes/AdminInquiries'
import { AdminLogin } from './routes/AdminLogin'
import { AdminNotices } from './routes/AdminNotices'
import { AdminUsers } from './routes/AdminUsers'
import './App.css'
import './styles/AdminShared.css'
import './styles/AdminNotices.css'
import './styles/AdminUsers.css'

const routeMap = {
  '/admin/dashboard': AdminDashboard,
  '/admin/inquiries': AdminInquiries,
  '/admin/errors': AdminErrors,
  '/admin/notices': AdminNotices,
  '/admin/users': AdminUsers,
}

type AdminPath = keyof typeof routeMap

function getAdminPath(pathname: string): AdminPath {
  if (pathname in routeMap) {
    return pathname as AdminPath
  }

  return '/admin/dashboard'
}

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [currentPath, setCurrentPath] = useState(() => getAdminPath(window.location.pathname))

  useEffect(() => {
    function handlePopState() {
      setCurrentPath(getAdminPath(window.location.pathname))
    }

    window.addEventListener('popstate', handlePopState)

    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [])

  const CurrentPage = useMemo(() => routeMap[currentPath], [currentPath])

  function navigateTo(path: AdminPath) {
    window.history.pushState({}, '', path)
    setCurrentPath(path)
  }

  if (!isLoggedIn) {
    return (
      <AdminLogin
        onLoginSuccess={() => {
          setIsLoggedIn(true)
          navigateTo(currentPath)
        }}
      />
    )
  }

  return (
    <AdminLayout
      currentPath={currentPath}
      onNavigate={navigateTo}
      onLogout={() => {
        setIsLoggedIn(false)
        window.history.pushState({}, '', '/admin/login')
      }}
    >
      <CurrentPage />
    </AdminLayout>
  )
}

export default App
