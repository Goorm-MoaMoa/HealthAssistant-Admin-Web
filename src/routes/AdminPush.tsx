import { useEffect, useState } from 'react'
import {
  getAdminPushHistory,
  sendAdminPush,
  type PushNotificationApiRecord,
} from '../api/adminApi'
import { appendAuditRecord } from '../state/adminAudit'

type PushMode = 'list' | 'compose' | 'audience' | 'send' | 'completed'

interface PushDraft {
  title: string
  body: string
  type: string
  link: string
  targetType: 'ALL' | 'USER'
  targetUserEmail: string
  method: '즉시 발송' | '예약 발송'
  scheduledDate: string
  scheduledTime: string
  vibration: boolean
  sound: boolean
}

const emptyDraft: PushDraft = {
  title: '',
  body: '',
  type: '공지/정보',
  link: '',
  targetType: 'ALL',
  targetUserEmail: '',
  method: '즉시 발송',
  scheduledDate: new Date().toISOString().slice(0, 10),
  scheduledTime: '10:00',
  vibration: true,
  sound: true,
}

function dateText(val?: string) {
  return val ? val.replace('T', ' ').slice(0, 19) : '-'
}

export function AdminPush() {
  const [mode, setMode] = useState<PushMode>('list')
  const [history, setHistory] = useState<PushNotificationApiRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [draft, setDraft] = useState<PushDraft>({ ...emptyDraft })
  const [errorMsg, setErrorMsg] = useState('')
  const [lastResult, setLastResult] = useState<PushNotificationApiRecord | null>(null)

  useEffect(() => {
    loadHistory()
  }, [])

  function loadHistory() {
    setIsLoading(true)
    getAdminPushHistory()
      .then((data) => {
        setHistory(data.content || [])
      })
      .catch((err) => {
        console.warn('푸시 이력 로드 실패:', err)
      })
      .finally(() => setIsLoading(false))
  }

  function startCompose() {
    setDraft({ ...emptyDraft, scheduledDate: new Date().toISOString().slice(0, 10) })
    setErrorMsg('')
    setMode('compose')
  }

  function validateCompose() {
    if (!draft.title.trim() || !draft.body.trim()) {
      setErrorMsg('알림 제목과 내용을 모두 입력해 주세요.')
      return
    }
    setErrorMsg('')
    setMode('audience')
  }

  function validateAudience() {
    if (draft.targetType === 'USER' && !draft.targetUserEmail.trim()) {
      setErrorMsg('발송할 대상 회원의 이메일을 입력해 주세요.')
      return
    }
    setErrorMsg('')
    setMode('send')
  }

  async function executeSend() {
    setIsSending(true)
    setErrorMsg('')
    try {
      let scheduledAt: string | undefined = undefined
      if (draft.method === '예약 발송' && draft.scheduledDate && draft.scheduledTime) {
        scheduledAt = `${draft.scheduledDate}T${draft.scheduledTime}:00`
      }

      const res = await sendAdminPush({
        title: draft.title.trim(),
        body: draft.body.trim(),
        targetType: draft.targetType,
        targetValue: draft.targetType === 'USER' ? draft.targetUserEmail.trim() : undefined,
        scheduledAt,
      })

      setLastResult(res)

      // 감사 로그 기록
      appendAuditRecord({
        moduleCode: 'A-09',
        moduleName: '푸시알림 관리',
        actionType: '푸시 알림 발송',
        targetType: '푸시알림',
        targetId: `PUSH-${res.pushId}`,
        targetName: res.title,
        before: '발송 요청',
        after: res.status || 'SENT',
        summary: `${draft.targetType === 'ALL' ? '전체 회원' : draft.targetUserEmail} 대상 푸시 발송: ${res.title}`,
        relatedPath: '/admin/push',
        requestMethod: 'POST',
        requestPath: '/api/admin/push',
      })

      setMode('completed')
      loadHistory()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '푸시 발송 중 오류가 발생했습니다.')
    } finally {
      setIsSending(false)
    }
  }

  // 1. [compose 모드] 알림 작성 화면
  if (mode === 'compose') {
    return (
      <section className="content-panel push-panel">
        <div className="push-heading">
          <span>A-09-2</span>
          <h2>알림 작성</h2>
          <p>푸시 알림 메시지를 작성하고 스마트폰 화면 미리보기를 확인하세요.</p>
        </div>

        <div className="push-compose-grid">
          <div className="push-form-card">
            <h3>알림 정보</h3>

            <label>
              <span>알림 제목 *</span>
              <div className="push-counted">
                <input
                  maxLength={50}
                  value={draft.title}
                  onChange={(e) => setDraft((c) => ({ ...c, title: e.target.value }))}
                  placeholder="예: 💡 건강 습관 알림"
                />
                <small>{draft.title.length}/50</small>
              </div>
            </label>

            <label>
              <span>알림 내용 *</span>
              <div className="push-counted">
                <textarea
                  maxLength={200}
                  rows={4}
                  value={draft.body}
                  onChange={(e) => setDraft((c) => ({ ...c, body: e.target.value }))}
                  placeholder="사용자에게 전달할 알림 내용을 작성하세요."
                />
                <small>{draft.body.length}/200</small>
              </div>
            </label>

            <label>
              <span>알림 유형</span>
              <select value={draft.type} onChange={(e) => setDraft((c) => ({ ...c, type: e.target.value }))}>
                <option>공지/정보</option>
                <option>챌린지/이벤트</option>
                <option>미션/리마인드</option>
                <option>맞춤 건강 코칭</option>
              </select>
            </label>

            <label>
              <span>딥링크 / 앱 내 이동 경로</span>
              <input
                value={draft.link}
                onChange={(e) => setDraft((c) => ({ ...c, link: e.target.value }))}
                placeholder="예: healthassistant://coaching"
              />
            </label>

            <div className="push-options" style={{ marginTop: '14px', display: 'flex', gap: '20px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={draft.vibration}
                  onChange={(e) => setDraft((c) => ({ ...c, vibration: e.target.checked }))}
                />
                진동 알림 사용
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={draft.sound}
                  onChange={(e) => setDraft((c) => ({ ...c, sound: e.target.checked }))}
                />
                소리 알림 사용
              </label>
            </div>

            {errorMsg && <p className="push-error" style={{ color: '#b91c1c', marginTop: '12px' }}>{errorMsg}</p>}
          </div>

          <PhonePreview title={draft.title} body={draft.body} type={draft.type} link={draft.link} />
        </div>

        <div className="detail-actions push-actions">
          <button className="secondary-action" type="button" onClick={() => setMode('list')}>
            취소
          </button>
          <button type="button" onClick={validateCompose}>
            다음 (대상 설정)
          </button>
        </div>
      </section>
    )
  }

  // 2. [audience 모드] 대상자 설정 화면
  if (mode === 'audience') {
    return (
      <section className="content-panel push-panel">
        <div className="push-heading">
          <span>A-09-3</span>
          <h2>발송 대상 설정</h2>
          <p>푸시 알림을 수신할 대상을 지정하세요.</p>
        </div>

        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '10px', padding: '24px', maxWidth: '640px', margin: '0 auto 24px' }}>
          <h3>발송 대상 선택</h3>
          <div style={{ display: 'grid', gap: '14px', marginTop: '14px' }}>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', padding: '12px', border: '1px solid #d1d5db', borderRadius: '8px', cursor: 'pointer' }}>
              <input
                type="radio"
                name="targetType"
                checked={draft.targetType === 'ALL'}
                onChange={() => setDraft((c) => ({ ...c, targetType: 'ALL' }))}
              />
              <div>
                <strong>전체 회원 발송 (ALL)</strong>
                <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#6b7280' }}>
                  FCM 토큰이 등록된 모든 활성 사용자에게 브로드캐스트 푸시 알림을 발송합니다.
                </p>
              </div>
            </label>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', padding: '12px', border: '1px solid #d1d5db', borderRadius: '8px', cursor: 'pointer' }}>
              <input
                type="radio"
                name="targetType"
                checked={draft.targetType === 'USER'}
                onChange={() => setDraft((c) => ({ ...c, targetType: 'USER' }))}
              />
              <div style={{ width: '100%' }}>
                <strong>특정 회원 1:1 발송 (USER)</strong>
                <p style={{ margin: '4px 0 8px', fontSize: '13px', color: '#6b7280' }}>
                  지정한 특정 회원 1명에게 개별 푸시 알림을 발송합니다.
                </p>
                {draft.targetType === 'USER' && (
                  <input
                    type="email"
                    placeholder="수신 회원 이메일 입력 (예: onetest@test.com)"
                    value={draft.targetUserEmail}
                    onChange={(e) => setDraft((c) => ({ ...c, targetUserEmail: e.target.value }))}
                    style={{ width: '100%', height: '40px', padding: '0 10px', border: '1px solid #d1d5db', borderRadius: '6px' }}
                  />
                )}
              </div>
            </label>
          </div>

          {errorMsg && <p style={{ color: '#b91c1c', marginTop: '14px' }}>{errorMsg}</p>}
        </div>

        <div className="detail-actions push-actions">
          <button className="secondary-action" type="button" onClick={() => setMode('compose')}>
            이전
          </button>
          <button type="button" onClick={validateAudience}>
            다음 (발송 방식)
          </button>
        </div>
      </section>
    )
  }

  // 3. [send 모드] 발송 방식 및 최종 확인
  if (mode === 'send') {
    return (
      <section className="content-panel push-panel">
        <div className="push-heading">
          <span>A-09-6</span>
          <h2>발송 방식 및 최종 확인</h2>
          <p>알림을 즉시 발송하거나 예약 발송을 선택하여 최종 진행합니다.</p>
        </div>

        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '10px', padding: '24px', maxWidth: '640px', margin: '0 auto 24px' }}>
          <div style={{ background: '#f9fafb', padding: '16px', borderRadius: '8px', marginBottom: '20px' }}>
            <div style={{ fontSize: '13px', color: '#6b7280' }}>발송 대상</div>
            <strong style={{ fontSize: '16px' }}>{draft.targetType === 'ALL' ? '전체 회원' : `회원 (${draft.targetUserEmail})`}</strong>
            <div style={{ fontSize: '13px', color: '#6b7280', marginTop: '10px' }}>알림 제목</div>
            <strong style={{ fontSize: '16px' }}>{draft.title}</strong>
            <div style={{ fontSize: '13px', color: '#6b7280', marginTop: '10px' }}>알림 내용</div>
            <p style={{ margin: '4px 0 0', color: '#374151' }}>{draft.body}</p>
          </div>

          <h3>발송 방식 선택</h3>
          <div style={{ display: 'grid', gap: '10px', marginTop: '12px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
              <input
                type="radio"
                name="method"
                checked={draft.method === '즉시 발송'}
                onChange={() => setDraft((c) => ({ ...c, method: '즉시 발송' }))}
              />
              <span><strong>즉시 발송</strong> (지금 바로 FCM 알림 전송)</span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
              <input
                type="radio"
                name="method"
                checked={draft.method === '예약 발송'}
                onChange={() => setDraft((c) => ({ ...c, method: '예약 발송' }))}
              />
              <span><strong>예약 발송</strong> (지정한 날짜 및 시간에 자동 발송)</span>
            </label>
          </div>

          {draft.method === '예약 발송' && (
            <div style={{ display: 'flex', gap: '10px', marginTop: '14px' }}>
              <input
                type="date"
                value={draft.scheduledDate}
                onChange={(e) => setDraft((c) => ({ ...c, scheduledDate: e.target.value }))}
                style={{ height: '40px', padding: '0 10px', border: '1px solid #d1d5db', borderRadius: '6px' }}
              />
              <input
                type="time"
                value={draft.scheduledTime}
                onChange={(e) => setDraft((c) => ({ ...c, scheduledTime: e.target.value }))}
                style={{ height: '40px', padding: '0 10px', border: '1px solid #d1d5db', borderRadius: '6px' }}
              />
            </div>
          )}

          {errorMsg && <p style={{ color: '#b91c1c', marginTop: '14px' }}>{errorMsg}</p>}
        </div>

        <div className="detail-actions push-actions">
          <button className="secondary-action" type="button" onClick={() => setMode('audience')} disabled={isSending}>
            이전
          </button>
          <button type="button" onClick={executeSend} disabled={isSending}>
            {isSending ? '발송 처리 중...' : draft.method === '즉시 발송' ? '🚀 즉시 발송 실행' : '📅 예약 발송 저장'}
          </button>
        </div>
      </section>
    )
  }

  // 4. [completed 모드] 발송 완료 안내
  if (mode === 'completed' && lastResult) {
    return (
      <section className="content-panel push-panel">
        <div style={{ background: '#fff', border: '1px solid #bbf7d0', borderRadius: '12px', padding: '36px', maxWidth: '600px', margin: '30px auto', textAlign: 'center' }}>
          <div style={{ fontSize: '48px', color: '#16a34a', marginBottom: '14px' }}>✓</div>
          <h2 style={{ fontSize: '24px', margin: '0 0 8px' }}>푸시 알림 발송 완료!</h2>
          <p style={{ color: '#6b7280', margin: '0 0 24px' }}>요청하신 푸시 알림이 Google FCM 및 데이터베이스에 정상 처리되었습니다.</p>

          <div style={{ background: '#f9fafb', padding: '16px', borderRadius: '8px', textAlign: 'left', fontSize: '14px' }}>
            <div style={{ marginBottom: '8px' }}><strong>푸시 ID:</strong> #{lastResult.pushId}</div>
            <div style={{ marginBottom: '8px' }}><strong>알림 제목:</strong> {lastResult.title}</div>
            <div style={{ marginBottom: '8px' }}><strong>발송 대상:</strong> {lastResult.targetType === 'ALL' ? '전체 회원' : lastResult.targetValue}</div>
            <div style={{ marginBottom: '8px' }}><strong>성공 건수:</strong> {lastResult.sentCount ?? 0}건</div>
            <div><strong>처리 상태:</strong> <span style={{ color: '#16a34a', fontWeight: 800 }}>{lastResult.status}</span></div>
          </div>

          <div style={{ marginTop: '24px' }}>
            <button
              type="button"
              onClick={() => setMode('list')}
              style={{ padding: '10px 24px', background: '#1f2937', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: 700, cursor: 'pointer' }}
            >
              알림 목록으로 돌아가기
            </button>
          </div>
        </div>
      </section>
    )
  }

  // 5. [list 모드] 기본 목록 화면
  return (
    <section className="content-panel push-panel">
      <div className="push-title-row">
        <div className="push-heading">
          <span>A-09-1</span>
          <h2>푸시알림 관리</h2>
          <p>등록된 푸시 알림을 조회하고 회원들에게 신규 알림을 작성·발송할 수 있습니다.</p>
        </div>
        <div>
          <button className="primary-action" type="button" onClick={startCompose}>
            ＋ 알림 작성 및 발송
          </button>
        </div>
      </div>

      {/* 요약 카드 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', margin: '20px 0' }}>
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '10px', padding: '18px' }}>
          <span style={{ fontSize: '13px', color: '#6b7280', fontWeight: 700 }}>전체 발송 이력</span>
          <div style={{ fontSize: '28px', fontWeight: 900, color: '#111827', marginTop: '6px' }}>
            {history.length}
            <small style={{ fontSize: '14px', fontWeight: 500, marginLeft: '4px' }}>건</small>
          </div>
        </div>
        <div style={{ background: '#fff', border: '1px solid #bbf7d0', borderRadius: '10px', padding: '18px' }}>
          <span style={{ fontSize: '13px', color: '#16a34a', fontWeight: 700 }}>발송 완료</span>
          <div style={{ fontSize: '28px', fontWeight: 900, color: '#16a34a', marginTop: '6px' }}>
            {history.filter((h) => h.status === 'SENT').length}
            <small style={{ fontSize: '14px', fontWeight: 500, marginLeft: '4px' }}>건</small>
          </div>
        </div>
        <div style={{ background: '#fff', border: '1px solid #fed7aa', borderRadius: '10px', padding: '18px' }}>
          <span style={{ fontSize: '13px', color: '#ea580c', fontWeight: 700 }}>예약 알림</span>
          <div style={{ fontSize: '28px', fontWeight: 900, color: '#ea580c', marginTop: '6px' }}>
            {history.filter((h) => h.status === 'RESERVED' || h.scheduledAt).length}
            <small style={{ fontSize: '14px', fontWeight: 500, marginLeft: '4px' }}>건</small>
          </div>
        </div>
      </div>

      {/* 푸시 목록 테이블 */}
      {isLoading ? (
        <div className="empty-state">
          <p>푸시 알림 이력을 불러오는 중입니다...</p>
        </div>
      ) : history.length === 0 ? (
        <div className="empty-state">
          <h3>발송된 푸시 알림이 없습니다.</h3>
          <p>우측 상단의 <strong>[＋ 알림 작성 및 발송]</strong> 버튼을 눌러 첫 푸시 알림을 보내보세요.</p>
        </div>
      ) : (
        <div style={{ border: '1px solid #e5e7eb', borderRadius: '8px', overflow: 'hidden', background: '#fff' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '70px 1fr 140px 100px 80px 160px 120px',
              background: '#f9fafb',
              fontWeight: 800,
              fontSize: '13px',
              padding: '12px 14px',
              borderBottom: '1px solid #e5e7eb',
              textAlign: 'center',
            }}
          >
            <span>번호</span>
            <span style={{ textAlign: 'left' }}>알림 제목 / 본문</span>
            <span>대상</span>
            <span>상태</span>
            <span>성공</span>
            <span>발송/예약 일시</span>
            <span>작업자</span>
          </div>

          {history.map((item) => (
            <div
              key={item.pushId}
              style={{
                display: 'grid',
                gridTemplateColumns: '70px 1fr 140px 100px 80px 160px 120px',
                alignItems: 'center',
                padding: '14px',
                borderBottom: '1px solid #f3f4f6',
                fontSize: '13px',
                textAlign: 'center',
              }}
            >
              <span>#{item.pushId}</span>
              <div style={{ textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                <strong style={{ display: 'block', color: '#111827' }}>{item.title}</strong>
                <small style={{ color: '#6b7280' }}>{item.body}</small>
              </div>
              <span>
                <span
                  style={{
                    padding: '3px 8px',
                    borderRadius: '4px',
                    fontSize: '11px',
                    fontWeight: 700,
                    background: item.targetType === 'ALL' ? '#eff6ff' : '#f3f4f6',
                    color: item.targetType === 'ALL' ? '#1d4ed8' : '#374151',
                  }}
                >
                  {item.targetType === 'ALL' ? '전체 회원' : item.targetValue || '특정 회원'}
                </span>
              </span>
              <span>
                <em
                  style={{
                    fontStyle: 'normal',
                    padding: '3px 8px',
                    borderRadius: '4px',
                    fontSize: '11px',
                    fontWeight: 800,
                    background: item.status === 'SENT' ? '#ecfdf5' : '#fff7ed',
                    color: item.status === 'SENT' ? '#047857' : '#c2410c',
                  }}
                >
                  {item.status === 'SENT' ? '발송 완료' : item.status}
                </em>
              </span>
              <span style={{ fontWeight: 700, color: '#047857' }}>{item.sentCount ?? 0}건</span>
              <span style={{ color: '#6b7280', fontSize: '12px' }}>
                {dateText(item.sentAt || item.scheduledAt || item.createdAt)}
              </span>
              <span style={{ color: '#6b7280', fontSize: '12px' }}>{item.createdBy || '관리자'}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function PhonePreview({ title, body, type, link }: { title: string; body: string; type: string; link: string }) {
  return (
    <div className="phone-preview">
      <h3>미리보기</h3>
      <div className="phone-shell">
        <div className="phone-time">9:41</div>
        <div className="phone-clock">
          9:41
          <small>오늘</small>
        </div>
        <div className="phone-notification">
          <span></span>
          <div>
            <strong>{title || '알림 제목이 여기에 표시됩니다'}</strong>
            <p>{body || '알림 내용이 여기에 표시됩니다.'}</p>
          </div>
        </div>
        <dl>
          <div>
            <dt>알림 유형</dt>
            <dd>{type}</dd>
          </div>
          <div>
            <dt>이동 경로</dt>
            <dd>{link || '기본 홈'}</dd>
          </div>
        </dl>
      </div>
    </div>
  )
}