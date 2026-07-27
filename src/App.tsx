import { useEffect, useMemo, useState } from 'react'
import { AdminLayout } from './layouts/AdminLayout'
import { AdminDashboard } from './routes/AdminDashboard'
import { AdminErrors } from './routes/AdminErrors'
import { AdminInquiries } from './routes/AdminInquiries'
import { AdminLogin } from './routes/AdminLogin'
import { AdminNotices } from './routes/AdminNotices'
import { AdminUsers } from './routes/AdminUsers'
import { AdminAccounts } from './routes/AdminAccounts'
import { AdminCoaching } from './routes/AdminCoaching'
import { AdminPush } from './routes/AdminPush'
import { AdminServiceSettings } from './routes/AdminServiceSettings'
import { AdminHistory } from './routes/AdminHistory'
import { appendAuditRecord } from './state/adminAudit'
import { endAdminSession, restoreAdminSession } from './auth/cognito'
import { getCurrentAdmin } from './api/adminApi'
import './App.css'
import './styles/AdminShared.css'
import './styles/AdminNotices.css'
import './styles/AdminUsers.css'
import './styles/AdminAccounts.css'
import './styles/AdminCoaching.css'
import './styles/AdminPush.css'
import './styles/AdminServiceSettings.css'
import './styles/AdminHistory.css'

const routeMap = {
  '/admin/dashboard': AdminDashboard,
  '/admin/inquiries': AdminInquiries,
  '/admin/errors': AdminErrors,
  '/admin/notices': AdminNotices,
  '/admin/users': AdminUsers,
  '/admin/accounts': AdminAccounts,
  '/admin/coaching': AdminCoaching,
  '/admin/push': AdminPush,
  '/admin/service-settings': AdminServiceSettings,
  '/admin/history': AdminHistory,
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
  const [isCheckingSession, setIsCheckingSession] = useState(true)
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

  useEffect(() => {
    let active = true

    async function checkSession() {
      try {
        const restored = await restoreAdminSession()
        if (restored) await getCurrentAdmin()
        if (active) setIsLoggedIn(restored)
      } catch {
        localStorage.removeItem('adminAccessToken')
        if (active) setIsLoggedIn(false)
      } finally {
        if (active) setIsCheckingSession(false)
      }
    }

    void checkSession()
    return () => {
      active = false
    }
  }, [])

  const CurrentPage = useMemo(() => routeMap[currentPath], [currentPath])

  function navigateTo(path: AdminPath) {
    window.history.pushState({}, '', path)
    setCurrentPath(path)
  }

  if (isCheckingSession) {
    return <main className="login-page">로그인 상태를 확인하고 있습니다.</main>
  }

  if (!isLoggedIn) {
    return (
      <AdminLogin
        onLoginSuccess={() => {
          appendAuditRecord({ moduleCode: 'A-01', moduleName: '로그인 및 인증', actionType: '관리자 로그인', targetType: '관리자 계정', targetId: 'current-admin', targetName: '관리자', before: '로그아웃', after: '로그인', summary: '관리자 로그인 성공', relatedPath: '/admin/dashboard', requestMethod: 'POST', requestPath: '/admin/login' })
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
        appendAuditRecord({ moduleCode: 'A-01', moduleName: '로그인 및 인증', actionType: '관리자 로그아웃', targetType: '관리자 계정', targetId: 'current-admin', targetName: '관리자', before: '로그인', after: '로그아웃', summary: '관리자 로그아웃', relatedPath: '/admin/dashboard', requestMethod: 'POST', requestPath: '/admin/logout' })
        setIsLoggedIn(false)
        void endAdminSession()
        window.history.pushState({}, '', '/admin/login')
      }}
    >
      <CurrentPage />
    </AdminLayout>
  )
}

export default App
