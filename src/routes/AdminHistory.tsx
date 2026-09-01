import { useEffect, useMemo, useState } from 'react'
import { AUDIT_EVENT, getAuditRecords, resetAuditRecords, type AuditRecord } from '../state/adminAudit'
import { getAuditLogListApi } from '../api/adminApi'

type HistoryMode = 'overview' | 'list' | 'detail' | 'compare' | 'related'

const PAGE_SIZE = 8

export function AdminHistory() {
  const [records, setRecords] = useState(getAuditRecords)
  const [mode, setMode] = useState<HistoryMode>('overview')
  const [selectedId, setSelectedId] = useState(() => getAuditRecords()[0]?.id ?? '')
  const [filters, setFilters] = useState({ start: '', end: '', module: '전체', action: '전체', result: '전체', operator: '전체', keyword: '' })
  const [page, setPage] = useState(1)

  const fetchBackendLogs = async () => {
    try {
      const pageData = await getAuditLogListApi({ size: 200 })
      if (pageData && pageData.content && pageData.content.length > 0) {
        const mapped: AuditRecord[] = pageData.content.map((item) => ({
          id: `HIST-${item.id}`,
          createdAt: item.createdAt.replace('T', ' ').slice(0, 19),
          moduleCode: item.moduleCode as AuditRecord['moduleCode'],
          moduleName: item.moduleName,
          actionType: item.actionType,
          targetType: item.targetType || '시스템',
          targetId: item.targetId || '-',
          targetName: item.targetName || '-',
          operator: item.operator || item.operatorEmail,
          operatorEmail: item.operatorEmail,
          before: item.before || '-',
          after: item.after || '-',
          summary: item.summary || '-',
          result: item.result === '실패' || item.result === '진행 중' ? item.result : '성공',
          ip: item.ip || '-',
          client: item.client || '-',
          relatedPath: item.requestPath || '/admin/dashboard',
          requestMethod: item.requestMethod,
          requestPath: item.requestPath,
          memo: item.memo,
        }))
        setRecords(mapped)
      }
    } catch (e) {
      console.warn('백엔드 이력 조회 실패 (로컬 데이터 유지):', e)
    }
  }

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void fetchBackendLogs(), 0)
    const reload = () => {
      setRecords(getAuditRecords())
      void fetchBackendLogs()
    }
    window.addEventListener(AUDIT_EVENT, reload)
    window.addEventListener('storage', reload)
    return () => {
      window.clearTimeout(initialLoad)
      window.removeEventListener(AUDIT_EVENT, reload)
      window.removeEventListener('storage', reload)
    }
  }, [])

  const selected = records.find(record => record.id === selectedId) ?? records[0]
  const modules = [...new Set(records.map(record => record.moduleCode))].sort()
  const actions = [...new Set(records.map(record => record.actionType))].sort()
  const operators = [...new Set(records.map(record => record.operator))].sort()
  const filtered = useMemo(() => records.filter(record => {
    const date = record.createdAt.slice(0, 10)
    const keyword = filters.keyword.trim().toLowerCase()
    return (!filters.start || date >= filters.start)
      && (!filters.end || date <= filters.end)
      && (filters.module === '전체' || record.moduleCode === filters.module)
      && (filters.action === '전체' || record.actionType === filters.action)
      && (filters.result === '전체' || record.result === filters.result)
      && (filters.operator === '전체' || record.operator === filters.operator)
      && (!keyword || [record.targetName, record.targetId, record.summary, record.moduleName, record.ip, record.operatorEmail].join(' ').toLowerCase().includes(keyword))
  }), [filters, records])
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  function openRecord(record: AuditRecord) {
    setSelectedId(record.id)
    setMode('detail')
  }

  function resetFilters() {
    setFilters({ start: '', end: '', module: '전체', action: '전체', result: '전체', operator: '전체', keyword: '' })
    setPage(1)
  }

  if (mode === 'compare' && selected) {
    return <HistoryCompare record={selected} onBack={() => setMode('detail')} onList={() => setMode('list')} />
  }

  if (mode === 'related' && selected) {
    return <RelatedItems record={selected} onBack={() => setMode('detail')} />
  }

  if (mode === 'detail' && selected) {
    return <HistoryDetail record={selected} onBack={() => setMode('list')} onCompare={() => setMode('compare')} onRelated={() => setMode('related')} />
  }

  if (mode === 'list') {
    return (
      <section className="content-panel audit-panel">
        <HistoryHeading code="A-11-2/3" title="관리자 작업 이력 조회" description="A-01부터 A-10까지의 관리자 작업을 조건별로 조회합니다." />
        <div className="audit-filters">
          <label><span>기간</span><div><input type="date" value={filters.start} onChange={event => setFilters(current => ({ ...current, start: event.target.value }))} /><i>~</i><input type="date" value={filters.end} onChange={event => setFilters(current => ({ ...current, end: event.target.value }))} /></div></label>
          <Filter label="업무" value={filters.module} options={modules} onChange={module => setFilters(current => ({ ...current, module }))} />
          <Filter label="작업 유형" value={filters.action} options={actions} onChange={action => setFilters(current => ({ ...current, action }))} />
          <Filter label="작업자" value={filters.operator} options={operators} onChange={operator => setFilters(current => ({ ...current, operator }))} />
          <Filter label="결과" value={filters.result} options={['성공', '실패', '진행 중']} onChange={result => setFilters(current => ({ ...current, result }))} />
          <label className="audit-keyword"><span>키워드</span><input placeholder="작업명, 대상, 내용, IP, 이메일 검색" value={filters.keyword} onChange={event => setFilters(current => ({ ...current, keyword: event.target.value }))} /></label>
          <button className="secondary-inline-action" onClick={resetFilters}>초기화</button>
        </div>
        <div className="audit-list-toolbar"><strong>총 {filtered.length}건의 이력</strong><button className="secondary-inline-action" onClick={() => setMode('overview')}>요약 보기</button></div>
        <AuditTable records={visible} onOpen={openRecord} />
        {visible.length === 0 && <p className="empty-state">조건에 맞는 작업 이력이 없습니다.</p>}
        <div className="audit-pagination"><button disabled={page === 1} onClick={() => setPage(1)}>«</button><button disabled={page === 1} onClick={() => setPage(current => current - 1)}>‹</button>{Array.from({ length: pageCount }, (_, index) => index + 1).map(number => <button className={page === number ? 'active' : ''} key={number} onClick={() => setPage(number)}>{number}</button>)}<button disabled={page === pageCount} onClick={() => setPage(current => current + 1)}>›</button><button disabled={page === pageCount} onClick={() => setPage(pageCount)}>»</button></div>
      </section>
    )
  }

  const today = records.filter(record => record.createdAt.slice(0, 10) === records[0]?.createdAt.slice(0, 10)).length
  const countFor = (code: string) => records.filter(record => record.moduleCode === code).length
  return (
    <section className="content-panel audit-panel">
      <HistoryHeading code="A-11-1" title="관리자 작업 이력" description="관리자가 A-01부터 A-10까지 수행한 모든 작업 내역을 한곳에서 확인합니다." />
      <div className="audit-banner"><b>ⓘ</b><div><strong>모든 관리자 작업은 공통 형식으로 기록됩니다.</strong><span>작업 유형, 대상 항목, 작업자, 접속 IP, 변경 전후 내용 및 결과를 기준으로 조회할 수 있습니다.</span></div><button onClick={() => { resetAuditRecords(); setRecords(getAuditRecords()) }}>예시 이력 초기화</button></div>
      <h3>작업 요약</h3>
      <div className="audit-summary-grid"><Summary icon="▣" label="최근 기준일 작업" value={today} /><Summary icon="♙" label="권한·사용자" value={countFor('A-07') + countFor('A-05')} /><Summary icon="▤" label="콘텐츠·공지" value={countFor('A-08') + countFor('A-04')} /><Summary icon="♢" label="푸시·서비스" value={countFor('A-09') + countFor('A-10')} /></div>
      <div className="audit-section-title"><h3>최근 작업 이력</h3><button onClick={() => setMode('list')}>이력 전체 보기</button></div>
      <AuditTable records={records.slice(0, 6)} onOpen={openRecord} />
      <div className="audit-guide"><b>ⓘ</b><div><strong>원하는 이력을 빠르게 조회해 보세요.</strong><span>기간·관리자·업무·작업 유형·결과·IP와 키워드를 함께 적용할 수 있습니다.</span></div><button onClick={() => setMode('list')}>상세 조회</button></div>
    </section>
  )
}

