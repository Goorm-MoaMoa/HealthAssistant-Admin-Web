import type { ReactNode } from 'react'

type AdminLayoutProps = {
  children: ReactNode
  currentPath: AdminPath
  previousPath: AdminPath | null
  permissions?: string[]
  roles?: string[]
  onNavigate: (path: AdminPath) => void
  onBack: () => void
  onLogout: () => void
}

const menuItems = [
  {
    path: '/admin/dashboard',
    label: '대시보드',
    title: '관리자 대시보드',
    description: '서비스 운영 현황을 한눈에 확인합니다.',
  },
  {
    path: '/admin/inquiries',
    label: '문의/신고',
    title: '문의/신고 관리',
    description: '관리자가 확인해야 할 문의와 신고를 모아봅니다.',
  },
  {
    path: '/admin/errors',
    label: '오류 로그',
    title: '오류 로그',
    description: '서비스에서 발생한 주요 오류를 확인합니다.',
  },
  {
    path: '/admin/notices',
    label: '공지사항',
    title: '공지사항 관리',
    description: '사용자에게 노출할 공지사항을 관리합니다.',
  },
  {
    path: '/admin/users',
    label: '사용자',
    title: '사용자 상태 관리',
    description: '사용자 목록을 확인하고 상태 변경 대상을 관리합니다.',
  },
  {
    path: '/admin/accounts',
    label: '관리자',
    title: '관리자 계정 및 권한 관리',
    description: '관리자 계정을 등록하고 역할과 접근 권한을 관리합니다.',
  },
  {
    path: '/admin/coaching',
    label: '코칭 콘텐츠',
    title: '코칭 콘텐츠 관리',
    description: '메시지·영상·AI 프로젝트 콘텐츠와 노출 조건을 관리합니다.',
  },
  {
    path: '/admin/push',
    label: '푸시알림',
    title: '푸시알림 작성 및 발송',
    description: '푸시알림을 작성하고 대상·발송 일정·결과를 관리합니다.',
  },
  {
    path: '/admin/service-settings',
    label: '서비스 설정',
    title: '서비스 설정 및 점검 모드',
    description: '서비스 운영 상태와 사용자 접근 제한 및 점검 일정을 관리합니다.',
  },
  {
    path: '/admin/history',
    label: '이력',
    title: '관리자 작업 이력 조회',
    description: 'A-01부터 A-10까지 수행된 모든 관리자 작업을 통합 조회합니다.',
  },
] as const

export type AdminPath = (typeof menuItems)[number]['path']

export const menuPermissionMap: Record<string, string[]> = {
  '/admin/dashboard': ['DASHBOARD_READ', '대시보드 조회'],
  '/admin/inquiries': ['INQUIRY_MANAGE', '문의/신고 관리'],
  '/admin/errors': ['ERROR_LOG_MANAGE', '로그 관리', '오류 로그'],
  '/admin/notices': ['NOTICE_MANAGE', '공지사항 관리'],
  '/admin/users': ['USER_MANAGE', '사용자 관리'],
  '/admin/accounts': ['ADMIN_ACCOUNT_MANAGE', '관리자 계정 및 권한'],
  '/admin/coaching': ['COACHING_MANAGE', '코칭 콘텐츠 관리'],
  '/admin/push': ['PUSH_MANAGE', '푸시알림 관리'],
  '/admin/service-settings': ['SERVICE_SETTING', '시스템 관리', '서비스 설정'],
  '/admin/history': ['AUDIT_LOG_READ', '작업 이력 조회', '이력'],
}

export function AdminLayout({ children, currentPath, previousPath, permissions, roles, onNavigate, onBack, onLogout }: AdminLayoutProps) {
  const isSuperAdmin = Boolean(roles && roles.length > 0 && roles.some((r) => r === 'SUPER_ADMIN' || r === 'ROLE_SUPER_ADMIN'))

  console.log('[DEBUG] AdminLayout - roles:', roles, 'permissions:', permissions, 'isSuperAdmin:', isSuperAdmin)

  const visibleMenuItems = menuItems.filter((item) => {
    if (isSuperAdmin) return true
    const reqPerms = menuPermissionMap[item.path]
    if (!reqPerms || !permissions || permissions.length === 0) return false
    return reqPerms.some((perm) => permissions.includes(perm))
  })

  console.log('[DEBUG] AdminLayout - visibleMenuItems:', visibleMenuItems.length, visibleMenuItems.map(m => m.label))

  const currentMenu = visibleMenuItems.find((item) => item.path === currentPath) ?? menuItems.find((item) => item.path === currentPath) ?? menuItems[0]

  return (
    <main className="admin-shell">
      <aside className="sidebar">
        <div>
          <div className="sidebar-brand">
            <span className="brand-mark" aria-hidden="true">
              H
            </span>
            <span>관리자</span>
          </div>

          <nav className="sidebar-nav" aria-label="관리자 메뉴">
            {visibleMenuItems.map((item) => (
              <a
                className={item.path === currentPath ? 'active' : undefined}
                href={item.path}
                key={item.path}
                onClick={(event) => {
                  event.preventDefault()
                  onNavigate(item.path)
                }}
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>

        <button className="sidebar-logout" type="button" onClick={onLogout}>
          로그아웃
        </button>
      </aside>

      <section className="dashboard-preview" id="dashboard">
        <header className="admin-header">
          <div>
            {previousPath && currentPath !== '/admin/dashboard' && (
              <button className="back-button" type="button" onClick={onBack}>
                ← 뒤로가기
              </button>
            )}
            <h1>{currentMenu.title}</h1>
            <p className="page-description">{currentMenu.description}</p>
          </div>
        </header>

        {children}
      </section>
    </main>
  )
}
