import { useMemo, useState } from 'react'
import { appendAuditRecord } from '../state/adminAudit'

type AdminRole = '최고 관리자' | '운영 관리자' | '고객 지원' | '모니터링'
type AdminStatus = '활성' | '비활성' | '탈퇴'
type Permission =
  | '대시보드 조회'
  | '공지사항 관리'
  | '사용자 관리'
  | '시스템 관리'
  | '로그 관리'
  | '작업 이력 조회'
type AccountMode = 'list' | 'detail' | 'register' | 'permissions' | 'edit' | 'result' | 'history'

interface AdminAccount {
  id: string
  name: string
  email: string
  phone: string
  password: string
  role: AdminRole
  status: AdminStatus
  lastLoginAt: string
  createdAt: string
  permissions: Permission[]
}

interface AccountDraft {
  name: string
  email: string
  phone: string
  password: string
  passwordConfirm: string
  role: AdminRole
  status: AdminStatus
  permissions: Permission[]
}

interface AdminHistory {
  id: number
  createdAt: string
  actionType: '관리자 등록' | '권한 변경' | '상태 변경'
  targetId: string
  targetName: string
  targetEmail: string
  detail: string
  operator: string
  operatorEmail: string
}

const permissions: Permission[] = [
  '대시보드 조회',
  '공지사항 관리',
  '사용자 관리',
  '시스템 관리',
  '로그 관리',
  '작업 이력 조회',
]

const roleOptions: AdminRole[] = ['최고 관리자', '운영 관리자', '고객 지원', '모니터링']
const statusOptions: AdminStatus[] = ['활성', '비활성', '탈퇴']

const rolePermissions: Record<AdminRole, Permission[]> = {
  '최고 관리자': [...permissions],
  '운영 관리자': ['대시보드 조회', '공지사항 관리', '사용자 관리', '시스템 관리', '작업 이력 조회'],
  '고객 지원': ['대시보드 조회', '사용자 관리', '작업 이력 조회'],
  모니터링: ['대시보드 조회', '로그 관리', '작업 이력 조회'],
}

const initialAccounts: AdminAccount[] = [
  {
    id: 'admin01',
    name: '김민수',
    email: 'minsu.kim@example.com',
    phone: '010-1234-5678',
    password: '',
    role: '최고 관리자',
    status: '활성',
    lastLoginAt: '2024-05-20 09:15',
    createdAt: '2024-01-05 09:00',
    permissions: [...permissions],
  },
  {
    id: 'admin02',
    name: '이지현',
    email: 'jihyun.lee@example.com',
    phone: '010-2345-6789',
    password: '',
    role: '운영 관리자',
    status: '활성',
    lastLoginAt: '2024-05-19 16:42',
    createdAt: '2024-01-12 09:00',
    permissions: [...rolePermissions['운영 관리자']],
  },
  {
    id: 'admin03',
    name: '박서준',
    email: 'seojun.park@example.com',
    phone: '010-3456-7890',
    password: '',
    role: '고객 지원',
    status: '비활성',
    lastLoginAt: '2024-05-10 11:08',
    createdAt: '2024-02-20 09:00',
    permissions: [...rolePermissions['고객 지원']],
  },
  {
    id: 'admin04',
    name: '최유리',
    email: 'yuri.choi@example.com',
    phone: '010-4567-8901',
    password: '',
    role: '모니터링',
    status: '활성',
    lastLoginAt: '2024-05-18 14:33',
    createdAt: '2024-03-03 09:00',
    permissions: [...rolePermissions.모니터링],
  },
]

const initialHistories: AdminHistory[] = [
  { id: 1, createdAt: '2024-05-20 09:15:23', actionType: '권한 변경', targetId: 'admin01', targetName: '김민수', targetEmail: 'minsu.kim@example.com', detail: '역할 변경: 운영 관리자 → 최고 관리자', operator: 'system_admin', operatorEmail: 'system_admin@example.com' },
  { id: 2, createdAt: '2024-05-19 16:42:07', actionType: '권한 변경', targetId: 'admin02', targetName: '이지현', targetEmail: 'jihyun.lee@example.com', detail: '권한 추가: 공지사항 관리', operator: 'system_admin', operatorEmail: 'system_admin@example.com' },
  { id: 3, createdAt: '2024-05-10 11:08:34', actionType: '권한 변경', targetId: 'admin03', targetName: '박서준', targetEmail: 'seojun.park@example.com', detail: '권한 제거: 시스템 관리', operator: 'admin01', operatorEmail: 'minsu.kim@example.com' },
  { id: 4, createdAt: '2024-04-28 14:33:59', actionType: '관리자 등록', targetId: 'admin04', targetName: '최유리', targetEmail: 'yuri.choi@example.com', detail: '관리자 계정 생성 및 역할 부여: 모니터링', operator: 'admin01', operatorEmail: 'minsu.kim@example.com' },
]

