import { useCallback, useEffect, useMemo, useState } from 'react'
import { AdminLayout } from './layouts/AdminLayout'
import { menuPermissionMap } from './layouts/adminPermissions'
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
import { appendAuditRecord, setCurrentAdminEmail } from './state/adminAudit'
import { endAdminSession, restoreAdminSession } from './auth/cognito'
import { getCurrentAdmin } from './api/adminApi'
import {
  useSessionTimeout,
  isSessionExpired,
  clearLastActivityTimestamp,
  setLastActivityTimestamp,
} from './auth/sessionTimeout'
import { SessionTimeoutModal } from './components/SessionTimeoutModal'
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
  const [adminPermissions, setAdminPermissions] = useState<string[]>([])
  const [adminRoles, setAdminRoles] = useState<string[]>([])
  const [previousPath, setPreviousPath] = useState<AdminPath | null>(null)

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
        // 1. 마지막 활동 시간으로부터 세션 만료 시간(기본 30분)이 초과되었는지 먼저 검사
        if (isSessionExpired()) {
          console.log('[SESSION] 마지막 활동 시점으로부터 세션 만료 시간이 초과되어 자동 로그아웃 처리합니다.')
          localStorage.removeItem('adminAccessToken')
          clearLastActivityTimestamp()
          await endAdminSession()
          if (active) setIsLoggedIn(false)
          return
        }

        const restored = await restoreAdminSession()
        if (restored) {
          const adminData = await getCurrentAdmin()
          console.log('[DEBUG] 세션복원 - adminData:', JSON.stringify(adminData))
          if (adminData && active) {
            setAdminPermissions(adminData.permissions || [])
            setAdminRoles(adminData.roles || [])
            if (adminData.email) setCurrentAdminEmail(adminData.email)
            setLastActivityTimestamp() // 세션 복원 성공 시 활동 시간 갱신
            console.log('[DEBUG] 세션복원 - roles:', adminData.roles, 'permissions:', adminData.permissions)
          }
        }
        if (active) setIsLoggedIn(restored)
      } catch (err) {
        console.error('[DEBUG] 세션복원 실패:', err)
        localStorage.removeItem('adminAccessToken')
        clearLastActivityTimestamp()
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
    const isSuper = Boolean(adminRoles && adminRoles.length > 0 && adminRoles.some((r) => r === 'SUPER_ADMIN' || r === 'ROLE_SUPER_ADMIN'))
    const reqPerms = menuPermissionMap[path]

    if (!isSuper && reqPerms && reqPerms.length > 0 && adminPermissions.length > 0) {
      const hasPerm = reqPerms.some((perm) => adminPermissions.includes(perm))
      if (!hasPerm) {
        alert('해당 메뉴에 대한 접근 권한이 없습니다.')
        return
      }
    }

    setPreviousPath(currentPath)
    window.history.pushState({}, '', path)
    setCurrentPath(path)
  }

  function navigateBack() {
    const target = previousPath || '/admin/dashboard'
    window.history.pushState({}, '', target)
    setCurrentPath(target)
    setPreviousPath(null)
  }

  function resetNavigationToDashboard() {
    const dashboardPath: AdminPath = '/admin/dashboard'
    window.history.replaceState({}, '', dashboardPath)
    setCurrentPath(dashboardPath)
    setPreviousPath(null)
  }

  const handleLogout = useCallback(() => {
    appendAuditRecord({
      moduleCode: 'A-01',
      moduleName: '로그인 및 인증',
      actionType: '관리자 로그아웃',
      targetType: '관리자 계정',
      targetId: 'current-admin',
      targetName: '관리자',
      before: '로그인',
      after: '로그아웃',
      summary: '관리자 로그아웃',
      relatedPath: '/admin/dashboard',
      requestMethod: 'POST',
      requestPath: '/admin/logout',
    })
    clearLastActivityTimestamp()
    void endAdminSession()
    setAdminPermissions([])
    setAdminRoles([])
    setCurrentAdminEmail('')
    setCurrentPath('/admin/dashboard')
    setPreviousPath(null)
    window.history.replaceState({}, '', '/admin/login')
    setIsLoggedIn(false)
  }, [])

  const { showWarningModal, remainingSeconds, extendSession } = useSessionTimeout(
    isLoggedIn,
    handleLogout
  )

  if (isCheckingSession) {
    return <main className="login-page">로그인 상태를 확인하고 있습니다.</main>
  }

  if (!isLoggedIn) {
    return (
      <AdminLogin
        onLoginSuccess={async () => {
          try {
            const adminData = await getCurrentAdmin()
            console.log('[DEBUG] 로그인 - adminData:', JSON.stringify(adminData))
            if (adminData) {
              setAdminPermissions(adminData.permissions || [])
              setAdminRoles(adminData.roles || [])
              if (adminData.email) setCurrentAdminEmail(adminData.email)
              console.log('[DEBUG] 로그인 - roles:', adminData.roles, 'permissions:', adminData.permissions)
            }
          } catch (err) {
            console.error('[DEBUG] 로그인 후 getCurrentAdmin 실패:', err)
          }
          setLastActivityTimestamp()
          resetNavigationToDashboard()
          setIsLoggedIn(true)
        }}
      />
    )
  }

  return (
    <>
      <AdminLayout
        currentPath={currentPath}
        previousPath={previousPath}
        permissions={adminPermissions}
        roles={adminRoles}
        onNavigate={navigateTo}
        onBack={navigateBack}
        onLogout={handleLogout}
      >
        <CurrentPage />
      </AdminLayout>

      {showWarningModal && (
        <SessionTimeoutModal
          remainingSeconds={remainingSeconds}
          onExtend={extendSession}
          onLogout={handleLogout}
        />
      )}
    </>
  )
}

export default App
