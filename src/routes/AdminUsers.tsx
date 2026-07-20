import { useEffect, useMemo, useState } from 'react'
import { appendAuditRecord } from '../state/adminAudit'

type UserStatus = '활성' | '비활성' | '탈퇴'
type StatusFilter = '전체' | UserStatus
type UserMode = 'list' | 'detail' | 'status-check' | 'status-select' | 'reason' | 'result'
type ReasonCategory = '사용자 요청' | '정책 위반' | '장기 미접속' | '관리 목적'

interface AdminUser {
  id: string
  name: string
  email: string
  phone: string
  status: UserStatus
  joinedAt: string
  lastLoginAt: string
  lastLoginIp: string
  accountType: string
  signupPath: string
  service: string
  language: string
  notification: string
  loginCount: number
  recentLoginCount: number
  inquiryCount: number
  noticeReadCount: number
}

interface ApiUser {
  userId: string
  email: string
  nickname: string | null
  birthDate: string | null
  height: number | null
  weight: number | null
  healthGoal: string | null
  status: string | null
  phone: string | null
  createdAt: string | null
  lastLoginAt: string | null
  lastLoginIp: string | null
}

interface ApiResponse<T> {
  status: number
  message: string
  data: T
}

function mapApiUser(user: ApiUser): AdminUser {
  return {
    id: user.userId,
    name: user.nickname ?? '-',
    email: user.email,
    phone: user.phone ?? '-',
    status: user.status === 'INACTIVE' ? '비활성' : user.status === 'WITHDRAWN' ? '탈퇴' : '활성',
    joinedAt: user.createdAt?.replace('T', ' ').slice(0, 16) ?? '-',
    lastLoginAt: user.lastLoginAt?.replace('T', ' ').slice(0, 16) ?? '-',
    lastLoginIp: user.lastLoginIp ?? '-',
    accountType: '일반 사용자',
    signupPath: '-',
    service: '-',
    language: '한국어',
    notification: '-',
    loginCount: 0,
    recentLoginCount: 0,
    inquiryCount: 0,
    noticeReadCount: 0,
  }
}

interface StatusDraft {
  nextStatus: UserStatus
  reasonCategory: ReasonCategory
  appliedAt: string
  memo: string
}

interface UserHistory {
  id: number
  userId: string
  userName: string
  previousStatus: UserStatus
  nextStatus: UserStatus
  reasonCategory: ReasonCategory
  memo: string
  operator: string
  createdAt: string
}

const initialUsers: AdminUser[] = [
  {
    id: 'user001',
    name: '김민지',
    email: 'minji.kim@example.com',
    phone: '010-1234-5678',
    status: '활성',
    joinedAt: '2024-04-10',
    lastLoginAt: '2024-05-20 09:15',
    lastLoginIp: '203.0.113.45',
    accountType: '일반 사용자',
    signupPath: '웹 이메일 회원가입',
    service: '웹 서비스',
    language: '한국어',
    notification: '이메일, 푸시',
    loginCount: 18,
    recentLoginCount: 6,
    inquiryCount: 2,
    noticeReadCount: 12,
  },
  {
    id: 'user002',
    name: '이준호',
    email: 'junho.lee@example.com',
    phone: '010-2345-6789',
    status: '활성',
    joinedAt: '2024-03-22',
    lastLoginAt: '2024-05-19 16:42',
    lastLoginIp: '203.0.113.52',
    accountType: '프리미엄 사용자',
    signupPath: 'Android 앱 회원가입',
    service: 'Android 앱',
    language: '한국어',
    notification: '푸시',
    loginCount: 41,
    recentLoginCount: 11,
    inquiryCount: 1,
    noticeReadCount: 8,
  },
  {
    id: 'user003',
    name: '박서연',
    email: 'seoyeon.park@example.com',
    phone: '010-3456-7890',
    status: '비활성',
    joinedAt: '2024-02-15',
    lastLoginAt: '2024-05-10 11:08',
    lastLoginIp: '203.0.113.61',
    accountType: '일반 사용자',
    signupPath: '웹 이메일 회원가입',
    service: '웹 서비스',
    language: '한국어',
    notification: '이메일',
    loginCount: 9,
    recentLoginCount: 1,
    inquiryCount: 0,
    noticeReadCount: 5,
  },
  {
    id: 'user004',
    name: '최지훈',
    email: 'jihoon.choi@example.com',
    phone: '010-4567-8901',
    status: '탈퇴',
    joinedAt: '2024-01-05',
    lastLoginAt: '2024-04-28 14:33',
    lastLoginIp: '203.0.113.74',
    accountType: '일반 사용자',
    signupPath: 'Android 앱 회원가입',
    service: 'Android 앱',
    language: '한국어',
    notification: '수신 안 함',
    loginCount: 27,
    recentLoginCount: 0,
    inquiryCount: 3,
    noticeReadCount: 10,
  },
]