const emptyDraft: AccountDraft = {
  name: '',
  email: '',
  phone: '',
  password: '',
  passwordConfirm: '',
  role: '운영 관리자',
  status: '활성',
  permissions: [...rolePermissions['운영 관리자']],
}

function accountToDraft(account: AdminAccount): AccountDraft {
  return {
    name: account.name,
    email: account.email,
    phone: account.phone,
    password: '',
    passwordConfirm: '',
    role: account.role,
    status: account.status,
    permissions: [...account.permissions],
  }
}

function currentDateTime() {
  return new Intl.DateTimeFormat('sv-SE', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    hour12: false,
  }).format(new Date())
}

function formatPhoneNumber(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 11)

  if (digits.length <= 3) return digits
  if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`
}

const namePattern = /^[가-힣A-Za-z]{2,30}$/
const emailPattern = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/
const phonePattern = /^010-\d{4}-\d{4}$/

export function AdminAccounts() {
  const [accounts, setAccounts] = useState(initialAccounts)
  const [histories, setHistories] = useState(initialHistories)
  const [mode, setMode] = useState<AccountMode>('list')
  const [selectedId, setSelectedId] = useState(initialAccounts[0].id)
  const [draft, setDraft] = useState<AccountDraft>(emptyDraft)
  const [searchTerm, setSearchTerm] = useState('')
  const [historySearch, setHistorySearch] = useState('')
  const [historyType, setHistoryType] = useState('전체')
  const [page, setPage] = useState(1)
  const [formError, setFormError] = useState('')
  const [resultText, setResultText] = useState('')
  const [isRegistering, setIsRegistering] = useState(false)

  const selectedAccount = accounts.find((account) => account.id === selectedId) ?? null
  const filteredAccounts = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase()
    return accounts.filter((account) =>
      [account.id, account.name, account.email].some((value) => value.toLowerCase().includes(keyword)),
    )
  }, [accounts, searchTerm])
  const pageSize = 4
  const pageCount = Math.max(1, Math.ceil(filteredAccounts.length / pageSize))
  const visibleAccounts = filteredAccounts.slice((page - 1) * pageSize, page * pageSize)

  const filteredHistories = useMemo(() => {
    const keyword = historySearch.trim().toLowerCase()
    return histories.filter((history) => {
      const matchesType = historyType === '전체' || history.actionType === historyType
      const matchesSearch = [history.targetId, history.targetName, history.targetEmail, history.operator, history.operatorEmail]
        .some((value) => value.toLowerCase().includes(keyword))
      return matchesType && matchesSearch
    })
  }, [histories, historySearch, historyType])

  function goToList() {
    setMode('list')
    setFormError('')
  }

  function openDetail(account: AdminAccount) {
    setSelectedId(account.id)
    setDraft(accountToDraft(account))
    setMode('detail')
  }

  function startRegistration() {
    setDraft({ ...emptyDraft, permissions: [...emptyDraft.permissions] })
    setIsRegistering(true)
    setFormError('')
    setMode('register')
  }

  function startEdit() {
    if (!selectedAccount) return
    setDraft(accountToDraft(selectedAccount))
    setIsRegistering(false)
    setFormError('')
    setMode('edit')
  }

  function validateRegistration() {
    if (!draft.name || !draft.email.trim() || !draft.phone || !draft.password) {
      setFormError('이름, 이메일, 전화번호, 비밀번호를 모두 입력해 주세요.')
      return
    }
    if (!namePattern.test(draft.name)) {
      setFormError('이름은 공백 없이 한글 또는 영문 2~30자로 입력해 주세요.')
      return
    }
    if (!emailPattern.test(draft.email)) {
      setFormError('admin@example.com과 같은 올바른 이메일을 입력해 주세요.')
      return
    }
    if (!phonePattern.test(draft.phone)) {
      setFormError('휴대전화 번호는 010으로 시작하는 숫자 11자리로 입력해 주세요.')
      return
    }
    if (draft.password.length < 8) {
      setFormError('비밀번호는 8자 이상이어야 합니다.')
      return
    }
    if (draft.password !== draft.passwordConfirm) {
      setFormError('비밀번호 확인이 일치하지 않습니다.')
      return
    }
    if (accounts.some((account) => account.email.toLowerCase() === draft.email.toLowerCase())) {
      setFormError('이미 등록된 이메일입니다.')
      return
    }
    setFormError('')
    setMode('permissions')
  }

  function changeRole(role: AdminRole) {
    setDraft((current) => ({ ...current, role, permissions: [...rolePermissions[role]] }))
  }

  function togglePermission(permission: Permission) {
    setDraft((current) => ({
      ...current,
      permissions: current.permissions.includes(permission)
        ? current.permissions.filter((item) => item !== permission)
        : [...current.permissions, permission],
    }))
  }

  function saveAccount() {
    const createdAt = currentDateTime()
    if (isRegistering) {
      const nextNumber = Math.max(...accounts.map((account) => Number(account.id.replace(/\D/g, '')) || 0)) + 1
      const nextId = `admin${String(nextNumber).padStart(2, '0')}`
      const newAccount: AdminAccount = {
        id: nextId,
        name: draft.name.trim(),
        email: draft.email.trim().toLowerCase(),
        phone: draft.phone.trim() || '-',
        password: draft.password,
        role: draft.role,
        status: draft.status,
        lastLoginAt: '-',
        createdAt,
        permissions: [...draft.permissions],
      }
      setAccounts((current) => [...current, newAccount])
      setSelectedId(nextId)
      setHistories((current) => [{
        id: Math.max(...current.map((history) => history.id), 0) + 1,
        createdAt: `${createdAt}:00`, actionType: '관리자 등록', targetId: nextId,
        targetName: newAccount.name, targetEmail: newAccount.email,
        detail: `관리자 계정 생성 및 역할 부여: ${newAccount.role}`,
        operator: 'system_admin', operatorEmail: 'system_admin@example.com',
      }, ...current])
      appendAuditRecord({ moduleCode: 'A-07', moduleName: '관리자 계정 및 권한', actionType: '관리자 등록', targetType: '관리자 계정', targetId: nextId, targetName: newAccount.name, before: '미등록', after: `${newAccount.role} / ${newAccount.status}`, summary: `관리자 계정 생성 및 권한 ${newAccount.permissions.length}개 부여`, relatedPath: '/admin/accounts', requestMethod: 'POST', requestPath: '/admin/accounts', operator: 'system_admin', operatorEmail: 'system_admin@example.com' })
      setResultText(`${newAccount.name} 관리자 계정이 성공적으로 등록되었습니다.`)
    } else if (selectedAccount) {
      const previousRole = selectedAccount.role
      const previousStatus = selectedAccount.status
      setAccounts((current) => current.map((account) => account.id === selectedAccount.id
        ? { ...account, role: draft.role, status: draft.status, permissions: [...draft.permissions] }
        : account))
      setHistories((current) => [{
        id: Math.max(...current.map((history) => history.id), 0) + 1,
        createdAt: `${createdAt}:00`, actionType: previousStatus === draft.status ? '권한 변경' : '상태 변경',
        targetId: selectedAccount.id, targetName: selectedAccount.name, targetEmail: selectedAccount.email,
        detail: `역할: ${previousRole} → ${draft.role}, 상태: ${previousStatus} → ${draft.status}, 권한 ${draft.permissions.length}개`,
        operator: 'system_admin', operatorEmail: 'system_admin@example.com',
      }, ...current])
      appendAuditRecord({ moduleCode: 'A-07', moduleName: '관리자 계정 및 권한', actionType: previousStatus === draft.status ? '관리자 권한 변경' : '관리자 상태 변경', targetType: '관리자 계정', targetId: selectedAccount.id, targetName: selectedAccount.name, before: `${previousRole} / ${previousStatus}`, after: `${draft.role} / ${draft.status}`, summary: `역할·상태 및 접근 권한 ${draft.permissions.length}개 저장`, relatedPath: '/admin/accounts', requestMethod: 'PUT', requestPath: `/admin/accounts/${selectedAccount.id}`, operator: 'system_admin', operatorEmail: 'system_admin@example.com' })
      setResultText(`${selectedAccount.name} 관리자의 권한 및 상태가 저장되었습니다.`)
    }
    setMode('result')
  }

  if (mode === 'history') {
    return (
      <section className="content-panel admin-account-panel">
        <div className="account-section-heading">
          <div><span>A-07-8</span><h2>관리자 작업 이력</h2></div>
          <button className="secondary-inline-action" type="button" onClick={goToList}>관리자 목록</button>
        </div>
        <div className="account-info-banner">관리자 계정의 권한 변경 및 주요 작업 이력이 저장됩니다.</div>
        <div className="history-filter-row">
          <label><span>작업 유형</span><select value={historyType} onChange={(event) => setHistoryType(event.target.value)}><option>전체</option><option>관리자 등록</option><option>권한 변경</option><option>상태 변경</option></select></label>
          <label><span>대상 관리자 / 작업자</span><input type="search" placeholder="이름/이메일 검색" value={historySearch} onChange={(event) => setHistorySearch(event.target.value)} /></label>
          <button type="button" onClick={() => { setHistoryType('전체'); setHistorySearch('') }}>초기화</button>
        </div>
        <div className="account-table history-table" role="table" aria-label="관리자 작업 이력">
          <div className="account-table-head" role="row"><span>날짜/시간</span><span>작업 유형</span><span>대상 관리자</span><span>변경 내용</span><span>작업자</span></div>
          {filteredHistories.map((history) => (
            <div className="account-table-row" role="row" key={history.id}>
              <span>{history.createdAt}</span><span>{history.actionType}</span>
              <span><strong>{history.targetId} ({history.targetName})</strong><small>{history.targetEmail}</small></span>
              <span>{history.detail}</span><span><strong>{history.operator}</strong><small>{history.operatorEmail}</small></span>
            </div>
          ))}
        </div>
        {filteredHistories.length === 0 && <p className="empty-state">조건에 맞는 작업 이력이 없습니다.</p>}
        <div className="account-info-banner bottom-note"><strong>안내</strong> 관리자 작업 내역은 보안 및 감사 목적으로 보관됩니다.</div>
      </section>
    )
  }

  if (mode === 'result') {
    return (
      <section className="content-panel admin-account-panel save-result-view">
        <div className="account-section-heading"><div><span>A-07-7</span><h2>저장</h2></div></div>
        <div className="save-result-card">
          <span className="save-check" aria-hidden="true">✓</span>
          <h3>저장 완료</h3><p>{resultText}</p>
          <button type="button" onClick={goToList}>확인</button>
        </div>
      </section>
    )
  }

  if (mode === 'permissions' || mode === 'edit') {
    return (
      <section className="content-panel admin-account-panel">
        <div className="account-section-heading"><div><span>{isRegistering ? 'A-07-6' : 'A-07-4'}</span><h2>{isRegistering ? '권한 및 역할 설정' : '권한 및 상태 관리'}</h2></div></div>
        <div className="account-settings-card">
          <label><span>역할</span><select value={draft.role} onChange={(event) => changeRole(event.target.value as AdminRole)}>{roleOptions.map((role) => <option key={role}>{role}</option>)}</select></label>
        </div>
        <div className="account-settings-card status-card">
          <span className="setting-title">상태</span>
          <div className="radio-row">{statusOptions.map((status) => <label key={status}><input type="radio" name="admin-status" checked={draft.status === status} onChange={() => setDraft((current) => ({ ...current, status }))} />{status}</label>)}</div>
        </div>
        <div className="account-settings-card permission-card">
          <span className="setting-title">권한 설정</span>
          <div className="permission-list">{permissions.map((permission) => <label key={permission}><input type="checkbox" checked={draft.permissions.includes(permission)} onChange={() => togglePermission(permission)} /><span>{permission}</span></label>)}</div>
        </div>
        <div className="detail-actions account-form-actions">
          <button className="secondary-action" type="button" onClick={() => setMode(isRegistering ? 'register' : 'detail')}>이전</button>
          <button type="button" onClick={saveAccount}>저장</button>
        </div>
      </section>
    )
  }

  if (mode === 'register') {
    return (
      <section className="content-panel admin-account-panel">
        <div className="account-section-heading"><div><span>A-07-5</span><h2>관리자 등록</h2></div></div>
        <div className="registration-card">
          <label><span>이름</span><input value={draft.name} maxLength={30} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value.replace(/\s/g, '') }))} placeholder="공백 없이 입력하세요." autoComplete="name" /></label>
          <label><span>이메일</span><input type="email" value={draft.email} onChange={(event) => setDraft((current) => ({ ...current, email: event.target.value.replace(/\s/g, '') }))} placeholder="admin@example.com" autoComplete="email" /></label>
          <label><span>전화번호</span><input type="tel" inputMode="numeric" value={draft.phone} maxLength={13} onChange={(event) => setDraft((current) => ({ ...current, phone: formatPhoneNumber(event.target.value) }))} placeholder="010-0000-0000" autoComplete="tel" /></label>
          <label><span>비밀번호</span><input type="password" value={draft.password} onChange={(event) => setDraft((current) => ({ ...current, password: event.target.value }))} placeholder="8자 이상 입력하세요." /></label>
          <label><span>비밀번호 확인</span><input type="password" value={draft.passwordConfirm} onChange={(event) => setDraft((current) => ({ ...current, passwordConfirm: event.target.value }))} placeholder="비밀번호를 다시 입력하세요." /></label>
          {formError && <p className="account-form-error" role="alert">{formError}</p>}
          <div className="detail-actions account-form-actions"><button className="secondary-action" type="button" onClick={goToList}>취소</button><button type="button" onClick={validateRegistration}>다음</button></div>
        </div>
      </section>
    )
  }

  if (mode === 'detail' && selectedAccount) {
    return (
      <section className="content-panel admin-account-panel">
        <div className="account-section-heading">
          <div><span>A-07-3</span><h2>관리자 상세 정보</h2></div>
          <button className="secondary-inline-action" type="button" onClick={goToList}>목록으로</button>
        </div>
        <div className="account-detail-grid">
          <section className="account-detail-card"><h3>기본 정보</h3><dl>
            <div><dt>ID</dt><dd>{selectedAccount.id}</dd></div><div><dt>이름</dt><dd>{selectedAccount.name}</dd></div>
            <div><dt>이메일</dt><dd>{selectedAccount.email}</dd></div><div><dt>전화번호</dt><dd>{selectedAccount.phone}</dd></div>
            <div><dt>역할</dt><dd>{selectedAccount.role}</dd></div><div><dt>상태</dt><dd><em data-status={selectedAccount.status}>{selectedAccount.status}</em></dd></div>
            <div><dt>최근 접속일</dt><dd>{selectedAccount.lastLoginAt}</dd></div><div><dt>등록일</dt><dd>{selectedAccount.createdAt}</dd></div>
          </dl></section>
          <section className="account-detail-card permission-summary"><h3>권한 요약</h3>{permissions.map((permission) => <div key={permission}><span>{permission}</span><strong>{selectedAccount.permissions.includes(permission) ? 'O' : 'X'}</strong></div>)}</section>
        </div>
        <div className="detail-actions account-form-actions"><button type="button" onClick={startEdit}>권한 및 상태 변경</button></div>
      </section>
    )
  }

  return (
    <section className="content-panel admin-account-panel">
      <div className="account-section-heading">
        <div><span>A-07-1</span><h2>관리자 계정 관리</h2></div>
        <div className="account-heading-actions"><button className="primary-action" type="button" onClick={startRegistration}>＋ 관리자 등록</button></div>
      </div>
      <div className="account-search"><label><span className="sr-only">관리자 검색</span><input type="search" placeholder="이름/이메일 검색" value={searchTerm} onChange={(event) => { setSearchTerm(event.target.value); setPage(1) }} /></label></div>
      <div className="account-table account-list-table" role="table" aria-label="관리자 계정 목록">
        <div className="account-table-head" role="row"><span>ID</span><span>이름</span><span>이메일</span><span>역할</span><span>상태</span><span>최근 접속일</span><span>등록일</span><span>작업</span></div>
        {visibleAccounts.map((account) => <div className="account-table-row" role="row" key={account.id}>
          <span>{account.id}</span><span>{account.name}</span><span>{account.email}</span><span>{account.role}</span><span><em data-status={account.status}>{account.status}</em></span><span>{account.lastLoginAt}</span><span>{account.createdAt.split(' ')[0]}</span><span><button type="button" onClick={() => openDetail(account)}>상세</button></span>
        </div>)}
      </div>
      {visibleAccounts.length === 0 && <p className="empty-state">검색 결과가 없습니다.</p>}
      <div className="account-pagination" aria-label="페이지 이동"><button disabled={page === 1} onClick={() => setPage(1)}>«</button><button disabled={page === 1} onClick={() => setPage((current) => current - 1)}>‹</button>{Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => <button className={number === page ? 'active' : ''} key={number} onClick={() => setPage(number)}>{number}</button>)}<button disabled={page === pageCount} onClick={() => setPage((current) => current + 1)}>›</button><button disabled={page === pageCount} onClick={() => setPage(pageCount)}>»</button></div>
    </section>
  )
}
