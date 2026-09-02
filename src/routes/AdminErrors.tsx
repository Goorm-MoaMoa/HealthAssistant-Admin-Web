import { useEffect, useMemo, useState } from 'react'
import {
  getAdminErrorLogs,
  getAdminErrorStats,
  updateAdminErrorStatus,
  assignAdminError,
  updateAdminErrorMemo,
  type ErrorLogApiRecord,
} from '../api/adminApi'
import { appendAuditRecord } from '../state/adminAudit'

const SEVERITY_CONFIG: Record<string, { label: string; bg: string; text: string }> = {
  CRITICAL: { label: '치명적 (CRITICAL)', bg: '#fef2f2', text: '#b91c1c' },
  HIGH: { label: '높음 (HIGH)', bg: '#fff7ed', text: '#c2410c' },
  MEDIUM: { label: '보통 (MEDIUM)', bg: '#fefce8', text: '#854d0e' },
  LOW: { label: '낮음 (LOW)', bg: '#f3f4f6', text: '#4b5563' },
}

const STATUS_CONFIG: Record<string, { label: string; bg: string; text: string }> = {
  NEW: { label: '신규 (미확인)', bg: '#fef2f2', text: '#b91c1c' },
  INVESTIGATING: { label: '조사/처리 중', bg: '#eff6ff', text: '#1d4ed8' },
  RESOLVED: { label: '해결 완료', bg: '#ecfdf5', text: '#047857' },
}

function dateText(value: string | undefined) {
  return value?.replace('T', ' ').slice(0, 19) || '-'
}

