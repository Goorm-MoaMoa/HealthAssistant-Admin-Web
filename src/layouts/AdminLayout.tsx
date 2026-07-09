import type { ReactNode } from 'react'

type AdminLayoutProps = {
  children: ReactNode
  onLogout: () => void
}

const menuItems = [
  { href: '#dashboard', label: '대시보드', isActive: true },
  { href: '#inquiries', label: '문의/신고' },
  { href: '#errors', label: '오류 로그' },
  { href: '#notices', label: '공지사항' },
  { href: '#users', label: '사용자' },
]

export function AdminLayout({ children, onLogout }: AdminLayoutProps) {
  return (
    <main className="admin-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="brand-mark" aria-hidden="true">
            H
          </span>
          <span>관리자</span>
        </div>

        <nav className="sidebar-nav" aria-label="관리자 메뉴">
          {menuItems.map((item) => (
            <a className={item.isActive ? 'active' : undefined} href={item.href} key={item.href}>
              {item.label}
            </a>
          ))}
        </nav>
      </aside>

      <section className="dashboard-preview" id="dashboard">
        <header className="admin-header">
          <div>
            <p className="eyebrow">A-01 · 관리자 인증 완료</p>
            <h1>관리자 대시보드</h1>
          </div>
          <button type="button" onClick={onLogout}>
            로그아웃
          </button>
        </header>

        {children}
      </section>
    </main>
  )
}
