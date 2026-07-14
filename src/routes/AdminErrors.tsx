import { useEffect, useMemo, useState } from 'react'
import { appendAuditRecord } from '../state/adminAudit'

type ErrorStatus = '미확인' | '분석 중' | '해결' | '보류' | '재발생'
type UserImpact = '없음' | '있음'

type ErrorLog = {
  code: string
  status: ErrorStatus
  message: string
  errorType: string
  area: string
  occurredAt: string
  userId: string
  userImpact: UserImpact
  assignee: string
  cause: string
  memo: string
}

type ErrorDraft = Pick<ErrorLog, 'assignee' | 'cause' | 'memo' | 'status' | 'userImpact'>

const initialErrors: ErrorLog[] = [
  {
    code: '#1008',
    status: '분석 중',
    message: '운동 기록 동기화 실패',
    errorType: '데이터 동기화',
    area: '운동 기록',
    occurredAt: '2026-07-10 13:20',
    userId: 'user_1001',
    userImpact: '있음',
    assignee: '운영팀',
    cause: '모바일 앱에서 전송한 기록 payload 일부가 누락되었습니다.',
    memo: '동기화 API 로그 확인 중',
  },
  {
    code: '#1009',
    status: '미확인',
    message: '푸시 알림 발송 지연',
    errorType: '알림 지연',
    area: '알림',
    occurredAt: '2026-07-10 14:05',
    userId: 'user_1002',
    userImpact: '있음',
    assignee: '미배정',
    cause: '',
    memo: '',
  },
  {
    code: '#1010',
    status: '해결',
    message: '프로필 이미지 로딩 실패',
    errorType: '리소스 로딩',
    area: '프로필',
    occurredAt: '2026-07-09 17:42',
    userId: 'user_1003',
    userImpact: '없음',
    assignee: '프론트팀',
    cause: '이미지 CDN 캐시 만료 시간이 잘못 설정되었습니다.',
    memo: '캐시 설정 수정 완료',
  },
]

const statusOptions = ['미확인', '분석 중', '해결', '보류', '재발생'] as const
const impactOptions = ['없음', '있음'] as const

function createDraft(error: ErrorLog): ErrorDraft {
  return {
    assignee: error.assignee,
    cause: error.cause,
    memo: error.memo,
    status: error.status,
    userImpact: error.userImpact,
  }
}

