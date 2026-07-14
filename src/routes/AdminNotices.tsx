import { useMemo, useState } from 'react'
import { appendAuditRecord } from '../state/adminAudit'

type NoticeStatus = '게시 중' | '예약' | '숨김' | '종료' | '임시 저장'
type NoticeType = '서비스' | '업데이트' | '이벤트' | '안내'
type NoticeTarget = '전체 사용자' | 'Android 사용자' | '프리미엄 사용자'
type PublishMode = '즉시 게시' | '예약 게시'
type NoticeMode = 'list' | 'compose' | 'detail' | 'edit' | 'delete-check'

type Notice = {
  id: number
  type: NoticeType
  title: string
  content: string
  target: NoticeTarget
  status: NoticeStatus
  startDate: string
  startTime: string
  endDate: string
  endTime: string
  createdAt: string
}

type NoticeDraft = Omit<Notice, 'createdAt' | 'id' | 'status'> & {
  publishMode: PublishMode
}

const initialNotices: Notice[] = [
  {
    id: 4,
    type: '서비스',
    title: '서비스 점검 안내',
    content: '서비스 안정성을 위한 점검이 진행될 예정입니다.',
    target: '전체 사용자',
    status: '게시 중',
    startDate: '2025-05-01',
    startTime: '10:30',
    endDate: '2025-05-08',
    endTime: '23:59',
    createdAt: '2025-05-01 10:30',
  },
  {
    id: 3,
    type: '업데이트',
    title: '건강 분석 기능 업데이트 안내',
    content: '건강 분석 기능이 업데이트되었습니다.',
    target: '전체 사용자',
    status: '예약',
    startDate: '2025-05-10',
    startTime: '09:00',
    endDate: '2025-05-17',
    endTime: '23:59',
    createdAt: '2025-05-07 14:15',
  },
  {
    id: 2,
    type: '이벤트',
    title: '이벤트 당첨자 발표',
    content: '이벤트 당첨자를 안내합니다.',
    target: '전체 사용자',
    status: '종료',
    startDate: '2025-04-20',
    startTime: '09:00',
    endDate: '2025-04-25',
    endTime: '23:59',
    createdAt: '2025-04-20 09:00',
  },
]

const emptyDraft: NoticeDraft = {
  content: '',
  endDate: '',
  endTime: '',
  publishMode: '즉시 게시',
  startDate: '',
  startTime: '',
  target: '전체 사용자',
  title: '',
  type: '안내',
}

const statusFilters = ['전체', '게시 중', '예약', '숨김', '종료', '임시 저장'] as const
const noticeTypes: NoticeType[] = ['서비스', '업데이트', '이벤트', '안내']
const noticeTargets: NoticeTarget[] = ['전체 사용자', 'Android 사용자', '프리미엄 사용자']
const publishModes: PublishMode[] = ['즉시 게시', '예약 게시']

type StatusFilter = (typeof statusFilters)[number]

