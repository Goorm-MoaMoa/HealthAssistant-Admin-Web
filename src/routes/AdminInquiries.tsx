import { useEffect, useMemo, useState } from 'react'
import { answerInquiry, getAdminInquiries, updateInquiryMemoApi, type InquiryApiRecord } from '../api/adminApi'
import { appendAuditRecord } from '../state/adminAudit'

type InquiryStatus = '대기' | '확인 중' | '완료'

type Inquiry = {
  id: string
  category: string
  status: InquiryStatus
  title: string
  author: string
  createdAt: string
  content: string
  response: string
  memo: string
}

type InquiryDraft = Pick<Inquiry, 'memo' | 'response' | 'status'>
type InquiryMode = 'list' | 'detail'

const statusFilters = ['전체', '대기', '확인 중', '완료'] as const

type StatusFilter = (typeof statusFilters)[number]

function createDraft(inquiry: Inquiry): InquiryDraft {
  return {
    memo: inquiry.memo,
    response: inquiry.response,
    status: inquiry.status,
  }
}

function mapApiInquiry(inquiry: InquiryApiRecord): Inquiry {
  const category = inquiry.content.match(/^\[문의 유형\]\s*(.+)$/m)?.[1] ?? '일반 문의'
  const content = inquiry.content.replace(/^\[문의 유형\].*\r?\n\[관련 기능\].*\r?\n*/m, '').trim()
  return {
    id: `INQ-${inquiry.inquiryId}`,
    category,
    status: inquiry.status === 'ANSWERED' ? '완료' : '대기',
    title: inquiry.title,
    author: inquiry.authorName ?? '-',
    createdAt: inquiry.createdAt.replace('T', ' ').slice(0, 16),
    content,
    response: inquiry.comments.at(-1)?.content ?? '',
    memo: inquiry.memo ?? '',
  }
}