function HistoryHeading({ code, title, description }: { code: string, title: string, description: string }) {
  return <div className="audit-heading"><span>{code}</span><div><h2>{title}</h2><p>{description}</p></div></div>
}

function Summary({ icon, label, value }: { icon: string, label: string, value: number }) {
  return <article><b>{icon}</b><div><span>{label}</span><strong>{value}<small>건</small></strong><small>A-01~A-10 통합 기록</small></div></article>
}

function Filter({ label, value, options, onChange }: { label: string, value: string, options: string[], onChange: (value: string) => void }) {
  return <label><span>{label}</span><select value={value} onChange={event => onChange(event.target.value)}><option>전체</option>{options.map(option => <option key={option}>{option}</option>)}</select></label>
}

function AuditTable({ records, onOpen }: { records: AuditRecord[], onOpen: (record: AuditRecord) => void }) {
  return (
    <div className="audit-table" role="table">
      <div className="audit-table-head" role="row">
        <span>작업 일시</span>
        <span>업무</span>
        <span>작업 유형</span>
        <span>대상 항목</span>
        <span>작업자</span>
        <span>접속 IP</span>
        <span>결과</span>
        <span>보기</span>
      </div>
      {records.map(record => (
        <div className="audit-table-row" role="row" key={record.id}>
          <span>{record.createdAt}</span>
          <span><em>{record.moduleCode}</em>{record.moduleName}</span>
          <span>{record.actionType}</span>
          <span><strong>{record.targetName}</strong><small>{record.targetId}</small></span>
          <span>{record.operator}</span>
          <span style={{ fontSize: '12px', color: '#4b5563' }}>{record.ip || '-'}</span>
          <span><i data-result={record.result}>{record.result}</i></span>
          <span><button onClick={() => onOpen(record)}>상세</button></span>
        </div>
      ))}
    </div>
  )
}