const statusFilters: StatusFilter[] = ['전체', '활성', '비활성', '탈퇴']
const statusOptions: UserStatus[] = ['활성', '비활성', '탈퇴']
const reasonCategories: ReasonCategory[] = ['사용자 요청', '정책 위반', '장기 미접속', '관리 목적']

function createDraft(user: AdminUser): StatusDraft {
  return {
    nextStatus: user.status,
    reasonCategory: '사용자 요청',
    appliedAt: '2024-05-20 14:30',
    memo: '',
  }
}

export function AdminUsers() {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [histories, setHistories] = useState<UserHistory[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('전체')
  const [mode, setMode] = useState<UserMode>('list')
  const [selectedUserId, setSelectedUserId] = useState(initialUsers[0].id)
  const [draft, setDraft] = useState<StatusDraft>(() => createDraft(initialUsers[0]))
  const [lastHistory, setLastHistory] = useState<UserHistory | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadUsers() {
      try {
        const response = await fetch('/api/users', { signal: controller.signal })

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }

        const body = (await response.json()) as ApiResponse<ApiUser[]>
        const apiUsers = body.data
        setUsers(apiUsers.map(mapApiUser))
        setLoadError(null)
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return
        }

        setUsers([])
        setLoadError('사용자 목록을 불러오지 못했습니다. 백엔드 서버를 확인해 주세요.')
      } finally {
        setIsLoading(false)
      }
    }

    void loadUsers()

    return () => controller.abort()
  }, [])

  const filteredUsers = useMemo(() => {
    const normalizedSearchTerm = searchTerm.trim().toLowerCase()

    return users.filter((user) => {
      const matchesSearchTerm =
        user.id.toLowerCase().includes(normalizedSearchTerm) ||
        user.name.toLowerCase().includes(normalizedSearchTerm) ||
        user.email.toLowerCase().includes(normalizedSearchTerm)
      const matchesStatus = statusFilter === '전체' || user.status === statusFilter

      return matchesSearchTerm && matchesStatus
    })
  }, [users, searchTerm, statusFilter])

  const selectedUser = users.find((user) => user.id === selectedUserId) ?? null

  function selectUser(user: AdminUser, nextMode: UserMode = 'detail') {
    setSelectedUserId(user.id)
    setDraft(createDraft(user))
    setLastHistory(null)
    setMode(nextMode)
  }

  function resetFilters() {
    setSearchTerm('')
    setStatusFilter('전체')
  }

  function saveStatusChange() {
    if (!selectedUser) {
      return
    }

    const history: UserHistory = {
      id: histories.length + 1,
      userId: selectedUser.id,
      userName: selectedUser.name,
      previousStatus: selectedUser.status,
      nextStatus: draft.nextStatus,
      reasonCategory: draft.reasonCategory,
      memo: draft.memo.trim() || `${draft.reasonCategory}에 따른 사용자 상태 변경`,
      operator: '관리자',
      createdAt: draft.appliedAt,
    }

    setUsers((currentUsers) =>
      currentUsers.map((user) =>
        user.id === selectedUser.id ? { ...user, status: draft.nextStatus } : user,
      ),
    )
    setHistories((currentHistories) => [history, ...currentHistories])
    appendAuditRecord({ moduleCode: 'A-06', moduleName: '사용자 관리', actionType: '사용자 상태 변경', targetType: '사용자', targetId: selectedUser.id, targetName: selectedUser.name, before: selectedUser.status, after: draft.nextStatus, summary: history.memo, relatedPath: '/admin/users', requestMethod: 'PUT', requestPath: `/admin/users/${selectedUser.id}/status`, memo: `${draft.reasonCategory}: ${history.memo}` })
    setLastHistory(history)
    setMode('result')
  }

  if (!selectedUser && mode !== 'list') {
    return (
      <section className="content-panel">
        <p className="empty-state">선택한 사용자를 찾을 수 없습니다.</p>
      </section>
    )
  }

  if (mode === 'detail' && selectedUser) {
    return (
      <section className="content-panel standalone-panel">
        <div className="detail-header">
          <div>
            <span>A-06-3</span>
            <h2>사용자 상세</h2>
          </div>
          <em data-status={selectedUser.status}>{selectedUser.status}</em>
        </div>

        <section className="user-summary-card" aria-label="사용자 요약">
          <div>
            <span>사용자 ID</span>
            <strong>{selectedUser.id}</strong>
          </div>
          <div>
            <span>이름</span>
            <strong>{selectedUser.name}</strong>
          </div>
          <div>
            <span>이메일</span>
            <strong>{selectedUser.email}</strong>
          </div>
          <div>
            <span>상태</span>
            <em data-status={selectedUser.status}>{selectedUser.status}</em>
          </div>
          <div>
            <span>가입일</span>
            <strong>{selectedUser.joinedAt}</strong>
          </div>
          <div>
            <span>최근 접속</span>
            <strong>{selectedUser.lastLoginAt}</strong>
          </div>
        </section>

        <div className="info-grid">
          <section>
            <h3>기본 정보</h3>
            <dl>
              <div><dt>닉네임</dt><dd>{selectedUser.name}</dd></div>
              <div><dt>전화번호</dt><dd>{selectedUser.phone}</dd></div>
              <div><dt>가입 경로</dt><dd>{selectedUser.signupPath}</dd></div>
              <div><dt>이용 서비스</dt><dd>{selectedUser.service}</dd></div>
              <div><dt>언어 설정</dt><dd>{selectedUser.language}</dd></div>
              <div><dt>알림 수신</dt><dd>{selectedUser.notification}</dd></div>
            </dl>
          </section>
          <section>
            <h3>계정 정보</h3>
            <dl>
              <div><dt>계정 유형</dt><dd>{selectedUser.accountType}</dd></div>
              <div><dt>비밀번호 변경일</dt><dd>{selectedUser.joinedAt}</dd></div>
              <div><dt>최근 로그인 IP</dt><dd>{selectedUser.lastLoginIp}</dd></div>
              <div><dt>이메일 인증</dt><dd>완료</dd></div>
              <div><dt>휴대폰 인증</dt><dd>완료</dd></div>
              <div><dt>2단계 인증</dt><dd>미사용</dd></div>
            </dl>
          </section>
          <section>
            <h3>활동 요약</h3>
            <dl>
              <div><dt>총 로그인 횟수</dt><dd>{selectedUser.loginCount}회</dd></div>
              <div><dt>최근 30일 로그인</dt><dd>{selectedUser.recentLoginCount}회</dd></div>
              <div><dt>문의/신고 작성</dt><dd>{selectedUser.inquiryCount}건</dd></div>
              <div><dt>공지사항 확인</dt><dd>{selectedUser.noticeReadCount}회</dd></div>
              <div><dt>마지막 활동</dt><dd>{selectedUser.lastLoginAt}</dd></div>
            </dl>
          </section>
        </div>

        <div className="detail-actions">
          <button className="secondary-action" type="button" onClick={() => setMode('list')}>
            목록으로
          </button>
          <button type="button" onClick={() => setMode('status-check')}>
            상태 확인
          </button>
        </div>
      </section>
    )
  }

  if (mode === 'status-check' && selectedUser) {
    return (
      <section className="content-panel standalone-panel">
        <div className="detail-header">
          <div>
            <span>A-06-4</span>
            <h2>사용자 상태 확인</h2>
          </div>
        </div>

        <section className="detail-content">
          <h3>선택한 사용자 정보</h3>
          <p>{selectedUser.id} · {selectedUser.name} · {selectedUser.email}</p>
        </section>

        <dl className="status-check-grid">
          <div>
            <dt>계정 상태</dt>
            <dd><em data-status={selectedUser.status}>{selectedUser.status}</em></dd>
          </div>
          <div>
            <dt>가입일</dt>
            <dd>{selectedUser.joinedAt}</dd>
          </div>
          <div>
            <dt>최근 접속</dt>
            <dd>{selectedUser.lastLoginAt}</dd>
          </div>
          <div>
            <dt>최근 로그인 IP</dt>
            <dd>{selectedUser.lastLoginIp}</dd>
          </div>
          <div>
            <dt>계정 접근 제한 여부</dt>
            <dd>{selectedUser.status === '비활성' ? '제한 중' : '제한 없음'}</dd>
          </div>
        </dl>

        <div className="detail-content">
          <h3>안내</h3>
          <p>상태 변경이 필요하지 않으면 목록으로 돌아가고, 변경이 필요하면 상태 변경을 진행합니다.</p>
        </div>

        <div className="detail-actions">
          <button className="secondary-action" type="button" onClick={() => setMode('list')}>
            목록으로
          </button>
          <button type="button" onClick={() => setMode('status-select')}>
            상태 변경 진행
          </button>
        </div>
      </section>
    )
  }

  if (mode === 'status-select' && selectedUser) {
    return (
      <section className="content-panel standalone-panel">
        <div className="detail-header">
          <div>
            <span>A-06-5</span>
            <h2>사용자 상태 처리 선택</h2>
          </div>
        </div>

        <section className="detail-content">
          <h3>{selectedUser.id} · {selectedUser.name}</h3>
          <p>현재 상태는 {selectedUser.status}입니다. 적용할 상태를 선택하세요.</p>
        </section>

        <div className="choice-grid">
          {statusOptions.map((status) => (
            <button
              className={draft.nextStatus === status ? 'active' : undefined}
              key={status}
              type="button"
              onClick={() => setDraft((currentDraft) => ({ ...currentDraft, nextStatus: status }))}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="detail-content">
          <h3>안내</h3>
          <p>상태 변경은 사용자의 시스템 접근 및 기능 이용에 영향을 미칩니다.</p>
        </div>

        <div className="detail-actions">
          <button className="secondary-action" type="button" onClick={() => setMode('status-check')}>
            이전 단계
          </button>
          <button type="button" onClick={() => setMode('reason')}>
            다음 단계
          </button>
        </div>
      </section>
    )
  }

  if (mode === 'reason' && selectedUser) {
    return (
      <section className="content-panel standalone-panel">
        <div className="detail-header">
          <div>
            <span>A-06-6</span>
            <h2>사용자 상태 변경 사유 입력</h2>
          </div>
        </div>

        <section className="detail-content">
          <h3>변경 상태</h3>
          <p>{selectedUser.status} → {draft.nextStatus}</p>
        </section>

        <div className="admin-form-grid">
          <label>
            <span>변경 사유 분류</span>
            <select
              value={draft.reasonCategory}
              onChange={(event) =>
                setDraft((currentDraft) => ({
                  ...currentDraft,
                  reasonCategory: event.target.value as ReasonCategory,
                }))
              }
            >
              {reasonCategories.map((reason) => (
                <option key={reason} value={reason}>
                  {reason}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>적용 일시</span>
            <input
              type="text"
              value={draft.appliedAt}
              onChange={(event) =>
                setDraft((currentDraft) => ({ ...currentDraft, appliedAt: event.target.value }))
              }
            />
          </label>
          <label>
            <span>담당자</span>
            <input type="text" value="관리자(admin)" readOnly />
          </label>
          <label>
            <span>변경 사유 상세 입력</span>
            <textarea
              rows={5}
              placeholder="변경 사유를 상세히 입력해주세요."
              value={draft.memo}
              onChange={(event) =>
                setDraft((currentDraft) => ({ ...currentDraft, memo: event.target.value }))
              }
            />
          </label>
        </div>

        <div className="detail-actions reason-actions">
          <button className="secondary-action" type="button" onClick={() => setMode('status-select')}>
            이전
          </button>
          <button type="button" onClick={saveStatusChange}>
            상태 변경 저장
          </button>
        </div>
      </section>
    )
  }

  if (mode === 'result' && lastHistory) {
    return (
      <section className="content-panel standalone-panel">
        <div className="result-banner">
          <strong>사용자 상태가 변경되었습니다.</strong>
          <span>요청하신 사용자 상태 변경이 성공적으로 적용되었습니다.</span>
        </div>

        <section className="detail-content">
          <h3>변경 결과 요약</h3>
          <dl className="result-table">
            <div><dt>사용자 ID</dt><dd>{lastHistory.userId}</dd></div>
            <div><dt>이름</dt><dd>{lastHistory.userName}</dd></div>
            <div><dt>이전 상태</dt><dd>{lastHistory.previousStatus}</dd></div>
            <div><dt>변경 상태</dt><dd>{lastHistory.nextStatus}</dd></div>
            <div><dt>적용 일시</dt><dd>{lastHistory.createdAt}</dd></div>
            <div><dt>담당자</dt><dd>{lastHistory.operator}</dd></div>
            <div><dt>변경 사유 요약</dt><dd>{lastHistory.memo}</dd></div>
          </dl>
        </section>

        <section className="detail-content">
          <h3>관리자 작업 이력</h3>
          <div className="table-list user-history-list">
            {histories.map((history) => (
              <article key={history.id}>
                <span>{history.id}</span>
                <strong>{history.userId} {history.userName}</strong>
                <span>{history.previousStatus} → {history.nextStatus}</span>
                <span>{history.createdAt}</span>
              </article>
            ))}
          </div>
        </section>

        <div className="detail-actions">
          <button className="secondary-action" type="button" onClick={() => setMode('list')}>
            목록으로
          </button>
          <button className="secondary-action" type="button" onClick={() => setMode('status-check')}>
            다시 확인
          </button>
          <button type="button" onClick={() => setMode('list')}>
            완료
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="content-panel">
      <div className="notice-toolbar">
        <div className="notice-search-row user-search-row">
          <label className="search-field">
            <span>사용자 ID / 이름 / 이메일</span>
            <input
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="검색어를 입력하세요."
              type="search"
              value={searchTerm}
            />
          </label>
          <label className="search-field compact-field">
            <span>상태</span>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
            >
              {statusFilters.map((filter) => (
                <option key={filter} value={filter}>
                  {filter}
                </option>
              ))}
            </select>
          </label>
          <button className="secondary-inline-action" type="button" onClick={resetFilters}>
            초기화
          </button>
        </div>
      </div>

      <div className="user-list-header" aria-label="사용자 목록 항목">
        <span>사용자 ID</span>
        <span>이름</span>
        <span>이메일</span>
        <span>가입일</span>
        <span>최근 접속</span>
        <span>상태</span>
        <span>관리</span>
      </div>

      {isLoading ? (
        <p className="empty-state">사용자 목록을 불러오는 중입니다.</p>
      ) : loadError ? (
        <p className="empty-state" role="alert">{loadError}</p>
      ) : filteredUsers.length > 0 ? (
        <div className="table-list user-list">
          {filteredUsers.map((user) => (
            <article key={user.id}>
              <span>{user.id}</span>
              <strong>{user.name}</strong>
              <span>{user.email}</span>
              <span>{user.joinedAt}</span>
              <span>{user.lastLoginAt}</span>
              <em data-status={user.status}>{user.status}</em>
              <button type="button" onClick={() => selectUser(user)}>
                상세 보기
              </button>
            </article>
          ))}
        </div>
      ) : (
        <p className="empty-state">조건에 맞는 사용자가 없습니다.</p>
      )}

      <div className="detail-content">
        <h3>안내</h3>
        <p>목록의 상세 보기를 클릭하면 사용자 상세 화면으로 이동합니다.</p>
      </div>
    </section>
  )
}