export function AdminErrors() {
  const [errors, setErrors] = useState(initialErrors)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedErrorCode, setSelectedErrorCode] = useState(initialErrors[0].code)
  const [draftError, setDraftError] = useState<ErrorDraft>(() => createDraft(initialErrors[0]))
  const [saveMessage, setSaveMessage] = useState('')

  const filteredErrors = useMemo(() => {
    const normalizedSearchTerm = searchTerm.trim().toLowerCase()

    return errors.filter((error) => {
      const matchesSearchTerm =
        error.code.toLowerCase().includes(normalizedSearchTerm) ||
        error.message.toLowerCase().includes(normalizedSearchTerm) ||
        error.area.toLowerCase().includes(normalizedSearchTerm) ||
        error.assignee.toLowerCase().includes(normalizedSearchTerm)

      return matchesSearchTerm
    })
  }, [errors, searchTerm])

  const selectedError = errors.find((error) => error.code === selectedErrorCode) ?? null

  useEffect(() => {
    if (selectedError) {
      setDraftError(createDraft(selectedError))
      setSaveMessage('')
    }
  }, [selectedErrorCode])

  function updateDraft(updates: Partial<ErrorDraft>) {
    setDraftError((currentDraft) => ({ ...currentDraft, ...updates }))
    setSaveMessage('')
  }

  function saveSelectedError() {
    if (!selectedError) return
    setErrors((currentErrors) =>
      currentErrors.map((error) =>
        error.code === selectedErrorCode ? { ...error, ...draftError } : error,
      ),
    )
    appendAuditRecord({ moduleCode: 'A-03', moduleName: '오류 로그 관리', actionType: '오류 처리 기록 저장', targetType: '오류 로그', targetId: selectedError.code, targetName: selectedError.message, before: selectedError.status, after: draftError.status, summary: draftError.cause || draftError.memo || '오류 상태 및 담당자 변경', relatedPath: '/admin/errors', requestMethod: 'PUT', requestPath: `/admin/errors/${selectedError.code}`, memo: draftError.memo })
    setSaveMessage('오류 처리 기록이 저장되었습니다.')
  }

  return (
    <section className="content-panel">
      <div className="list-toolbar">
        <label className="search-field">
          <span>오류 검색</span>
          <input
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="오류 코드, 메시지, 기능 영역 검색"
            type="search"
            value={searchTerm}
          />
        </label>

      </div>

      {filteredErrors.length > 0 ? (
        <div className="table-list">
          {filteredErrors.map((error) => (
            <article className={error.code === selectedErrorCode ? 'selected' : undefined} key={error.code}>
              <span>{error.code}</span>
              <strong>{error.message}</strong>
              <em>{error.status}</em>
              <button type="button" onClick={() => setSelectedErrorCode(error.code)}>
                상세 보기
              </button>
            </article>
          ))}
        </div>
      ) : (
        <p className="empty-state">조건에 맞는 오류 로그가 없습니다.</p>
      )}

      {selectedError ? (
        <section className="detail-panel" aria-labelledby="error-detail-title">
          <div className="detail-header">
            <div>
              <span>{selectedError.code}</span>
              <h2 id="error-detail-title">{selectedError.message}</h2>
            </div>
            <em>{selectedError.status}</em>
          </div>

          <dl className="detail-meta">
            <div>
              <dt>기능 영역</dt>
              <dd>{selectedError.area}</dd>
            </div>
            <div>
              <dt>오류 유형</dt>
              <dd>{selectedError.errorType}</dd>
            </div>
            <div>
              <dt>발생 시간</dt>
              <dd>{selectedError.occurredAt}</dd>
            </div>
            <div>
              <dt>사용자 ID</dt>
              <dd>{selectedError.userId}</dd>
            </div>
            <div>
              <dt>사용자 영향</dt>
              <dd>{selectedError.userImpact}</dd>
            </div>
          </dl>

          <div className="admin-form-grid">
            <label>
              <span>원인 분석</span>
              <textarea
                onChange={(event) => updateDraft({ cause: event.target.value })}
                placeholder="오류 원인 분석 내용을 입력하세요."
                rows={4}
                value={draftError.cause}
              />
            </label>

            <label>
              <span>처리 메모</span>
              <textarea
                onChange={(event) => updateDraft({ memo: event.target.value })}
                placeholder="해결, 보류, 재발생 여부 등 처리 기록을 입력하세요."
                rows={3}
                value={draftError.memo}
              />
            </label>
          </div>

          <div className="detail-actions">
            <label>
              <span>담당자</span>
              <input
                onChange={(event) => updateDraft({ assignee: event.target.value })}
                placeholder="담당자 입력"
                type="text"
                value={draftError.assignee}
              />
            </label>

            <label>
              <span>사용자 영향</span>
              <select
                onChange={(event) => updateDraft({ userImpact: event.target.value as UserImpact })}
                value={draftError.userImpact}
              >
                {impactOptions.map((impact) => (
                  <option key={impact} value={impact}>
                    {impact}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>처리 상태</span>
              <select
                onChange={(event) => updateDraft({ status: event.target.value as ErrorStatus })}
                value={draftError.status}
              >
                {statusOptions.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>

            <button type="button" onClick={saveSelectedError}>
              처리 기록 저장
            </button>
          </div>

          {saveMessage ? (
            <p className="save-message" role="status">
              {saveMessage}
            </p>
          ) : null}
        </section>
      ) : null}
    </section>
  )
}