function HistoryDetail({ record, onBack, onCompare, onRelated }: { record: AuditRecord, onBack: () => void, onCompare: () => void, onRelated: () => void }) {
  return (
    <section className="content-panel audit-panel">
      <HistoryHeading code="A-11-4" title="작업 상세 확인" description="선택한 관리자 작업의 상세 정보와 처리 결과를 확인합니다." />
      <div className="audit-detail-hero">
        <div className="audit-detail-icon">▣<i data-result={record.result}>{record.result}</i></div>
        <div>
          <h3>{record.actionType} <em>{record.moduleCode}</em></h3>
          <dl>
            <div><dt>작업 일시</dt><dd>{record.createdAt}</dd></div>
            <div><dt>작업자</dt><dd>{record.operator}</dd></div>
            <div><dt>적용 대상</dt><dd>{record.targetName}</dd></div>
            <div><dt>요약</dt><dd>{record.before} → {record.after}</dd></div>
          </dl>
        </div>
        <div className="audit-id"><span>작업 ID</span><strong>{record.id}</strong></div>
      </div>
      <div className="audit-detail-grid">
        <article>
          <h3>기본 정보</h3>
          <Info label="업무" value={`${record.moduleCode} ${record.moduleName}`} />
          <Info label="작업 유형" value={record.actionType} />
          <Info label="대상 ID" value={record.targetId} />
          <Info label="작업자" value={`${record.operator} (${record.operatorEmail})`} />
          <Info label="접속 IP" value={record.ip || '-'} />
          <Info label="클라이언트" value={record.client} />
          <hr />
          <h3>작업 결과</h3>
          <Info label="결과" value={record.result} />
          <Info label="메시지" value={record.summary} />
          <hr />
          <h3>사유 / 메모</h3>
          <p>{record.memo || '등록된 메모가 없습니다.'}</p>
        </article>
        <aside>
          <div>
            <h3>작업 정보</h3>
            <Info label="대상 유형" value={record.targetType} />
            <Info label="요청 경로" value={record.requestPath || record.relatedPath} />
            <Info label="요청 방식" value={record.requestMethod || '화면 작업'} />
          </div>
          <div className="audit-quick">
            <button onClick={onCompare}>변경 전/후 비교 보기</button>
            <button onClick={onRelated}>관련 항목 열기</button>
            <button onClick={() => window.location.assign(record.relatedPath)}>관리 화면으로 이동</button>
          </div>
        </aside>
      </div>
      <div className="detail-actions">
        <button className="secondary-action" onClick={onBack}>목록으로</button>
      </div>
    </section>
  )
}

