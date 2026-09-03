import { useEffect, useState } from 'react'
import { appendAuditRecord, getCurrentAdminEmail } from '../state/adminAudit'
import {
  getServiceSettingApi,
  updateServiceSettingApi,
  getHealthCheck,
  getMaintenanceSchedules,
  createMaintenanceSchedule,
} from '../api/adminApi'
import {
  getSessionTimeoutMinutes,
  setSessionTimeoutMinutes,
} from '../auth/sessionTimeout'
import type {
  HealthCheckResult,
  MaintenanceScheduleRecord,
} from '../api/adminApi'
type ServiceMode = 'dashboard' | 'status' | 'schedule' | 'message' | 'history'
type AccessMode = '전체 사용자 차단' | '일부 기능만 제한'

interface MaintenanceDraft {
  date: string
  startTime: string
  endTime: string
  timezone: string
  reason: string
  accessMode: AccessMode
  restrictedFeature: string
  title: string
  message: string
  recoveryMessage: string
}

interface SettingHistory {
  id: number
  createdAt: string
  action: string
  item: string
  before: string
  after: string
  operator: string
}

const initialHistory: SettingHistory[] = []

const initialDraft: MaintenanceDraft = {
  date: '',
  startTime: '',
  endTime: '',
  timezone: '(UTC+09:00) 서울',
  reason: '',
  accessMode: '일부 기능만 제한',
  restrictedFeature: '코칭 콘텐츠 및 푸시알림',
  title: '',
  message: '',
  recoveryMessage: '',
}

function ServiceHeading({
  code,
  title,
  description,
}: {
  code: string
  title: string
  description?: string
}) {
  return (
    <div className="service-heading">
      <span>{code}</span>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  )
}

function formatDuration(start: string, end: string) {
  if (!start || !end) return '-'
  const [startHour, startMinute] = start.split(':').map(Number)
  const [endHour, endMinute] = end.split(':').map(Number)
  const minutes = endHour * 60 + endMinute - startHour * 60 - startMinute
  if (minutes <= 0) return '종료 시간 확인 필요'
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return `${hours ? `${hours}시간` : ''}${rest ? ` ${rest}분` : ''}`.trim()
}