function getCurrentCreatedAt() {
  return new Intl.DateTimeFormat('ko-KR', {
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
    minute: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
    .format(new Date())
    .replace(/\. /g, '-')
    .replace('.', '')
}

function createDraftFromNotice(notice: Notice): NoticeDraft {
  return {
    content: notice.content,
    endDate: notice.endDate,
    endTime: notice.endTime,
    publishMode: notice.status === '예약' ? '예약 게시' : '즉시 게시',
    startDate: notice.startDate,
    startTime: notice.startTime,
    target: notice.target,
    title: notice.title,
    type: notice.type,
  }
}

function wasExposed(notice: Notice) {
  return notice.status === '게시 중' || notice.status === '종료' || notice.status === '숨김'
}

export function AdminNotices() {
  const [notices, setNotices] = useState(initialNotices)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('전체')
  const [noticeMode, setNoticeMode] = useState<NoticeMode>('list')
  const [selectedNoticeId, setSelectedNoticeId] = useState<number | null>(null)
  const [draftNotice, setDraftNotice] = useState<NoticeDraft>(emptyDraft)
  const [saveMessage, setSaveMessage] = useState('')

  const selectedNotice = notices.find((notice) => notice.id === selectedNoticeId) ?? null

  const filteredNotices = useMemo(() => {
    const normalizedSearchTerm = searchTerm.trim().toLowerCase()

    return notices.filter((notice) => {
      const matchesSearchTerm =
        notice.title.toLowerCase().includes(normalizedSearchTerm) ||
        notice.type.toLowerCase().includes(normalizedSearchTerm) ||
        notice.target.toLowerCase().includes(normalizedSearchTerm)
      const matchesStatus = statusFilter === '전체' || notice.status === statusFilter

      return matchesSearchTerm && matchesStatus
    })
  }, [notices, searchTerm, statusFilter])

  function updateDraft(updates: Partial<NoticeDraft>) {
    setDraftNotice((currentDraft) => ({ ...currentDraft, ...updates }))
    setSaveMessage('')
  }

  function resetDraft() {
    setDraftNotice(emptyDraft)
    setNoticeMode('list')
    setSaveMessage('')
  }

  function saveNotice(status: NoticeStatus) {
    const nextNotice: Notice = {
      ...draftNotice,
      createdAt: getCurrentCreatedAt(),
      id: notices.length > 0 ? Math.max(...notices.map((notice) => notice.id)) + 1 : 1,
      status,
    }

    setNotices((currentNotices) => [nextNotice, ...currentNotices])
    appendAuditRecord({ moduleCode: 'A-04', moduleName: '공지사항 관리', actionType: status === '임시 저장' ? '공지사항 임시 저장' : '공지사항 등록', targetType: '공지사항', targetId: `NOTICE-${nextNotice.id}`, targetName: nextNotice.title, before: '미등록', after: status, summary: `${nextNotice.target} 대상 ${draftNotice.publishMode}`, relatedPath: '/admin/notices', requestMethod: 'POST', requestPath: '/admin/notices' })
    setDraftNotice(emptyDraft)
    setNoticeMode('list')
    if (status === '임시 저장') {
      setSaveMessage('공지사항이 임시 저장되었습니다.')
      return
    }

    setSaveMessage(status === '예약' ? '예약 게시 상태로 저장되었습니다.' : '공지 게시가 완료되었습니다.')
  }

  function openDetail(noticeId: number) {
    setSelectedNoticeId(noticeId)
    setNoticeMode('detail')
    setSaveMessage('')
  }

  function openEdit() {
    if (!selectedNotice) {
      return
    }

    setDraftNotice(createDraftFromNotice(selectedNotice))
    setNoticeMode('edit')
    setSaveMessage('')
  }

  function saveEditedNotice(status?: NoticeStatus) {
    if (!selectedNotice) {
      return
    }

    const nextStatus =
      status ??
      (draftNotice.publishMode === '예약 게시'
        ? '예약'
        : selectedNotice.status === '임시 저장'
          ? '임시 저장'
          : '게시 중')

    setNotices((currentNotices) =>
      currentNotices.map((notice) =>
        notice.id === selectedNotice.id
          ? {
              ...notice,
              ...draftNotice,
              status: nextStatus,
            }
          : notice,
      ),
    )
    appendAuditRecord({ moduleCode: 'A-04', moduleName: '공지사항 관리', actionType: '공지사항 수정', targetType: '공지사항', targetId: `NOTICE-${selectedNotice.id}`, targetName: draftNotice.title, before: `${selectedNotice.title} / ${selectedNotice.status}`, after: `${draftNotice.title} / ${nextStatus}`, summary: '공지사항 제목·내용·게시 조건 수정', relatedPath: '/admin/notices', requestMethod: 'PUT', requestPath: `/admin/notices/${selectedNotice.id}` })
    setNoticeMode('detail')
    setSaveMessage('변경된 공지사항 정보가 저장되었습니다.')
  }

  function hideSelectedNotice() {
    if (!selectedNotice) {
      return
    }

    setNotices((currentNotices) =>
      currentNotices.map((notice) =>
        notice.id === selectedNotice.id ? { ...notice, status: '숨김' } : notice,
      ),
    )
    appendAuditRecord({ moduleCode: 'A-04', moduleName: '공지사항 관리', actionType: '공지사항 숨김', targetType: '공지사항', targetId: `NOTICE-${selectedNotice.id}`, targetName: selectedNotice.title, before: selectedNotice.status, after: '숨김', summary: '공지사항 노출 중지', relatedPath: '/admin/notices', requestMethod: 'PUT', requestPath: `/admin/notices/${selectedNotice.id}` })
    setNoticeMode('detail')
    setSaveMessage('공지사항이 숨김 처리되었습니다.')
  }

  function deleteSelectedNotice() {
    if (!selectedNotice) {
      return
    }

    appendAuditRecord({ moduleCode: 'A-04', moduleName: '공지사항 관리', actionType: '공지사항 삭제', targetType: '공지사항', targetId: `NOTICE-${selectedNotice.id}`, targetName: selectedNotice.title, before: selectedNotice.status, after: '삭제', summary: '공지사항 삭제 처리', relatedPath: '/admin/notices', requestMethod: 'DELETE', requestPath: `/admin/notices/${selectedNotice.id}` })
    setNotices((currentNotices) => currentNotices.filter((notice) => notice.id !== selectedNotice.id))
    setSelectedNoticeId(null)
    setNoticeMode('list')
    setSaveMessage('공지사항이 삭제되었습니다.')
  }

  function publishSelectedNotice(message: string) {
    if (!selectedNotice) {
      return
    }

    setNotices((currentNotices) =>
      currentNotices.map((notice) =>
        notice.id === selectedNotice.id ? { ...notice, status: '게시 중' } : notice,
      ),
    )
    appendAuditRecord({ moduleCode: 'A-04', moduleName: '공지사항 관리', actionType: '공지사항 게시', targetType: '공지사항', targetId: `NOTICE-${selectedNotice.id}`, targetName: selectedNotice.title, before: selectedNotice.status, after: '게시 중', summary: message, relatedPath: '/admin/notices', requestMethod: 'PUT', requestPath: `/admin/notices/${selectedNotice.id}` })
    setNoticeMode('detail')
    setSaveMessage(message)
  }

  if (noticeMode === 'compose' || noticeMode === 'edit') {
    const isEditing = noticeMode === 'edit'

    return (
      <section className="content-panel">
        <section className="detail-panel standalone-panel" aria-labelledby="notice-compose-title">
          <div className="detail-header">
            <div>
              <span>{isEditing ? 'A-05' : 'A-04'}</span>
              <h2 id="notice-compose-title">{isEditing ? '공지사항 수정' : '공지사항 작성'}</h2>
            </div>
          </div>

          <div className="admin-form-grid">
            <label>
              <span>공지 제목</span>
              <input
                maxLength={100}
                onChange={(event) => updateDraft({ title: event.target.value })}
                placeholder="공지 제목을 입력하세요."
                type="text"
                value={draftNotice.title}
              />
            </label>

            <label>
              <span>공지 유형</span>
              <select
                onChange={(event) => updateDraft({ type: event.target.value as NoticeType })}
                value={draftNotice.type}
              >
                {noticeTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>공지 내용</span>
              <textarea
                maxLength={5000}
                onChange={(event) => updateDraft({ content: event.target.value })}
                placeholder="공지 내용을 입력하세요."
                rows={8}
                value={draftNotice.content}
              />
            </label>
          </div>

          <div className="choice-grid" aria-label="노출 대상 선택">
            {noticeTargets.map((target) => (
              <button
                className={draftNotice.target === target ? 'active' : undefined}
                key={target}
                onClick={() => updateDraft({ target })}
                type="button"
              >
                {target}
              </button>
            ))}
          </div>

          <div className="date-grid">
            <label>
              <span>시작 날짜</span>
              <input
                onChange={(event) => updateDraft({ startDate: event.target.value })}
                type="date"
                value={draftNotice.startDate}
              />
            </label>
            <label>
              <span>시작 시간</span>
              <input
                onChange={(event) => updateDraft({ startTime: event.target.value })}
                type="time"
                value={draftNotice.startTime}
              />
            </label>
            <label>
              <span>종료 날짜</span>
              <input
                onChange={(event) => updateDraft({ endDate: event.target.value })}
                type="date"
                value={draftNotice.endDate}
              />
            </label>
            <label>
              <span>종료 시간</span>
              <input
                onChange={(event) => updateDraft({ endTime: event.target.value })}
                type="time"
                value={draftNotice.endTime}
              />
            </label>
          </div>

          <div className="choice-grid" aria-label="게시 방식 선택">
            {publishModes.map((mode) => (
              <button
                className={draftNotice.publishMode === mode ? 'active' : undefined}
                key={mode}
                onClick={() => updateDraft({ publishMode: mode })}
                type="button"
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="detail-actions">
            <button className="secondary-action" onClick={resetDraft} type="button">
              {isEditing ? '이전' : '목록으로'}
            </button>
            <button
              type="button"
              onClick={() => (isEditing ? saveEditedNotice('임시 저장') : saveNotice('임시 저장'))}
            >
              임시 저장
            </button>
            <button
              type="button"
              onClick={() =>
                isEditing
                  ? saveEditedNotice(draftNotice.publishMode === '예약 게시' ? '예약' : '게시 중')
                  : saveNotice(draftNotice.publishMode === '예약 게시' ? '예약' : '게시 중')
              }
            >
              {isEditing
                ? '변경 내용 저장'
                : draftNotice.publishMode === '예약 게시'
                  ? '예약 저장'
                  : '공지 게시'}
            </button>
          </div>
        </section>
      </section>
    )
  }

  if ((noticeMode === 'detail' || noticeMode === 'delete-check') && selectedNotice) {
    return (
      <section className="content-panel">
        {saveMessage ? (
          <p className="save-message" role="status">
            {saveMessage}
          </p>
        ) : null}

        <section className="detail-panel standalone-panel" aria-labelledby="notice-detail-title">
          <div className="detail-header">
            <div>
              <span>A-05</span>
              <h2 id="notice-detail-title">
                {noticeMode === 'delete-check' ? '삭제 가능 여부 확인' : '공지사항 상세'}
              </h2>
            </div>
            <em>{selectedNotice.status}</em>
          </div>

          <dl className="detail-meta">
            <div>
              <dt>번호</dt>
              <dd>{selectedNotice.id}</dd>
            </div>
            <div>
              <dt>유형</dt>
              <dd>{selectedNotice.type}</dd>
            </div>
            <div>
              <dt>노출 대상</dt>
              <dd>{selectedNotice.target}</dd>
            </div>
            <div>
              <dt>작성일</dt>
              <dd>{selectedNotice.createdAt}</dd>
            </div>
            <div>
              <dt>게시 기간</dt>
              <dd>
                {selectedNotice.startDate} ~ {selectedNotice.endDate}
              </dd>
            </div>
            <div>
              <dt>현재 상태</dt>
              <dd>{selectedNotice.status}</dd>
            </div>
          </dl>

          <div className="detail-content">
            <h3>{selectedNotice.title}</h3>
            <p>{selectedNotice.content}</p>
          </div>

          {noticeMode === 'delete-check' ? (
            <div className="decision-panel">
              <h3>{wasExposed(selectedNotice) ? '삭제 대신 숨김 처리를 권장합니다.' : '삭제할 수 있는 공지입니다.'}</h3>
              <p>
                {wasExposed(selectedNotice)
                  ? '이미 사용자에게 노출된 공지는 삭제하면 사용자 경험과 이력 관리에 영향을 줄 수 있습니다.'
                  : '아직 사용자에게 노출되지 않은 공지는 삭제할 수 있습니다. 삭제 후에는 복구할 수 없습니다.'}
              </p>
            </div>
          ) : null}

          <div className="detail-actions">
            {noticeMode === 'delete-check' ? (
              <>
                {wasExposed(selectedNotice) ? (
                  <>
                    <button type="button" onClick={deleteSelectedNotice}>
                      삭제 처리
                    </button>
                    <button type="button" onClick={hideSelectedNotice}>
                      숨김 처리
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={deleteSelectedNotice}>
                    삭제 확인
                  </button>
                )}
                <button className="secondary-action" onClick={() => setNoticeMode('detail')} type="button">
                  취소
                </button>
              </>
            ) : (
              <>
                {selectedNotice.status === '예약' ? (
                  <button
                    className="leading-action"
                    type="button"
                    onClick={() => publishSelectedNotice('예약 공지사항이 즉시 게시되었습니다.')}
                  >
                    즉시 게시
                  </button>
                ) : null}
                {selectedNotice.status === '숨김' ? (
                  <button
                    className="leading-action"
                    type="button"
                    onClick={() => publishSelectedNotice('숨김 공지사항이 다시 게시되었습니다.')}
                  >
                    게시
                  </button>
                ) : null}
                {selectedNotice.status === '임시 저장' ? (
                  <button
                    className="leading-action"
                    type="button"
                    onClick={() => publishSelectedNotice('임시 저장 공지사항이 게시되었습니다.')}
                  >
                    게시
                  </button>
                ) : null}
                <button type="button" onClick={openEdit}>
                  수정
                </button>
                <button type="button" onClick={hideSelectedNotice}>
                  숨김
                </button>
                <button type="button" onClick={() => setNoticeMode('delete-check')}>
                  삭제
                </button>
                <button className="secondary-action" onClick={() => setNoticeMode('list')} type="button">
                  목록으로
                </button>
              </>
            )}
          </div>
        </section>
      </section>
    )
  }

  return (
    <section className="content-panel">
      <div className="notice-toolbar">
        <div className="notice-search-row">
          <label className="search-field">
            <span>공지사항 검색</span>
            <input
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="공지 제목, 유형, 노출 대상 검색"
              type="search"
              value={searchTerm}
            />
          </label>

          <button
            className="primary-action"
            onClick={() => {
              setDraftNotice(emptyDraft)
              setNoticeMode('compose')
              setSaveMessage('')
            }}
            type="button"
          >
            공지 작성
          </button>
        </div>

        <div className="filter-group notice-filter-row" aria-label="공지사항 상태 필터">
          {statusFilters.map((filter) => (
            <button
              className={filter === statusFilter ? 'active' : undefined}
              key={filter}
              onClick={() => setStatusFilter(filter)}
              type="button"
            >
              {filter}
            </button>
          ))}
        </div>
      </div>

      {saveMessage ? (
        <p className="save-message" role="status">
          {saveMessage}
        </p>
      ) : null}

      {filteredNotices.length > 0 ? (
        <div className="table-list notice-list">
          {filteredNotices.map((notice) => (
            <article key={notice.id}>
              <span>{notice.type}</span>
              <strong>{notice.title}</strong>
              <span>{notice.target}</span>
              <em>{notice.status}</em>
              <span>
                {notice.startDate} ~ {notice.endDate}
              </span>
              <button type="button" onClick={() => openDetail(notice.id)}>
                상세 보기
              </button>
            </article>
          ))}
        </div>
      ) : (
        <p className="empty-state">조건에 맞는 공지사항이 없습니다.</p>
      )}

    </section>
  )
}