export function AdminErrors() {
  const [errors, setErrors] = useState<ErrorLogApiRecord[]>([])
  const [stats, setStats] = useState<Record<string, any>>({})
  const [severityFilter, setSeverityFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [searchTerm, setSearchTerm] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [selectedError, setSelectedError] = useState<ErrorLogApiRecord | null>(null)

  // 조치 상태 편집 state
  const [editStatus, setEditStatus] = useState('')
  const [editAssignee, setEditAssignee] = useState('')
  const [editMemo, setEditMemo] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [feedbackMsg, setFeedbackMsg] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    loadData(controller.signal)
    return () => controller.abort()
  }, [severityFilter, statusFilter])

  function loadData(signal?: AbortSignal) {
    setIsLoading(true)
    Promise.all([
      getAdminErrorLogs({ severity: severityFilter, status: statusFilter, size: 100 }, signal).catch(() => ({ content: [] })),
      getAdminErrorStats(signal).catch(() => ({})),
    ])
      .then(([page, statsData]) => {
        setErrors(page.content || [])
        setStats(statsData || {})
        setFeedbackMsg('')
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setFeedbackMsg(err instanceof Error ? err.message : '오류 로그를 불러오지 못했습니다.')
      })
      .finally(() => setIsLoading(false))
  }

  const filteredErrors = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase()
    return errors.filter((err) => {
      return (
        !keyword ||
        err.message.toLowerCase().includes(keyword) ||
        err.requestPath.toLowerCase().includes(keyword) ||
        (err.requestIp && err.requestIp.toLowerCase().includes(keyword)) ||
        (err.errorType && err.errorType.toLowerCase().includes(keyword)) ||
        (err.userEmail && err.userEmail.toLowerCase().includes(keyword))
      )
    })
  }, [errors, searchTerm])

  function openDetail(error: ErrorLogApiRecord) {
    setSelectedError(error)
    setEditStatus(error.status)
    setEditAssignee(error.assignedTo || '')
    setEditMemo(error.memo || '')
  }

  async function handleSaveActions() {
    if (!selectedError) return
    setIsSaving(true)
    try {
      if (editStatus !== selectedError.status) {
        await updateAdminErrorStatus(selectedError.errorId, editStatus)
      }
      if (editAssignee !== (selectedError.assignedTo || '')) {
        await assignAdminError(selectedError.errorId, editAssignee.trim())
      }
      if (editMemo !== (selectedError.memo || '')) {
        await updateAdminErrorMemo(selectedError.errorId, editMemo.trim())
      }

      const safeTargetName =
        selectedError.message.length > 100
          ? selectedError.message.slice(0, 97) + '...'
          : selectedError.message

      appendAuditRecord({
        moduleCode: 'A-03',
        moduleName: '오류 로그 관리',
        actionType: '오류 처리 상태 및 조치 변경',
        targetType: '오류 로그',
        targetId: `ERR-${selectedError.errorId}`,
        targetName: safeTargetName,
        before: selectedError.status,
        after: editStatus,
        summary: `담당자: ${editAssignee || '미배정'} / 상태: ${editStatus}`,
        relatedPath: '/admin/errors',
        requestMethod: 'PUT',
        requestPath: `/api/admin/errors/${selectedError.errorId}`,
        memo: editMemo,
      })

      alert('오류 조치 내역이 성공적으로 저장되었습니다.')
      setSelectedError(null)
      loadData()
    } catch (err) {
      alert(err instanceof Error ? err.message : '저장에 실패했습니다.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section className="content-panel" style={{ padding: '24px' }}>
      {/* 상단 헤더 및 통계 카드 */}
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '24px', fontWeight: 800, margin: '0 0 6px' }}>오류 로그 모니터링</h2>
        <p style={{ color: '#6b7280', margin: 0, fontSize: '14px' }}>
          서버에서 발생한 모든 예외와 장애를 실시간으로 추적하고 사후 조치 및 담당자를 관리합니다.
        </p>
      </div>

      {feedbackMsg && <p style={{ padding: '12px', background: '#fef2f2', color: '#b91c1c', borderRadius: '6px' }}>{feedbackMsg}</p>}

      {/* 통계 요약 그리드 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '10px', padding: '18px' }}>
          <span style={{ fontSize: '13px', color: '#6b7280', fontWeight: 700 }}>전체 발생 (최근 7일)</span>
          <div style={{ fontSize: '28px', fontWeight: 900, color: '#111827', marginTop: '6px' }}>
            {stats.totalLast7Days ?? errors.length}
            <small style={{ fontSize: '14px', fontWeight: 500, marginLeft: '4px' }}>건</small>
          </div>
        </div>

        <div style={{ background: '#fff', border: '1px solid #fecaca', borderRadius: '10px', padding: '18px' }}>
          <span style={{ fontSize: '13px', color: '#b91c1c', fontWeight: 700 }}>치명적 (CRITICAL)</span>
          <div style={{ fontSize: '28px', fontWeight: 900, color: '#b91c1c', marginTop: '6px' }}>
            {stats.severityCounts?.CRITICAL ?? errors.filter((e) => e.severity === 'CRITICAL').length}
            <small style={{ fontSize: '14px', fontWeight: 500, marginLeft: '4px' }}>건</small>
          </div>
        </div>

        <div style={{ background: '#fff', border: '1px solid #fed7aa', borderRadius: '10px', padding: '18px' }}>
          <span style={{ fontSize: '13px', color: '#c2410c', fontWeight: 700 }}>높음 (HIGH)</span>
          <div style={{ fontSize: '28px', fontWeight: 900, color: '#c2410c', marginTop: '6px' }}>
            {stats.severityCounts?.HIGH ?? errors.filter((e) => e.severity === 'HIGH').length}
            <small style={{ fontSize: '14px', fontWeight: 500, marginLeft: '4px' }}>건</small>
          </div>
        </div>

        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '10px', padding: '18px' }}>
          <span style={{ fontSize: '13px', color: '#4b5563', fontWeight: 700 }}>미해결 상태 (NEW)</span>
          <div style={{ fontSize: '28px', fontWeight: 900, color: '#dc2626', marginTop: '6px' }}>
            {stats.unresolvedCount ?? errors.filter((e) => e.status === 'NEW').length}
            <small style={{ fontSize: '14px', fontWeight: 500, marginLeft: '4px' }}>건</small>
          </div>
        </div>
      </div>

      {/* 검색 및 필터 툴바 */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1.4fr 180px 180px auto',
          gap: '12px',
          background: '#fff',
          border: '1px solid #e5e7eb',
          borderRadius: '8px',
          padding: '14px',
          marginBottom: '20px',
        }}
      >
        <input
          type="search"
          placeholder="에러 메시지, API 요청 경로, IP, 이메일 검색"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{ height: '42px', padding: '0 12px', border: '1px solid #d1d5db', borderRadius: '6px' }}
        />

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          style={{ height: '42px', padding: '0 12px', border: '1px solid #d1d5db', borderRadius: '6px' }}
        >
          <option value="ALL">전체 심각도</option>
          <option value="CRITICAL">치명적 (CRITICAL)</option>
          <option value="HIGH">높음 (HIGH)</option>
          <option value="MEDIUM">보통 (MEDIUM)</option>
          <option value="LOW">낮음 (LOW)</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ height: '42px', padding: '0 12px', border: '1px solid #d1d5db', borderRadius: '6px' }}
        >
          <option value="ALL">전체 조치 상태</option>
          <option value="NEW">신규 (미확인)</option>
          <option value="INVESTIGATING">조사/처리 중</option>
          <option value="RESOLVED">해결 완료</option>
        </select>

        <button
          type="button"
          onClick={() => loadData()}
          style={{
            height: '42px',
            padding: '0 18px',
            background: '#1f2937',
            color: '#fff',
            border: 'none',
            borderRadius: '6px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          🔄 새로고침
        </button>
      </div>

      {/* 에러 목록 테이블 */}
      {isLoading ? (
        <p className="empty-state">오류 로그를 불러오는 중입니다...</p>
      ) : filteredErrors.length === 0 ? (
        <p className="empty-state">조건에 해당하는 오류 로그가 없습니다.</p>
      ) : (
        <div style={{ border: '1px solid #e5e7eb', borderRadius: '8px', overflow: 'hidden', background: '#fff' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '80px 140px 140px 1fr 120px 160px 130px 90px',
              background: '#f9fafb',
              fontWeight: 800,
              fontSize: '13px',
              padding: '12px 14px',
              borderBottom: '1px solid #e5e7eb',
              textAlign: 'center',
            }}
          >
            <span>ID</span>
            <span>심각도</span>
            <span>에러 코드</span>
            <span style={{ textAlign: 'left' }}>에러 메시지 / 요청 경로</span>
            <span>요청 IP</span>
            <span>발생 일시</span>
            <span>조치 상태</span>
            <span>상세</span>
          </div>

          {filteredErrors.map((err) => {
            const sev = SEVERITY_CONFIG[err.severity] || SEVERITY_CONFIG.LOW
            const st = STATUS_CONFIG[err.status] || STATUS_CONFIG.NEW
            return (
              <div
                key={err.errorId}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '80px 140px 140px 1fr 120px 160px 130px 90px',
                  alignItems: 'center',
                  padding: '12px 14px',
                  borderBottom: '1px solid #f3f4f6',
                  fontSize: '13px',
                  textAlign: 'center',
                }}
              >
                <span>#{err.errorId}</span>
                <span>
                  <em
                    style={{
                      fontStyle: 'normal',
                      padding: '4px 8px',
                      borderRadius: '4px',
                      fontSize: '11px',
                      fontWeight: 800,
                      background: sev.bg,
                      color: sev.text,
                    }}
                  >
                    {err.severity}
                  </em>
                </span>
                <span style={{ fontWeight: 700, color: '#374151' }}>{err.errorCode}</span>
                <div style={{ textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  <div style={{ fontWeight: 700, color: '#111827' }}>{err.message}</div>
                  <small style={{ color: '#6b7280' }}>
                    {err.requestMethod} {err.requestPath}
                  </small>
                </div>
                <span style={{ color: '#6b7280', fontSize: '12px' }}>{err.requestIp || '-'}</span>
                <span style={{ color: '#6b7280', fontSize: '12px' }}>{dateText(err.createdAt)}</span>
                <span>
                  <em
                    style={{
                      fontStyle: 'normal',
                      padding: '4px 8px',
                      borderRadius: '4px',
                      fontSize: '11px',
                      fontWeight: 800,
                      background: st.bg,
                      color: st.text,
                    }}
                  >
                    {st.label.split(' ')[0]}
                  </em>
                </span>
                <span>
                  <button
                    type="button"
                    onClick={() => openDetail(err)}
                    style={{
                      padding: '5px 10px',
                      border: '1px solid #d1d5db',
                      borderRadius: '4px',
                      background: '#fff',
                      cursor: 'pointer',
                      fontWeight: 700,
                    }}
                  >
                    상세
                  </button>
                </span>
              </div>
            )
          })}
        </div>
      )}

      {/* 상세 및 조치 모달 */}
      {selectedError && (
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
          onClick={() => setSelectedError(null)}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: '12px',
              padding: '28px',
              maxWidth: '750px',
              width: '95%',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <div>
                <span style={{ fontSize: '12px', color: '#6b7280', fontWeight: 800 }}>ERROR #{selectedError.errorId}</span>
                <h3 style={{ margin: '4px 0 0', fontSize: '20px' }}>{selectedError.message}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedError(null)}
                style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '20px' }}
              >
                ✕
              </button>
            </div>

            {/* 기본 정보 */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', fontSize: '13px', marginBottom: '18px', background: '#f9fafb', padding: '14px', borderRadius: '8px' }}>
              <div><strong>심각도:</strong> {selectedError.severity}</div>
              <div><strong>에러 코드:</strong> {selectedError.errorCode} ({selectedError.errorType})</div>
              <div><strong>발생 일시:</strong> {dateText(selectedError.createdAt)}</div>
              <div><strong>요청자 IP:</strong> {selectedError.requestIp || '-'}</div>
              <div><strong>요청 API:</strong> {selectedError.requestMethod} {selectedError.requestPath}</div>
              <div><strong>발생 계정:</strong> {selectedError.userEmail || '-'}</div>
            </div>

            {/* 스택 트레이스 */}
            {selectedError.stackTrace && (
              <div style={{ marginBottom: '20px' }}>
                <strong style={{ fontSize: '14px' }}>스택 트레이스 (Stack Trace)</strong>
                <pre
                  style={{
                    background: '#1f2937',
                    color: '#f87171',
                    padding: '14px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    maxHeight: '220px',
                    overflow: 'auto',
                    marginTop: '6px',
                    whiteSpace: 'pre-wrap',
                    lineHeight: '1.5',
                  }}
                >
                  {selectedError.stackTrace}
                </pre>
              </div>
            )}

            {/* 조치 및 메모 입력 폼 */}
            <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: '18px', display: 'grid', gap: '14px' }}>
              <h4 style={{ margin: 0, fontSize: '16px' }}>🛠️ 장애 조치 및 메모 등록</h4>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', fontWeight: 700 }}>
                  처리 상태 변경
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    style={{ height: '40px', padding: '0 10px', border: '1px solid #d1d5db', borderRadius: '6px' }}
                  >
                    <option value="NEW">신규 (미확인)</option>
                    <option value="INVESTIGATING">조사/처리 중</option>
                    <option value="RESOLVED">해결 완료</option>
                  </select>
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', fontWeight: 700 }}>
                  담당자 배정
                  <input
                    type="text"
                    placeholder="예: dev@example.com"
                    value={editAssignee}
                    onChange={(e) => setEditAssignee(e.target.value)}
                    style={{ height: '40px', padding: '0 10px', border: '1px solid #d1d5db', borderRadius: '6px' }}
                  />
                </label>
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', fontWeight: 700 }}>
                조치 메모 / 사유
                <textarea
                  rows={3}
                  placeholder="오류 원인 파악 내용 및 사후 조치 내역을 기록하세요."
                  value={editMemo}
                  onChange={(e) => setEditMemo(e.target.value)}
                  style={{ padding: '10px', border: '1px solid #d1d5db', borderRadius: '6px', resize: 'vertical' }}
                />
              </label>
            </div>

            <div style={{ marginTop: '22px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setSelectedError(null)}
                disabled={isSaving}
                style={{ padding: '8px 16px', border: '1px solid #d1d5db', borderRadius: '6px', background: '#fff', cursor: 'pointer' }}
              >
                닫기
              </button>
              <button
                type="button"
                onClick={() => void handleSaveActions()}
                disabled={isSaving}
                style={{
                  padding: '8px 20px',
                  border: 'none',
                  borderRadius: '6px',
                  background: '#1f2937',
                  color: '#fff',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {isSaving ? '저장 중...' : '조치 기록 저장'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}