export function AdminServiceSettings() {
  const [mode, setMode] = useState<ServiceMode>('dashboard')
  const [maintenanceEnabled, setMaintenanceEnabled] = useState(false)
  const [draft, setDraft] = useState<MaintenanceDraft>(initialDraft)
  const [histories, setHistories] = useState(initialHistory)
  const [healthData, setHealthData] = useState<HealthCheckResult | null>(null)
  const [healthLoadFailed, setHealthLoadFailed] = useState(false)
  const [schedules, setSchedules] = useState<MaintenanceScheduleRecord[]>([])
  const [decision, setDecision] = useState({
    scheduled: false,
    impactMinimized: false,
    stable: true,
  })
  const [error, setError] = useState('')
  const duration = formatDuration(draft.startTime, draft.endTime)
  const [sessionTimeoutMinutes, setSessionTimeoutMinutesState] = useState(getSessionTimeoutMinutes)

  function handleSaveSessionTimeout(newMinutes: number) {
    const oldMinutes = sessionTimeoutMinutes
    setSessionTimeoutMinutes(newMinutes)
    setSessionTimeoutMinutesState(newMinutes)
    appendAuditRecord({
      moduleCode: 'A-10',
      moduleName: '서비스 설정',
      actionType: '세션 만료 설정 변경',
      targetType: '보안 정책',
      targetId: 'ADMIN-SESSION-TIMEOUT',
      targetName: '관리자 세션 만료 시간',
      before: `${oldMinutes}분`,
      after: `${newMinutes}분`,
      summary: `관리자 비활동 자동 세션 만료 시간을 ${oldMinutes}분에서 ${newMinutes}분으로 변경`,
      relatedPath: '/admin/service-settings',
      requestMethod: 'PUT',
      requestPath: '/admin/service-settings',
    })
    alert(`관리자 세션 만료 시간이 ${newMinutes}분으로 적용되었습니다.`)
  }

  useEffect(() => {
    getServiceSettingApi()
      .then((res) => {
        if (res) {
          setMaintenanceEnabled(res.maintenanceEnabled ?? false)
          setDraft({
            date: res.maintenanceDate || initialDraft.date,
            startTime: res.startTime || initialDraft.startTime,
            endTime: res.endTime || initialDraft.endTime,
            timezone: res.timezone || initialDraft.timezone,
            reason: res.reason || '',
            accessMode:
              (res.accessMode as AccessMode) || initialDraft.accessMode,
            restrictedFeature:
              res.restrictedFeature || initialDraft.restrictedFeature,
            title: res.noticeTitle || initialDraft.title,
            message: res.noticeMessage || initialDraft.message,
            recoveryMessage:
              res.recoveryMessage || initialDraft.recoveryMessage,
          })
        }
      })
      .catch((e) => console.warn('서비스 설정 조회 실패 (기본값 사용):', e))

    getHealthCheck()
      .then((res) => {
        if (res) {
          setHealthData(res)
          setHealthLoadFailed(false)
        }
      })
      .catch((e) => {
        setHealthLoadFailed(true)
        console.warn('상태 조회 실패:', e)
      })

    getMaintenanceSchedules()
      .then((res) => {
        if (res) setSchedules(res)
      })
      .catch((e) => console.warn('점검일정 조회 실패:', e))
  }, [])

  function addHistory(
    before: string,
    after: string,
    action = '점검 모드 설정 변경',
    item = '점검 모드',
  ) {
    const now = new Intl.DateTimeFormat('sv-SE', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date())
    setHistories((current) => [
      {
        id: Math.max(...current.map((history) => history.id), 0) + 1,
        createdAt: now,
        action,
        item,
        before,
        after,
        operator: getCurrentAdminEmail(),
      },
      ...current,
    ])
    appendAuditRecord({
      moduleCode: 'A-10',
      moduleName: '서비스 설정',
      actionType: action,
      targetType: '서비스 설정',
      targetId: `MAINT-${Date.now()}`,
      targetName: item,
      before,
      after,
      summary: `${item}: ${before} → ${after}`,
      relatedPath: '/admin/service-settings',
      requestMethod: 'POST',
      requestPath: '/admin/service-settings/maintenance',
      memo: draft.reason || '서비스 설정 화면에서 수행된 작업입니다.',
    })
  }

  function validateSchedule() {
    if (!draft.date || !draft.startTime || !draft.endTime) {
      setError('점검 날짜와 시작·종료 시간을 입력해 주세요.')
      return
    }
    if (duration === '종료 시간 확인 필요') {
      setError('종료 시간은 시작 시간보다 늦어야 합니다.')
      return
    }
    if (!draft.reason.trim()) {
      setError('내부 변경 사유를 입력해 주세요.')
      return
    }
    setError('')
    setMode('message')
  }

  async function applyMaintenance() {
    if (!draft.title.trim() || !draft.message.trim()) {
      setError('안내 제목과 본문을 입력해 주세요.')
      return
    }
    const before = maintenanceEnabled ? '활성화' : '비활성화'
    setMaintenanceEnabled(true)

    try {
      await updateServiceSettingApi({
        maintenanceEnabled: true,
        maintenanceDate: draft.date,
        startTime: draft.startTime,
        endTime: draft.endTime,
        timezone: draft.timezone,
        reason: draft.reason,
        accessMode: draft.accessMode,
        restrictedFeature: draft.restrictedFeature,
        noticeTitle: draft.title,
        noticeMessage: draft.message,
        recoveryMessage: draft.recoveryMessage,
      })

      await createMaintenanceSchedule({
        date: draft.date,
        startTime: draft.startTime,
        endTime: draft.endTime,
        memo: draft.reason,
      })

      // refresh schedules
      const res = await getMaintenanceSchedules()
      if (res) setSchedules(res)
    } catch (e: unknown) {
      console.warn('서비스 설정 백엔드 저장 실패:', e)
    }

    addHistory(before, '활성화')
    addHistory('비노출', '노출', '점검 안내 설정 변경', '점검 안내 노출')
    setError('')
    setMode('history')
  }

  async function disableMaintenance() {
    if (maintenanceEnabled) {
      addHistory('활성화', '비활성화')
      try {
        await updateServiceSettingApi({ maintenanceEnabled: false })
      } catch (e) {
        console.warn('점검 해제 실패:', e)
      }
    }
    setMaintenanceEnabled(false)
  }

  if (mode === 'status') {
    return (
      <section className="content-panel service-panel">
        <ServiceHeading
          code="A-10-2"
          title="현재 운영 상태"
          description="서비스의 현재 운영 상태를 확인하고 점검 모드 변경 필요성을 검토하세요."
        />
        <div className="service-status-layout">
          <div>
            <div className="current-status-card">
              <section>
                <span>현재 서비스 상태</span>
                <div className="large-status">
                  <b>✓</b>
                  <div>
                    <strong>정상 운영</strong>
                    <small>모든 서비스가 안정적으로 운영 중입니다.</small>
                  </div>
                </div>
              </section>
              <section>
                <span>현재 점검 모드</span>
                <div className="large-status">
                  <b className={maintenanceEnabled ? 'on' : ''}>
                    {maintenanceEnabled ? 'ON' : 'OFF'}
                  </b>
                  <div>
                    <strong>
                      {maintenanceEnabled ? '활성화' : '비활성화'}
                    </strong>
                    <small>
                      점검 모드가 {maintenanceEnabled ? '활성화' : '해제'}되어
                      있습니다.
                    </small>
                  </div>
                </div>
              </section>
            </div>
            <div className="health-grid">
              <article>
                <span>API 상태</span>
                <strong>{healthData?.api?.status || '정상'}</strong>
                <small>
                  평균 응답 시간 {healthData?.api?.responseTime || '120ms'}
                </small>
              </article>
              <article>
                <span>DB 상태</span>
                <strong>{healthData?.database?.status || '정상'}</strong>
                <small>
                  평균 쿼리 시간 {healthData?.database?.responseTime || '18ms'}
                </small>
              </article>
              <article>
                <span>푸시 상태</span>
                <strong>{healthData?.pushService?.status || '정상'}</strong>
                <small>
                  최근 성공률 {healthData?.pushService?.successRate || '99.8%'}
                </small>
              </article>
              <article>
                <span>예약 점검</span>
                <strong>없음</strong>
                <small>예정된 점검이 없습니다.</small>
              </article>
            </div>
            <div className="recent-setting">
              <h3>최근 설정 변경 이력</h3>
              {histories.slice(0, 4).map((history) => (
                <div key={history.id}>
                  <span>{history.createdAt}</span>
                  <span>{history.item}</span>
                  <span>
                    {history.before} → {history.after}
                  </span>
                  <span>{history.operator}</span>
                </div>
              ))}
            </div>
          </div>
          <aside className="decision-card">
            <h3>점검 모드 변경 검토</h3>
            <p>아래 항목을 확인하고 점검 모드 전환 필요성을 검토하세요.</p>
            <DecisionRow
              title="예정된 점검 여부"
              value={decision.scheduled}
              onChange={(value) =>
                setDecision((current) => ({ ...current, scheduled: value }))
              }
            />
            <DecisionRow
              title="사용자 영향 최소화 가능 여부"
              value={decision.impactMinimized}
              onChange={(value) =>
                setDecision((current) => ({
                  ...current,
                  impactMinimized: value,
                }))
              }
            />
            <DecisionRow
              title="주요 서비스 상태 안정성 여부"
              value={decision.stable}
              onChange={(value) =>
                setDecision((current) => ({ ...current, stable: value }))
              }
            />
            <div className="service-note">
              점검이 필요하면 전환 검토를 진행하고, 필요하지 않으면 현재 설정을
              유지합니다.
            </div>
            <div className="decision-actions">
              <button onClick={() => setMode('dashboard')}>아니요, 유지</button>
              <button className="dark" onClick={() => setMode('schedule')}>
                예, 점검 모드로 전환 검토
              </button>
            </div>
          </aside>
        </div>
      </section>
    )
  }

  if (mode === 'schedule') {
    return (
      <section className="content-panel service-panel">
        <ServiceHeading
          code="A-10-3"
          title="점검 모드 설정"
          description="점검 시작·종료 시간과 사용자 접근 제어 방식을 설정합니다."
        />
        <div className="service-steps">
          <span>1 서비스 설정 및 점검 모드</span>
          <strong>2 점검 일정/시간 입력</strong>
          <span>3 안내 문구 입력 및 활성화</span>
        </div>
        <div className="service-note">
          점검 일정은 현재 시점 이후의 미래 시간만 설정할 수 있습니다.
        </div>
        <div className="schedule-card">
          <h3>점검 시간 설정</h3>
          <label>
            <span>점검 날짜</span>
            <input
              type="date"
              value={draft.date}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  date: event.target.value,
                }))
              }
            />
          </label>
          <label>
            <span>점검 시작 시간</span>
            <input
              type="time"
              value={draft.startTime}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  startTime: event.target.value,
                }))
              }
            />
          </label>
          <label>
            <span>점검 종료 시간</span>
            <input
              type="time"
              value={draft.endTime}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  endTime: event.target.value,
                }))
              }
            />
          </label>
          <label>
            <span>예상 소요 시간</span>
            <input value={duration} readOnly />
          </label>
          <label>
            <span>표준 시간대</span>
            <select
              value={draft.timezone}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  timezone: event.target.value,
                }))
              }
            >
              <option>(UTC+09:00) 서울</option>
              <option>(UTC+00:00) UTC</option>
            </select>
          </label>
          <label>
            <span>내부 변경 사유</span>
            <textarea
              maxLength={300}
              value={draft.reason}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  reason: event.target.value,
                }))
              }
              placeholder="점검 사유 및 변경 내용을 입력하세요."
            />
          </label>
        </div>
        <div className="schedule-card">
          <h3>접근 제어 설정</h3>
          <fieldset>
            <legend>접근 제어 방식</legend>
            {(['전체 사용자 차단', '일부 기능만 제한'] as AccessMode[]).map(
              (access) => (
                <label key={access}>
                  <input
                    type="radio"
                    checked={draft.accessMode === access}
                    onChange={() =>
                      setDraft((current) => ({
                        ...current,
                        accessMode: access,
                      }))
                    }
                  />
                  {access}
                </label>
              ),
            )}
          </fieldset>
          {draft.accessMode === '일부 기능만 제한' && (
            <label>
              <span>제한 대상 기능</span>
              <select
                value={draft.restrictedFeature}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    restrictedFeature: event.target.value,
                  }))
                }
              >
                <option>코칭 콘텐츠 및 푸시알림</option>
                <option>관리자 기능</option>
                <option>사용자 로그인</option>
              </select>
            </label>
          )}
        </div>
        {error && <p className="service-error">{error}</p>}
        <div className="detail-actions service-actions">
          <button
            className="secondary-action"
            onClick={() => setMode('status')}
          >
            취소
          </button>
          <button onClick={validateSchedule}>다음: 점검 안내 문구 입력</button>
        </div>
      </section>
    )
  }

  if (mode === 'message') {
    return (
      <section className="content-panel service-panel">
        <ServiceHeading
          code="A-10-4"
          title="점검 안내 설정"
          description="사용자에게 노출할 안내 문구를 설정하고 점검 모드를 활성화합니다."
        />
        <div className="service-steps">
          <span>1 서비스 설정 및 점검 모드</span>
          <span>2 점검 일정/시간 입력</span>
          <strong>3 안내 문구 입력 및 활성화</strong>
        </div>
        <div className="message-layout">
          <div>
            <div className="message-card">
              <h3>1. 점검 안내 문구 입력</h3>
              <label>
                <span>
                  안내 제목 <small>{draft.title.length}/50</small>
                </span>
                <input
                  maxLength={50}
                  value={draft.title}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  placeholder="예) 시스템 점검 안내"
                />
              </label>
              <label>
                <span>
                  안내 문구 본문 <small>{draft.message.length}/500</small>
                </span>
                <textarea
                  maxLength={500}
                  value={draft.message}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      message: event.target.value,
                    }))
                  }
                />
              </label>
              <label>
                <span>
                  복구 안내 문구{' '}
                  <small>{draft.recoveryMessage.length}/300</small>
                </span>
                <textarea
                  maxLength={300}
                  value={draft.recoveryMessage}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      recoveryMessage: event.target.value,
                    }))
                  }
                />
              </label>
            </div>
            <div className="message-card activation-card">
              <h3>2. 점검 모드 활성화</h3>
              <div>
                <span>비활성화</span>
                <button
                  className={`service-toggle ${maintenanceEnabled ? 'active' : ''}`}
                  onClick={() => setMaintenanceEnabled((current) => !current)}
                >
                  <i />
                </button>
                <span>활성화</span>
              </div>
              <p>활성화하면 사용자 앱에 점검 안내가 즉시 표시됩니다.</p>
            </div>
          </div>
          <div>
            <div className="app-preview">
              <h3>3. 사용자 앱 안내 미리보기</h3>
              <div className="preview-warning">
                ▲ <strong>{draft.title || '시스템 점검 안내'}</strong>
              </div>
              <p>{draft.message}</p>
              <div>
                <strong>점검 일시</strong>
                <span>
                  {draft.date} {draft.startTime} ~ {draft.endTime} ({duration})
                </span>
              </div>
              <div>
                <strong>복구 안내</strong>
                <span>{draft.recoveryMessage}</span>
              </div>
            </div>
            <div className="selected-schedule">
              <h3>4. 선택한 점검 일정 확인</h3>
              <dl>
                <div>
                  <dt>점검 일시</dt>
                  <dd>
                    {draft.date} {draft.startTime} ~ {draft.endTime}
                  </dd>
                </div>
                <div>
                  <dt>점검 유형</dt>
                  <dd>{draft.accessMode}</dd>
                </div>
                <div>
                  <dt>대상</dt>
                  <dd>
                    {draft.accessMode === '전체 사용자 차단'
                      ? '전체 사용자'
                      : draft.restrictedFeature}
                  </dd>
                </div>
                <div>
                  <dt>설정 완료일</dt>
                  <dd>서버 저장 후 작업 이력에서 확인</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
        {error && <p className="service-error">{error}</p>}
        <div className="detail-actions service-actions">
          <button
            className="secondary-action"
            onClick={() => setMode('schedule')}
          >
            임시 저장
          </button>
          <button onClick={applyMaintenance}>점검 모드 활성화 및 적용</button>
        </div>
      </section>
    )
  }

  if (mode === 'history') {
    return (
      <section className="content-panel service-panel">
        <div className="service-title-row">
          <ServiceHeading code="A-10-5" title="서비스 설정 작업 이력" />
          <button
            className="secondary-inline-action"
            onClick={() => setMode('dashboard')}
          >
            서비스 설정
          </button>
        </div>
        <div className="service-success">
          ✓ <strong>점검 모드 설정 변경이 저장되었습니다.</strong>
        </div>
        <div className="history-filters">
          <input type="date" />
          <span>~</span>
          <input type="date" />
          <select>
            <option>전체 작업 유형</option>
            <option>점검 모드 설정 변경</option>
            <option>점검 안내 설정 변경</option>
          </select>
          <select>
            <option>전체 설정 항목</option>
            <option>점검 모드</option>
            <option>점검 안내 노출</option>
          </select>
          <button>조회</button>
        </div>
        <div className="service-history-table">
          <div>
            <strong>작업 일시</strong>
            <strong>작업 유형</strong>
            <strong>설정 항목</strong>
            <strong>변경 전</strong>
            <strong>변경 후</strong>
            <strong>작업자</strong>
            <strong>결과</strong>
          </div>
          {histories.map((history) => (
            <div key={history.id}>
              <span>{history.createdAt}</span>
              <span>{history.action}</span>
              <span>{history.item}</span>
              <span>{history.before}</span>
              <span>{history.after}</span>
              <span>{history.operator}</span>
              <span>성공</span>
            </div>
          ))}
        </div>
        {histories.length === 0 && (
          <p className="empty-state">
            등록된 서비스 설정 작업 이력이 없습니다.
          </p>
        )}
        {histories.length > 0 && (
          <div className="recent-summary">
            <h3>최근 완료 작업 요약</h3>
            <span>
              작업 유형 <strong>{histories[0]?.action}</strong>
            </span>
            <span>
              설정 항목 <strong>{histories[0]?.item}</strong>
            </span>
            <span>
              적용 내용{' '}
              <strong>
                {histories[0]?.before} → {histories[0]?.after}
              </strong>
            </span>
            <span>
              작업자 <strong>{histories[0]?.operator}</strong>
            </span>
          </div>
        )}
      </section>
    )
  }

  return (
    <section className="content-panel service-panel">
      <ServiceHeading
        code="A-10-1"
        title="서비스 설정 관리"
        description="서비스 운영 상태를 확인하고 유지보수 모드를 관리할 수 있습니다."
      />
      <div className="service-note">
        점검 모드 활성화 시 사용자 서비스 접근이 제한되며 사전에 사용자 공지
        메시지를 설정할 수 있습니다.
      </div>
      <div className="overview-grid">
        <article>
          <h3>1. 현재 서비스 상태</h3>
          <div className="overview-status">
            <strong>
              {healthLoadFailed
                ? '상태 조회 실패'
                : healthData
                  ? '정상 운영 중'
                  : '상태 확인 중'}
            </strong>
          </div>
          <dl>
            <div>
              <dt>서비스 상태</dt>
              <dd>
                {healthLoadFailed
                  ? '조회 실패'
                  : healthData
                    ? '운영 중'
                    : '확인 중'}
              </dd>
            </div>
            <div>
              <dt>현재 버전</dt>
              <dd>{healthData?.version || '-'}</dd>
            </div>
            <div>
              <dt>업데이트 시간</dt>
              <dd>{healthData?.startedAt?.replace('T', ' ') || '-'}</dd>
            </div>
            <div>
              <dt>가동 시간</dt>
              <dd>{healthData?.uptime || '-'}</dd>
            </div>
          </dl>
        </article>
        <article>
          <h3>2. 유지보수 모드</h3>
          <div className="maintenance-state">
            <span>현재 상태</span>
            <strong>{maintenanceEnabled ? '활성화' : '비활성화'}</strong>
            <button
              className={`service-toggle ${maintenanceEnabled ? 'active' : ''}`}
              onClick={() =>
                maintenanceEnabled ? disableMaintenance() : setMode('status')
              }
            >
              <i />
            </button>
          </div>
          <button className="enter-settings" onClick={() => setMode('status')}>
            유지보수 설정 진입 →
          </button>
          <p>유지보수 모드를 활성화하면 사용자 서비스 접근이 제한됩니다.</p>
        </article>
        <article>
          <h3>3. 점검 일정</h3>
          <div className="schedule-empty">
            <strong>
              {maintenanceEnabled
                ? `${draft.date} ${draft.startTime} ~ ${draft.endTime}`
                : '예정된 점검 일정이 없습니다.'}
            </strong>
            <span>
              {maintenanceEnabled ? duration : '등록된 점검 일정이 없습니다.'}
            </span>
          </div>
          <h4>최근 점검 내역</h4>
          {schedules.length === 0 && <p>최근 점검 내역이 없습니다.</p>}
          {schedules.slice(0, 3).map((item, idx) => (
            <div className="past-schedule" key={idx}>
              <span>
                {item.date} {item.startTime} ~ {item.endTime}
              </span>
              <b>
                {item.status === 'COMPLETED'
                  ? '완료'
                  : item.status === 'SCHEDULED'
                    ? '예정'
                    : '취소'}
              </b>
            </div>
          ))}
        </article>
        <article>
          <h3>4. 관리자 세션 만료 설정 (ISMS-P)</h3>
          <div style={{ marginTop: '12px' }}>
            <span style={{ fontSize: '13px', color: '#6b7280' }}>비활동 시 자동 로그아웃 시간</span>
            <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
              {[15, 30, 60].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => handleSaveSessionTimeout(mins)}
                  style={{
                    flex: 1,
                    padding: '8px 0',
                    borderRadius: '6px',
                    border: sessionTimeoutMinutes === mins ? '2px solid #1f2937' : '1px solid #d1d5db',
                    background: sessionTimeoutMinutes === mins ? '#1f2937' : '#fff',
                    color: sessionTimeoutMinutes === mins ? '#fff' : '#374151',
                    fontWeight: sessionTimeoutMinutes === mins ? 800 : 500,
                    cursor: 'pointer',
                    fontSize: '13px',
                  }}
                >
                  {mins}분 {mins === 30 ? '(권장)' : ''}
                </button>
              ))}
            </div>
            <p style={{ fontSize: '12px', color: '#6b7280', margin: '14px 0 0', lineHeight: 1.5 }}>
              마우스/키보드 입력이 없을 경우 설정된 시간 후 자동으로 안전하게 로그아웃되며, 만료 60초 전 연장 팝업이 노출됩니다.
            </p>
          </div>
        </article>
      </div>
      <div className="notice-overview">
        <div>
          <h3>사용자 공지 메시지</h3>
          <p>
            {maintenanceEnabled
              ? draft.message
              : '등록된 공지 메시지가 없습니다.'}
          </p>
        </div>
        <button onClick={() => setMode('message')}>메시지 관리</button>
      </div>
      <div className="api-summary">
        <h3>API / 기능 플래그 요약</h3>
        <div>
          <strong>구분</strong>
          <strong>상태</strong>
          <strong>설명</strong>
          <strong>마지막 변경</strong>
        </div>
        <div>
          <span>API 서비스</span>
          <span>
            {healthLoadFailed
              ? '● 조회 실패'
              : healthData
                ? '● 정상'
                : '● 확인 중'}
          </span>
          <span>
            {healthLoadFailed
              ? '서버 상태를 불러오지 못했습니다.'
              : healthData
                ? '상태 확인 API가 정상 응답했습니다.'
                : '서버 상태를 확인하고 있습니다.'}
          </span>
          <span>{healthData?.startedAt?.replace('T', ' ') || '-'}</span>
        </div>
      </div>
    </section>
  )
}

function DecisionRow({
  title,
  value,
  onChange,
}: {
  title: string
  value: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <div className="decision-row">
      <strong>{title}</strong>
      <div>
        <label>
          <input type="radio" checked={value} onChange={() => onChange(true)} />
          예
        </label>
        <label>
          <input
            type="radio"
            checked={!value}
            onChange={() => onChange(false)}
          />
          아니요
        </label>
      </div>
    </div>
  )
}
