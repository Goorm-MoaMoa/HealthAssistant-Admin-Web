import { useEffect, useMemo, useState } from 'react'
import {
  getAdminCoachingMessages,
  getAdminCoachingStats,
  sendAdminManualCoaching,
  type CoachingMessageApiRecord,
} from '../api/adminApi'
import { appendAuditRecord } from '../state/adminAudit'
import '../styles/AdminCoaching.css'

type CategoryFilter = 'ALL' | 'SLEEP' | 'ACTIVITY' | 'HEART_RATE' | 'BODY' | 'FATIGUE' | 'GENERAL'

const CATEGORY_LABELS: Record<string, { label: string; color: string }> = {
  SLEEP: { label: '수면 관리', color: '#6366f1' },
  ACTIVITY: { label: '활동량 관리', color: '#10b981' },
  HEART_RATE: { label: '심박수 관리', color: '#ef4444' },
  BODY: { label: '체성분/인바디', color: '#f59e0b' },
  FATIGUE: { label: '피로도 집중', color: '#ec4899' },
  GENERAL: { label: '일반 코칭', color: '#6b7280' },
}

function dateText(value: string) {
  return value?.replace('T', ' ').slice(0, 16) || '-'
}

export function AdminCoaching() {
  const [messages, setMessages] = useState<CoachingMessageApiRecord[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('ALL')
  const [searchTerm, setSearchTerm] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [selectedMessage, setSelectedMessage] = useState<CoachingMessageApiRecord | null>(null)

  // 수동 코칭 발송 모달 상태
  const [isComposeOpen, setIsComposeOpen] = useState(false)
  const [targetEmail, setTargetEmail] = useState('')
  const [category, setCategory] = useState('GENERAL')
  const [coachText, setCoachText] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [feedbackMsg, setFeedbackMsg] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    loadData(controller.signal)
    return () => controller.abort()
  }, [])

  function loadData(signal?: AbortSignal) {
    setIsLoading(true)
    Promise.all([
      getAdminCoachingMessages(signal, 0, 100).catch(() => ({ content: [], totalElements: 0 })),
      getAdminCoachingStats(signal).catch(() => ({ totalCount: 0 })),
    ])
      .then(([page, stats]) => {
        setMessages(page.content)
        setTotalCount(stats.totalCount || page.totalElements || page.content.length)
        setFeedbackMsg('')
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setFeedbackMsg(error instanceof Error ? error.message : '코칭 메시지를 불러오지 못했습니다.')
      })
      .finally(() => setIsLoading(false))
  }

  const filtered = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase()
    return messages.filter((msg) => {
      const matchCat = selectedCategory === 'ALL' || msg.category === selectedCategory
      const matchSearch =
        !keyword ||
        msg.message.toLowerCase().includes(keyword) ||
        (msg.userEmail && msg.userEmail.toLowerCase().includes(keyword)) ||
        msg.coachingMessageId.toLowerCase().includes(keyword)
      return matchCat && matchSearch
    })
  }, [messages, selectedCategory, searchTerm])

  async function handleSendManual() {
    if (!targetEmail.trim()) {
      alert('대상 회원 이메일을 입력해 주세요.')
      return
    }
    if (!coachText.trim()) {
      alert('코칭 메시지 내용을 입력해 주세요.')
      return
    }

    setIsSending(true)
    try {
      const result = await sendAdminManualCoaching({
        userEmail: targetEmail.trim(),
        category,
        message: coachText.trim(),
      })

      appendAuditRecord({
        moduleCode: 'A-08',
        moduleName: '코칭 관리',
        actionType: '수동 코칭 발송',
        targetType: '회원',
        targetId: targetEmail.trim(),
        targetName: targetEmail.trim(),
        before: '-',
        after: `[${category}] ${coachText.slice(0, 30)}...`,
        summary: `회원 ${targetEmail} 에게 수동 코칭 메시지 및 푸시 알림 발송`,
        relatedPath: '/admin/coaching',
        requestMethod: 'POST',
        requestPath: '/api/admin/coaching/messages',
      })

      alert('코칭 메시지와 푸시 알림이 성공적으로 전송되었습니다!')
      setIsComposeOpen(false)
      setTargetEmail('')
      setCoachText('')
      setCategory('GENERAL')
      loadData()
    } catch (error) {
      alert(error instanceof Error ? error.message : '발송에 실패했습니다.')
    } finally {
      setIsSending(false)
    }
  }

  return (
    <section className="content-panel coaching-panel">
      <div className="coaching-heading">
        <div className="coaching-title-row">
          <div>
            <span>A-08 · 코칭 메시지 관리</span>
            <h2>코칭 콘텐츠 관리</h2>
            <p>AI 자동 분석 코칭 이력을 모니터링하고 회원에게 1:1 맞춤 코칭 메시지를 직접 발송합니다.</p>
          </div>
          <div>
            <button className="primary-action" type="button" onClick={() => setIsComposeOpen(true)}>
              ＋ 수동 코칭 작성 및 발송
            </button>
          </div>
        </div>
      </div>

      {feedbackMsg && <p className="coaching-error">{feedbackMsg}</p>}

      {/* 필터 및 검색 바 */}
      <div className="coaching-filters">
        <input
          type="search"
          placeholder="메시지 내용, 회원 이메일, ID 검색"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />

        <select value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value as CategoryFilter)}>
          <option value="ALL">전체 카테고리 ({totalCount}건)</option>
          <option value="SLEEP">수면 관리 (SLEEP)</option>
          <option value="ACTIVITY">활동량 관리 (ACTIVITY)</option>
          <option value="HEART_RATE">심박수 관리 (HEART_RATE)</option>
          <option value="BODY">체성분/인바디 (BODY)</option>
          <option value="FATIGUE">피로도 집중 (FATIGUE)</option>
          <option value="GENERAL">일반 코칭 (GENERAL)</option>
        </select>

        <button type="button" onClick={() => loadData()}>
          🔄 새로고침
        </button>
      </div>

      {/* 코칭 목록 테이블 */}
      {isLoading ? (
        <div className="empty-state">
          <p>코칭 메시지 목록을 불러오는 중입니다...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <h3>발행된 코칭 메시지가 없습니다.</h3>
          <p>회원이 건강 데이터를 동기화하거나, 상단의 <strong>[수동 코칭 작성]</strong> 버튼을 통해 메시지를 발송해 보세요.</p>
        </div>
      ) : (
        <div className="coaching-data-table">
          <div className="table-head" style={{ gridTemplateColumns: '120px 140px 100px 1fr 150px 90px' }}>
            <span>카테고리</span>
            <span>피로도 점수</span>
            <span>대상 회원</span>
            <span>코칭 메시지 내용</span>
            <span>발송 일시</span>
            <span>관리</span>
          </div>
          {filtered.map((msg) => {
            const catInfo = CATEGORY_LABELS[msg.category] || CATEGORY_LABELS.GENERAL
            return (
              <div
                key={msg.coachingMessageId}
                className="table-row"
                style={{ gridTemplateColumns: '120px 140px 100px 1fr 150px 90px' }}
              >
                <span>
                  <em style={{ backgroundColor: `${catInfo.color}15`, color: catInfo.color }}>{catInfo.label}</em>
                </span>
                <span>{msg.fatigueScore !== null && msg.fatigueScore !== undefined ? `${msg.fatigueScore}점` : '-'}</span>
                <span>{msg.userEmail || '회원'}</span>
                <span style={{ textAlign: 'left', justifyContent: 'flex-start', padding: '12px 16px' }}>
                  {msg.message}
                </span>
                <span>{dateText(msg.createdAt)}</span>
                <span>
                  <button type="button" onClick={() => setSelectedMessage(msg)}>
                    상세보기
                  </button>
                </span>
              </div>
            )
          })}
        </div>
      )}

      {/* 상세 보기 모달 */}
      {selectedMessage && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
          }}
          onClick={() => setSelectedMessage(null)}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: '12px',
              padding: '28px',
              maxWidth: '560px',
              width: '90%',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '18px' }}>코칭 메시지 상세</h3>
              <button type="button" onClick={() => setSelectedMessage(null)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '18px' }}>
                ✕
              </button>
            </div>
            <div style={{ display: 'grid', gap: '12px', fontSize: '14px' }}>
              <div>
                <strong>카테고리:</strong> {(CATEGORY_LABELS[selectedMessage.category] || CATEGORY_LABELS.GENERAL).label}
              </div>
              {selectedMessage.fatigueScore !== null && selectedMessage.fatigueScore !== undefined && (
                <div>
                  <strong>피로도 점수:</strong> {selectedMessage.fatigueScore}점
                </div>
              )}
              <div>
                <strong>발송 일시:</strong> {dateText(selectedMessage.createdAt)}
              </div>
              <div>
                <strong>코칭 본문:</strong>
                <div style={{ background: '#f9fafb', padding: '14px', borderRadius: '8px', marginTop: '6px', lineHeight: '1.6', whiteSpace: 'pre-wrap' }}>
                  {selectedMessage.message}
                </div>
              </div>
            </div>
            <div style={{ marginTop: '20px', textAlign: 'right' }}>
              <button className="primary-action" type="button" onClick={() => setSelectedMessage(null)}>
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 수동 코칭 작성 모달 */}
      {isComposeOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
          }}
          onClick={() => setIsComposeOpen(false)}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: '12px',
              padding: '28px',
              maxWidth: '560px',
              width: '90%',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '18px' }}>1:1 맞춤 코칭 메시지 발송</h3>
              <button type="button" onClick={() => setIsComposeOpen(false)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '18px' }}>
                ✕
              </button>
            </div>
            <p style={{ color: '#6b7280', fontSize: '13px', margin: '0 0 16px' }}>
              회원에게 맞춤 조언을 작성하여 전송하면, 회원의 코칭 목록에 추가되고 <strong>스마트폰 푸시 알림(FCM)</strong>이 즉시 발송됩니다.
            </p>
            <div className="coaching-form">
              <label>
                <span>대상 회원 이메일</span>
                <input
                  type="email"
                  placeholder="예: user@example.com"
                  value={targetEmail}
                  onChange={(e) => setTargetEmail(e.target.value)}
                />
              </label>

              <label>
                <span>카테고리</span>
                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="GENERAL">일반 건강 코칭</option>
                  <option value="SLEEP">수면 관리 코칭</option>
                  <option value="ACTIVITY">활동량/운동 코칭</option>
                  <option value="HEART_RATE">심박수/순환기 코칭</option>
                  <option value="BODY">체성분/다이어트 코칭</option>
                  <option value="FATIGUE">피로 회복 코칭</option>
                </select>
              </label>

              <label>
                <span>코칭 메시지 내용</span>
                <textarea
                  rows={6}
                  placeholder="회원에게 전달할 맞춤 조언 및 피드백을 작성해 주세요."
                  value={coachText}
                  onChange={(e) => setCoachText(e.target.value)}
                />
              </label>
            </div>
            <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button type="button" onClick={() => setIsComposeOpen(false)} disabled={isSending}>
                취소
              </button>
              <button className="primary-action" type="button" onClick={() => void handleSendManual()} disabled={isSending}>
                {isSending ? '발송 중...' : '🔔 코칭 및 푸시 알림 발송'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
