import { useEffect, useMemo, useState } from 'react'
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

const initialInquiries: Inquiry[] = [
  {
    id: 'INQ-1001',
    category: '계정',
    status: '대기',
    title: '비밀번호 재설정 문의',
    author: '김민아',
    createdAt: '2026-07-10 09:24',
    content: '비밀번호 재설정 메일이 도착하지 않아 로그인을 진행할 수 없습니다.',
    response: '',
    memo: '',
  },
  {
    id: 'RPT-1002',
    category: '신고',
    status: '확인 중',
    title: '부적절한 코칭 메시지 신고',
    author: '박서준',
    createdAt: '2026-07-10 11:08',
    content: '코칭 메시지 중 부적절한 표현이 포함되어 있어 확인을 요청합니다.',
    response: '',
    memo: '메시지 원문 확인 필요',
  },
  {
    id: 'INQ-1003',
    category: '결제',
    status: '완료',
    title: '구독 영수증 재발급 요청',
    author: '이소라',
    createdAt: '2026-07-09 16:40',
    content: '지난달 구독 결제 영수증을 다시 받을 수 있을까요?',
    response: '등록된 이메일로 영수증을 재발송했습니다.',
    memo: '2026-07-09 처리 완료',
  },
]

const statusFilters = ['전체', '대기', '확인 중', '완료'] as const

type StatusFilter = (typeof statusFilters)[number]

function createDraft(inquiry: Inquiry): InquiryDraft {
  return {
    memo: inquiry.memo,
    response: inquiry.response,
    status: inquiry.status,
  }
}

export function AdminInquiries() {
  const [inquiries, setInquiries] = useState(initialInquiries)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('전체')
  const [mode, setMode] = useState<InquiryMode>('list')
  const [selectedInquiryId, setSelectedInquiryId] = useState(initialInquiries[0].id)
  const [draftInquiry, setDraftInquiry] = useState<InquiryDraft>(() => createDraft(initialInquiries[0]))
  const [saveMessage, setSaveMessage] = useState('')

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

  function saveSelectedInquiry() {
    if (!selectedInquiry) return
    setInquiries((currentInquiries) =>
      currentInquiries.map((inquiry) =>
        inquiry.id === selectedInquiryId ? { ...inquiry, ...draftInquiry } : inquiry,
      ),
    )
    appendAuditRecord({ moduleCode: 'A-02', moduleName: '문의/신고 관리', actionType: selectedInquiry.category === '신고' ? '신고 처리' : '문의 답변', targetType: selectedInquiry.category === '신고' ? '신고' : '문의', targetId: selectedInquiry.id, targetName: selectedInquiry.title, before: selectedInquiry.status, after: draftInquiry.status, summary: draftInquiry.response || draftInquiry.memo || '처리 기록 저장', relatedPath: '/admin/inquiries', requestMethod: 'PUT', requestPath: `/admin/inquiries/${selectedInquiry.id}`, memo: draftInquiry.memo })
    setSaveMessage('처리 기록이 저장되었습니다.')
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
                placeholder="관리자만 확인할 처리 메모를 입력하세요."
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
            <button type="button" onClick={saveSelectedInquiry}>
              처리 기록 저장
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

      {filteredInquiries.length > 0 ? (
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