function Info({ label, value }: { label: string, value: string }) {
  return <div className="audit-info"><dt>{label}</dt><dd>{value}</dd></div>
}

function HistoryCompare({ record, onBack, onList }: { record: AuditRecord, onBack: () => void, onList: () => void }) {
  return (
    <section className="content-panel audit-panel">
      <HistoryHeading code="A-11-5" title="변경 전 / 변경 후 비교" description="작업으로 변경된 값을 나란히 비교합니다." />
      <div className="audit-compare-meta">
        <span>작업 유형<strong>{record.actionType}</strong></span>
        <span>작업 일시<strong>{record.createdAt}</strong></span>
        <span>작업자<strong>{record.operator}</strong></span>
        <span>접속 IP<strong>{record.ip || '-'}</strong></span>
        <span>결과<strong>{record.result}</strong></span>
      </div>
      <div className="audit-compare">
        <div>
          <h3>변경 전</h3>
          <strong>{record.before || '-'}</strong>
          <p>{record.targetName}</p>
        </div>
        <div className="changed">
          <h3>변경 후</h3>
          <strong>{record.after || '-'}</strong>
          <p>{record.summary}</p>
        </div>
      </div>
      <div className="audit-change-summary">
        <strong>변경 요약</strong>
        <span>● {record.targetType}: ‘{record.before}’ → ‘{record.after}’</span>
        <span>● {record.summary}</span>
      </div>
      <div className="detail-actions">
        <button className="secondary-action" onClick={onBack}>작업 상세로 돌아가기</button>
        <button onClick={onList}>목록으로</button>
      </div>
    </section>
  )
}

function RelatedItems({ record, onBack }: { record: AuditRecord, onBack: () => void }) {
  const items = [
    { type: record.moduleName, title: record.targetName, id: record.targetId, path: record.relatedPath },
    { type: '관리자 작업자', title: record.operator, id: record.operatorEmail, path: '/admin/accounts' },
    { type: '연관 작업 이력', title: record.actionType, id: record.id, path: '/admin/history' },
  ]
  return (
    <section className="content-panel audit-panel">
      <HistoryHeading code="A-11-6" title="관련 항목 연결" description="이 작업 이력과 연결된 원본 관리 화면으로 이동할 수 있습니다." />
      <div className="audit-banner">
        <b>ⓘ</b>
        <div>
          <strong>작업 내역은 관련된 원본 항목으로 연결됩니다.</strong>
          <span>변경 전후 내용을 원본 화면에서 이어서 확인할 수 있습니다.</span>
        </div>
      </div>
      <div className="related-list">
        {items.map(item => (
          <article key={item.id}>
            <b>▤</b>
            <div><strong>{item.type}</strong><span>{item.title}</span></div>
            <div><small>항목 ID</small><strong>{item.id}</strong></div>
            <button onClick={() => window.location.assign(item.path)}>관리 화면으로 이동</button>
          </article>
        ))}
      </div>
      <button className="secondary-inline-action" onClick={onBack}>← 이전: 조회 상세</button>
    </section>
  )
}