export function AdminInquiries() {
  const [inquiries, setInquiries] = useState<Inquiry[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('전체')
  const [mode, setMode] = useState<InquiryMode>('list')
  const [selectedInquiryId, setSelectedInquiryId] = useState('')
  const [draftInquiry, setDraftInquiry] = useState<InquiryDraft>({ memo: '', response: '', status: '대기' })
  const [saveMessage, setSaveMessage] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    void getAdminInquiries(controller.signal)
      .then((page) => {
        const loaded = page.content.map(mapApiInquiry)
        setInquiries(loaded)
        setSelectedInquiryId(loaded[0]?.id ?? '')
        setLoadError('')
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setLoadError('문의 목록을 불러오지 못했습니다. 관리자 권한과 백엔드 연결을 확인해 주세요.')
      })
      .finally(() => setIsLoading(false))
    return () => controller.abort()
  }, [])

  const filteredInquiries = useMemo(() => {
    const normalizedSearchTerm = searchTerm.trim().toLowerCase()

    return inquiries.filter((inquiry) => {
      const matchesSearchTerm =
        inquiry.category.toLowerCase().includes(normalizedSearchTerm) ||
        inquiry.title.toLowerCase().includes(normalizedSearchTerm) ||
        inquiry.author.toLowerCase().includes(normalizedSearchTerm)
      const matchesStatus = statusFilter === '전체' || inquiry.status === statusFilter

      return matchesSearchTerm && matchesStatus
    })
  }, [inquiries, searchTerm, statusFilter])

  const selectedInquiry = inquiries.find((inquiry) => inquiry.id === selectedInquiryId) ?? null

  useEffect(() => {
    if (selectedInquiry) {
      setDraftInquiry(createDraft(selectedInquiry))
    }
  }, [selectedInquiryId])

  function updateDraft(updates: Partial<InquiryDraft>) {
    setDraftInquiry((currentDraft) => ({ ...currentDraft, ...updates }))
    setSaveMessage('')
  }

  async function saveSelectedInquiry() {
    if (!selectedInquiry) return
    setIsSaving(true)
    try {
      const inquiryId = Number(selectedInquiry.id.replace('INQ-', ''))
      let updatedResponse = selectedInquiry.response
      let updatedStatus = selectedInquiry.status

      if (draftInquiry.response.trim() && draftInquiry.response !== selectedInquiry.response) {
        await answerInquiry(inquiryId, draftInquiry.response.trim())
        updatedResponse = draftInquiry.response.trim()
        updatedStatus = '완료'
        appendAuditRecord({ moduleCode: 'A-02', moduleName: '문의/신고 관리', actionType: '문의 답변', targetType: '문의', targetId: selectedInquiry.id, targetName: selectedInquiry.title, before: selectedInquiry.status, after: '완료', summary: updatedResponse, relatedPath: '/admin/inquiries', requestMethod: 'POST', requestPath: `/api/inquiries/${inquiryId}/comments`, memo: '' })
      }

      if (draftInquiry.memo !== selectedInquiry.memo) {
        await updateInquiryMemoApi(inquiryId, draftInquiry.memo)
        appendAuditRecord({ moduleCode: 'A-02', moduleName: '문의/신고 관리', actionType: '내부 메모 수정', targetType: '문의', targetId: selectedInquiry.id, targetName: selectedInquiry.title, before: selectedInquiry.memo, after: draftInquiry.memo, summary: '내부 메모 수정', relatedPath: '/admin/inquiries', requestMethod: 'PUT', requestPath: `/api/inquiries/admin/${inquiryId}/memo`, memo: '' })
      }

      setInquiries((currentInquiries) =>
        currentInquiries.map((inquiry) =>
          inquiry.id === selectedInquiryId
            ? { ...inquiry, response: updatedResponse, status: updatedStatus, memo: draftInquiry.memo }
            : inquiry,
        ),
      )
      setSaveMessage('저장되었습니다.')
    } catch (error) {
      setSaveMessage(error instanceof Error ? error.message : '답변 등록에 실패했습니다.')
    } finally {
      setIsSaving(false)
    }
  }

  function openInquiryDetail(inquiry: Inquiry) {
    setSelectedInquiryId(inquiry.id)
    setDraftInquiry(createDraft(inquiry))
    setSaveMessage('')
    setMode('detail')
  }

  if (mode === 'detail' && selectedInquiry) {
    return (
      <section className="content-panel">
        <section className="detail-panel standalone-panel" aria-labelledby="inquiry-detail-title">
          <div className="detail-header">
            <div>
              <span>{selectedInquiry.id}</span>
              <h2 id="inquiry-detail-title">{selectedInquiry.title}</h2>
            </div>
            <em>{selectedInquiry.status}</em>
          </div>

          <dl className="detail-meta">
            <div>
              <dt>유형</dt>
              <dd>{selectedInquiry.category}</dd>
            </div>
            <div>
              <dt>작성자</dt>
              <dd>{selectedInquiry.author}</dd>
            </div>
            <div>
              <dt>작성일</dt>
              <dd>{selectedInquiry.createdAt}</dd>
            </div>
          </dl>

          <div className="detail-content">
            <h3>문의/신고 내용</h3>
            <p>{selectedInquiry.content}</p>
          </div>

          <div className="admin-form-grid">
            <label>
              <span>답변 내용</span>
              <textarea
                onChange={(event) => updateDraft({ response: event.target.value })}
                placeholder="사용자에게 노출할 답변을 입력하세요."
                rows={5}
                value={draftInquiry.response}
              />
            </label>

            <label>
              <span>내부 메모</span>
              <textarea
                onChange={(event) => updateDraft({ memo: event.target.value })}
                placeholder="관리자 전용 내부 메모를 작성할 수 있습니다."
                rows={4}
                value={draftInquiry.memo}
              />
            </label>
          </div>

          <div className="detail-actions">
            <button className="secondary-action leading-action" type="button" onClick={() => setMode('list')}>
              목록으로
            </button>
            <label>
              <span>처리 상태</span>
              <select
                disabled
                onChange={(event) => updateDraft({ status: event.target.value as InquiryStatus })}
                value={draftInquiry.status}
              >
                {statusFilters
                  .filter((filter): filter is InquiryStatus => filter !== '전체')
                  .map((filter) => (
                    <option key={filter} value={filter}>
                      {filter}
                    </option>
                  ))}
              </select>
            </label>
            <button disabled={isSaving} type="button" onClick={() => void saveSelectedInquiry()}>
              {isSaving ? '저장 중...' : '저장하기'}
            </button>
          </div>

          {saveMessage ? (
            <p className="save-message" role="status">
              {saveMessage}
            </p>
          ) : null}
        </section>
      </section>
    )
  }

  return (
    <section className="content-panel">
      <div className="list-toolbar">
        <label className="search-field">
          <span>문의/신고 검색</span>
          <input
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="카테고리, 제목, 작성자 검색"
            type="search"
            value={searchTerm}
          />
        </label>

        <div className="filter-group" aria-label="문의/신고 상태 필터">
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

      {isLoading ? (
        <p className="empty-state">문의 목록을 불러오는 중입니다.</p>
      ) : loadError ? (
        <p className="empty-state">{loadError}</p>
      ) : filteredInquiries.length > 0 ? (
        <div className="table-list">
          {filteredInquiries.map((inquiry) => (
            <article className={inquiry.id === selectedInquiryId ? 'selected' : undefined} key={inquiry.id}>
              <span>{inquiry.category}</span>
              <strong>{inquiry.title}</strong>
              <em>{inquiry.status}</em>
              <button type="button" onClick={() => openInquiryDetail(inquiry)}>
                상세 보기
              </button>
            </article>
          ))}
        </div>
      ) : (
        <p className="empty-state">조건에 맞는 문의/신고가 없습니다.</p>
      )}

    </section>
  )
}
