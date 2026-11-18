import { useEffect, useMemo, useState } from 'react'
import {
  createAdminAccountApi,
  deleteAdminUserApi,
  getAdminUsers,
  getCognitoMismatchReportApi,
  updateAdminUserPermissionsApi,
  updateAdminUserRoles,
  updateAdminUserStatus,
  type AdminApiUser,
  type CognitoMismatchReport,
  type RdsMismatchUser,
} from '../api/adminApi'
import { appendAuditRecord } from '../state/adminAudit'

type AdminRole = '최고 관리자' | '운영 관리자' | '고객 지원' | '모니터링'
type AdminStatus = '활성' | '비활성' | '탈퇴'
type Permission =
  | '대시보드 조회'
  | '문의/신고 관리'
  | '로그 관리'
  | '공지사항 관리'
  | '사용자 관리'
  | '관리자 계정 및 권한'
  | '코칭 콘텐츠 관리'
  | '푸시알림 관리'
  | '시스템 관리'
  | '작업 이력 조회'
type AccountMode = 'list' | 'detail' | 'register' | 'permissions' | 'edit' | 'result' | 'history' | 'cognito-audit'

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
  actionType: '관리자 등록' | '권한 변경' | '상태 변경' | '계정 삭제'
  targetId: string
  targetName: string
  targetEmail: string
  detail: string
  operator: string
  operatorEmail: string
}

const permissions: Permission[] = [
  '대시보드 조회',
  '문의/신고 관리',
  '로그 관리',
  '공지사항 관리',
  '사용자 관리',
  '관리자 계정 및 권한',
  '코칭 콘텐츠 관리',
  '푸시알림 관리',
  '시스템 관리',
  '작업 이력 조회',
]

const permissionCodeMap: Record<Permission, string> = {
  '대시보드 조회': 'DASHBOARD_READ',
  '문의/신고 관리': 'INQUIRY_MANAGE',
  '로그 관리': 'ERROR_LOG_MANAGE',
  '공지사항 관리': 'NOTICE_MANAGE',
  '사용자 관리': 'USER_MANAGE',
  '관리자 계정 및 권한': 'ADMIN_ACCOUNT_MANAGE',
  '코칭 콘텐츠 관리': 'COACHING_MANAGE',
  '푸시알림 관리': 'PUSH_MANAGE',
  '시스템 관리': 'SERVICE_SETTING',
  '작업 이력 조회': 'AUDIT_LOG_READ',
}

const codeToPermissionMap: Record<string, Permission> = Object.fromEntries(
  permissions.map((label) => [permissionCodeMap[label], label]),
) as Record<string, Permission>

const roleOptions: AdminRole[] = ['최고 관리자', '운영 관리자', '고객 지원', '모니터링']
const statusOptions: AdminStatus[] = ['활성', '비활성', '탈퇴']

const rolePermissions: Record<AdminRole, Permission[]> = {
  '최고 관리자': [...permissions],
  '운영 관리자': [
    '대시보드 조회',
    '문의/신고 관리',
    '공지사항 관리',
    '사용자 관리',
    '코칭 콘텐츠 관리',
    '푸시알림 관리',
    '시스템 관리',
    '작업 이력 조회',
  ],
  '고객 지원': [
    '대시보드 조회',
    '문의/신고 관리',
    '공지사항 관리',
    '사용자 관리',
    '작업 이력 조회',
  ],
  모니터링: ['대시보드 조회', '로그 관리', '시스템 관리', '작업 이력 조회'],
}

const roleCodes: Record<AdminRole, string> = {
  '최고 관리자': 'SUPER_ADMIN',
  '운영 관리자': 'ADMIN',
  '고객 지원': 'CS_ADMIN',
  모니터링: 'MONITORING_ADMIN',
}

function roleFromCodes(roles: string[] | null): AdminRole {
  if (roles?.some((r) => r === 'SUPER_ADMIN' || r === 'ROLE_SUPER_ADMIN')) return '최고 관리자'
  if (roles?.some((r) => r === 'CS_ADMIN' || r === 'ROLE_CS_ADMIN')) return '고객 지원'
  if (roles?.some((r) => r === 'MONITORING_ADMIN' || r === 'ROLE_MONITORING_ADMIN')) return '모니터링'
  return '운영 관리자'
}

function parsePermissionsFromApi(rawPermissions: string[] | null, role: AdminRole): Permission[] {
  if (role === '최고 관리자') {
    return [...permissions]
  }
  if (!rawPermissions || rawPermissions.length === 0) {
    return [...rolePermissions[role]]
  }
  const resolved = rawPermissions
    .map((item) => codeToPermissionMap[item] ?? (permissions.includes(item as Permission) ? (item as Permission) : null))
    .filter((item): item is Permission => item !== null)
  const unique = Array.from(new Set(resolved))
  return unique.length > 0 ? unique : [...rolePermissions[role]]
}

function mapApiAccount(user: AdminApiUser): AdminAccount {
  const role = roleFromCodes(user.roles)
  return {
    id: user.userId,
    name: user.nickname ?? '-',
    email: user.email,
    phone: '-',
    password: '',
    role,
    status: user.status === 'INACTIVE' || user.status === 'BANNED' ? '비활성' : user.status === 'WITHDRAWN' ? '탈퇴' : '활성',
    lastLoginAt: user.lastLoginAt?.replace('T', ' ').slice(0, 16) ?? '-',
    createdAt: user.createdAt?.replace('T', ' ').slice(0, 16) ?? '-',
    permissions: parsePermissionsFromApi(user.permissions, role),
  }
}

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
const passwordGuide = '비밀번호는 8자 이상이며 영문 대문자, 소문자, 숫자, 특수문자를 각각 1개 이상 포함해야 합니다.'

function passwordValidationMessage(password: string) {
  if (password.length < 8) return passwordGuide
  if (!/[A-Z]/.test(password)) return passwordGuide
  if (!/[a-z]/.test(password)) return passwordGuide
  if (!/\d/.test(password)) return passwordGuide
  if (!/[^A-Za-z0-9\s]/.test(password)) return passwordGuide
  if (/\s/.test(password)) return '비밀번호에는 공백을 사용할 수 없습니다.'
  return ''
}

function registrationErrorMessage(error: unknown) {
  if (!(error instanceof Error)) return '관리자 계정을 등록하지 못했습니다.'

  const message = error.message.toLowerCase()
  if (message.includes('invalidpassword') || message.includes('password') || message.includes('비밀번호')) {
    return passwordGuide
  }
  if (message.includes('usernameexists') || message.includes('already exists') || message.includes('이미')) {
    return '이미 등록된 이메일입니다.'
  }
  return error.message
}

export function AdminAccounts() {
  const [accounts, setAccounts] = useState<AdminAccount[]>([])
  const [histories, setHistories] = useState<AdminHistory[]>([])
  const [mode, setMode] = useState<AccountMode>('list')
  const [selectedId, setSelectedId] = useState('')
  const [draft, setDraft] = useState<AccountDraft>(emptyDraft)
  const [searchTerm, setSearchTerm] = useState('')
  const [historySearch, setHistorySearch] = useState('')
  const [historyType, setHistoryType] = useState('전체')
  const [page, setPage] = useState(1)
  const [formError, setFormError] = useState('')
  const [resultText, setResultText] = useState('')
  const [isRegistering, setIsRegistering] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [detailError, setDetailError] = useState('')
  const [mismatchReport, setMismatchReport] = useState<CognitoMismatchReport | null>(null)
  const [isLoadingAudit, setIsLoadingAudit] = useState(false)
  const [auditError, setAuditError] = useState('')
  const [deletingUserId, setDeletingUserId] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    getAdminUsers(controller.signal)
      .then((pageData) => {
        const adminAccounts = pageData.content
          .filter((user) => user.roles?.some((role) => role !== 'USER'))
          .map(mapApiAccount)
        setAccounts(adminAccounts)
        setSelectedId(adminAccounts[0]?.id ?? '')
        setLoadError('')
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setAccounts([])
        setLoadError(error instanceof Error ? error.message : '관리자 목록을 불러오지 못했습니다.')
      })
      .finally(() => setIsLoading(false))

    return () => controller.abort()
  }, [])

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
    setDetailError('')
  }

  function openDetail(account: AdminAccount) {
    setSelectedId(account.id)
    setDraft(accountToDraft(account))
    setDetailError('')
    setMode('detail')
  }

  async function openCognitoAudit() {
    setMode('cognito-audit')
    setAuditError('')
    setIsLoadingAudit(true)
    try {
      const report = await getCognitoMismatchReportApi()
      setMismatchReport(report)
    } catch (error) {
      setAuditError(error instanceof Error ? error.message : 'Cognito 정합성 리포트를 불러오지 못했습니다.')
    } finally {
      setIsLoadingAudit(false)
    }
  }

  async function deleteRdsAccount(userId: string, displayName: string, email: string, returnMode: 'list' | 'cognito-audit') {
    if (!window.confirm(`'${displayName}' (${email}) 계정을 RDS에서 영구 삭제하시겠습니까?\n작성된 공지사항 및 문의 답변은 활성 최고 관리자에게 승계됩니다.`)) {
      return
    }
    setDeletingUserId(userId)
    setDetailError('')
    setAuditError('')
    try {
      const res = await deleteAdminUserApi(userId)
      const createdAt = currentDateTime()
      setAccounts((current) => current.filter((account) => account.id !== userId))
      setHistories((current) => [{
        id: Math.max(...current.map((history) => history.id), 0) + 1,
        createdAt: `${createdAt}:00`,
        actionType: '계정 삭제',
        targetId: userId,
        targetName: displayName,
        targetEmail: email,
        detail: `RDS 영구 삭제 (공지 이관 ${res.reassignedNotices}건, 답변 이관 ${res.reassignedInquiryComments}건)`,
        operator: '현재 관리자',
        operatorEmail: '-',
      }, ...current])
      if (returnMode === 'cognito-audit') {
        const refreshed = await getCognitoMismatchReportApi()
        setMismatchReport(refreshed)
      } else {
        setResultText(`${email} 계정이 RDS에서 영구 삭제되었습니다.`)
        setMode('result')
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : '계정 삭제에 실패했습니다.'
      if (returnMode === 'cognito-audit') {
        setAuditError(message)
      } else {
        setDetailError(message)
      }
    } finally {
      setDeletingUserId('')
    }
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
    if (!draft.name || !draft.email.trim() || !draft.password) {
      setFormError('이름, 이메일, 비밀번호를 모두 입력해 주세요.')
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
    if (draft.phone && !phonePattern.test(draft.phone)) {
      setFormError('휴대전화 번호는 010으로 시작하는 숫자 11자리로 입력해 주세요.')
      return
    }
    const passwordError = passwordValidationMessage(draft.password)
    if (passwordError) {
      setFormError(passwordError)
      return
    }
    const cognitoPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/
    if (!cognitoPasswordRegex.test(draft.password)) {
      setFormError('비밀번호는 대문자, 소문자, 숫자, 특수문자(@$!%*?&)를 포함하여 8자 이상이어야 합니다. (예: Admin1234!)')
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

  async function saveAccount() {
    const createdAt = currentDateTime()
    const mappedPermCodes = draft.permissions.map((p) => permissionCodeMap[p]).filter(Boolean)

    if (isRegistering) {
      let newAccount: AdminAccount
      try {
        const created = await createAdminAccountApi({
          name: draft.name.trim(),
          email: draft.email.trim().toLowerCase(),
          password: draft.password,
          roles: [roleCodes[draft.role]],
          permissions: mappedPermCodes,
        })
        newAccount = mapApiAccount(created)
      } catch (error) {
        setFormError(registrationErrorMessage(error))
        return
      }
      setAccounts((current) => [...current, newAccount])
      setSelectedId(newAccount.id)
      setHistories((current) => [{
        id: Math.max(...current.map((history) => history.id), 0) + 1,
        createdAt: `${createdAt}:00`, actionType: '관리자 등록', targetId: newAccount.id,
        targetName: newAccount.name, targetEmail: newAccount.email,
        detail: `관리자 계정 생성 및 역할 부여: ${newAccount.role}`,
        operator: '현재 관리자', operatorEmail: '-',
      }, ...current])
      appendAuditRecord({ moduleCode: 'A-07', moduleName: '관리자 계정 및 권한', actionType: '관리자 등록', targetType: '관리자 계정', targetId: newAccount.id, targetName: newAccount.name, before: '미등록', after: `${newAccount.role} / ${newAccount.status}`, summary: `관리자 계정 생성 및 역할 부여`, relatedPath: '/admin/accounts', requestMethod: 'POST', requestPath: '/api/admin/users', operator: '현재 관리자', operatorEmail: '-' })
      setResultText(`${newAccount.name} 관리자 계정이 성공적으로 등록되었습니다.`)
    } else if (selectedAccount) {
      const previousRole = selectedAccount.role
      const previousStatus = selectedAccount.status
      try {
        await Promise.all([
          updateAdminUserRoles(selectedAccount.id, [roleCodes[draft.role]]),
          updateAdminUserStatus(selectedAccount.id, draft.status === '비활성' ? 'INACTIVE' : draft.status === '탈퇴' ? 'WITHDRAWN' : 'ACTIVE'),
          updateAdminUserPermissionsApi(selectedAccount.id, mappedPermCodes),
        ])
      } catch (error) {
        setFormError(error instanceof Error ? error.message : '관리자 정보를 저장하지 못했습니다.')
        return
      }
      setAccounts((current) => current.map((account) => account.id === selectedAccount.id
        ? { ...account, role: draft.role, status: draft.status, permissions: [...draft.permissions] }
        : account))
      setHistories((current) => [{
        id: Math.max(...current.map((history) => history.id), 0) + 1,
        createdAt: `${createdAt}:00`, actionType: previousStatus === draft.status ? '권한 변경' : '상태 변경',
        targetId: selectedAccount.id, targetName: selectedAccount.name, targetEmail: selectedAccount.email,
        detail: `역할: ${previousRole} → ${draft.role}, 상태: ${previousStatus} → ${draft.status}, 권한 ${draft.permissions.length}개`,
        operator: '현재 관리자', operatorEmail: '-',
      }, ...current])
      appendAuditRecord({ moduleCode: 'A-07', moduleName: '관리자 계정 및 권한', actionType: previousStatus === draft.status ? '관리자 권한 변경' : '관리자 상태 변경', targetType: '관리자 계정', targetId: selectedAccount.id, targetName: selectedAccount.name, before: `${previousRole} / ${previousStatus}`, after: `${draft.role} / ${draft.status}`, summary: `역할·상태 저장`, relatedPath: '/admin/accounts', requestMethod: 'PUT', requestPath: `/api/admin/users/${selectedAccount.id}`, operator: '현재 관리자', operatorEmail: '-' })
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
          <label><span>작업 유형</span><select value={historyType} onChange={(event) => setHistoryType(event.target.value)}><option>전체</option><option>관리자 등록</option><option>권한 변경</option><option>상태 변경</option><option>계정 삭제</option></select></label>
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
        {formError && <p className="account-form-error" role="alert" style={{ color: '#e53e3e', margin: '12px 0 0', fontWeight: 'bold' }}>{formError}</p>}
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
          <label><span>비밀번호</span><input type="password" value={draft.password} onChange={(event) => setDraft((current) => ({ ...current, password: event.target.value }))} placeholder="대·소문자, 숫자, 특수문자 포함 8자 이상" aria-describedby="admin-password-guide" /></label>
          <p className="account-password-guide" id="admin-password-guide">{passwordGuide}</p>
          <label><span>비밀번호 확인</span><input type="password" value={draft.passwordConfirm} onChange={(event) => setDraft((current) => ({ ...current, passwordConfirm: event.target.value }))} placeholder="비밀번호를 다시 입력하세요." /></label>
          {formError && <p className="account-form-error" role="alert">{formError}</p>}
          <div className="detail-actions account-form-actions"><button className="secondary-action" type="button" onClick={goToList}>취소</button><button type="button" onClick={validateRegistration}>다음</button></div>
        </div>
      </section>
    )
  }

  if (mode === 'cognito-audit') {
    const mismatches: RdsMismatchUser[] = mismatchReport?.rdsMismatches ?? []
    return (
      <section className="content-panel admin-account-panel">
        <div className="account-section-heading">
          <div><span>A-07-9</span><h2>Cognito ↔ RDS 계정 정합성 감사</h2></div>
          <div className="account-heading-actions">
            <button className="secondary-inline-action" type="button" onClick={openCognitoAudit} disabled={isLoadingAudit}>새로고침</button>
            <button className="secondary-inline-action" type="button" onClick={goToList}>목록으로</button>
          </div>
        </div>
        {mismatchReport && (
          <div className="audit-summary-grid">
            <article><span>RDS 전체 계정</span><strong>{mismatchReport.totalRdsUsers}</strong></article>
            <article><span>Cognito 전체 계정</span><strong>{mismatchReport.totalCognitoUsers}</strong></article>
            <article><span>Cognito 미존재</span><strong>{mismatchReport.missingInCognitoCount}</strong></article>
            <article><span>UUID 불일치</span><strong>{mismatchReport.uuidSubMismatchCount}</strong></article>
            <article><span>Cognito 단독 존재</span><strong>{mismatchReport.onlyInCognitoCount}</strong></article>
          </div>
        )}
        {auditError && <p className="account-form-error" role="alert" style={{ color: '#e53e3e', margin: '0 0 14px', fontWeight: 'bold' }}>{auditError}</p>}
        {isLoadingAudit ? (
          <p className="empty-state">Cognito 사용자 목록과 RDS 계정을 대조하는 중입니다.</p>
        ) : (
          <div className="account-table cognito-audit-table" role="table" aria-label="불일치 계정 목록">
            <div className="account-table-head" role="row">
              <span>불일치 유형</span><span>이메일 / ID</span><span>이름 / 역할</span><span>연관 데이터</span><span>작업</span>
            </div>
            {mismatches.map((item) => (
              <div className="account-table-row" role="row" key={item.userId}>
                <span><em>{item.mismatchType}</em></span>
                <span><strong>{item.email}</strong><small>{item.userId}{item.cognitoSub ? ` → ${item.cognitoSub}` : ''}</small></span>
                <span><strong>{item.nickname ?? '-'}</strong><small>{item.roles?.join(', ') || 'USER'}</small></span>
                <span>
                  <small>
                    공지 {item.relatedCounts.notices} · 문의 {item.relatedCounts.inquiries} · 답변 {item.relatedCounts.inquiryComments} · 분석 {item.relatedCounts.analysisResults}
                  </small>
                </span>
                <span>
                  <button
                    className="danger-action"
                    type="button"
                    disabled={deletingUserId === item.userId}
                    onClick={() => deleteRdsAccount(item.userId, item.nickname ?? item.email, item.email, 'cognito-audit')}
                  >
                    {deletingUserId === item.userId ? '삭제 중' : 'RDS 삭제'}
                  </button>
                </span>
              </div>
            ))}
          </div>
        )}
        {!isLoadingAudit && mismatches.length === 0 && !auditError && (
          <p className="empty-state">RDS와 Cognito 간 불일치 계정이 없습니다.</p>
        )}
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
        {detailError && <p className="account-form-error" role="alert" style={{ color: '#e53e3e', margin: '12px 0 0', fontWeight: 'bold' }}>{detailError}</p>}
        <div className="detail-actions account-form-actions">
          <button
            className="danger-action"
            type="button"
            disabled={deletingUserId === selectedAccount.id}
            onClick={() => deleteRdsAccount(selectedAccount.id, selectedAccount.name, selectedAccount.email, 'list')}
          >
            {deletingUserId === selectedAccount.id ? '삭제 중...' : 'RDS 계정 삭제'}
          </button>
          <button type="button" onClick={startEdit}>권한 및 상태 변경</button>
        </div>
      </section>
    )
  }

  return (
    <section className="content-panel admin-account-panel">
      <div className="account-section-heading">
        <div><span>A-07-1</span><h2>관리자 계정 관리</h2></div>
        <div className="account-heading-actions">
          <button className="secondary-inline-action" type="button" onClick={openCognitoAudit}>Cognito 정합성 감사</button>
          <button className="primary-action" type="button" onClick={startRegistration}>＋ 관리자 등록</button>
        </div>
      </div>
      <div className="account-search"><label><span className="sr-only">관리자 검색</span><input type="search" placeholder="이름/이메일 검색" value={searchTerm} onChange={(event) => { setSearchTerm(event.target.value); setPage(1) }} /></label></div>
      <div className="account-table account-list-table" role="table" aria-label="관리자 계정 목록">
        <div className="account-table-head" role="row"><span>ID</span><span>이름</span><span>이메일</span><span>역할</span><span>상태</span><span>최근 접속일</span><span>등록일</span><span>작업</span></div>
        {visibleAccounts.map((account) => <div className="account-table-row" role="row" key={account.id}>
          <span>{account.id}</span><span>{account.name}</span><span>{account.email}</span><span>{account.role}</span><span><em data-status={account.status}>{account.status}</em></span><span>{account.lastLoginAt}</span><span>{account.createdAt.split(' ')[0]}</span><span><button type="button" onClick={() => openDetail(account)}>상세</button></span>
        </div>)}
      </div>
      {isLoading && <p className="empty-state">관리자 목록을 불러오는 중입니다.</p>}
      {loadError && <p className="empty-state">{loadError}</p>}
      {visibleAccounts.length === 0 && <p className="empty-state">검색 결과가 없습니다.</p>}
      <div className="account-pagination" aria-label="페이지 이동"><button disabled={page === 1} onClick={() => setPage(1)}>«</button><button disabled={page === 1} onClick={() => setPage((current) => current - 1)}>‹</button>{Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => <button className={number === page ? 'active' : ''} key={number} onClick={() => setPage(number)}>{number}</button>)}<button disabled={page === pageCount} onClick={() => setPage((current) => current + 1)}>›</button><button disabled={page === pageCount} onClick={() => setPage(pageCount)}>»</button></div>
    </section>
  )
}
