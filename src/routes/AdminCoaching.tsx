import { useMemo, useRef, useState } from 'react'
import { appendAuditRecord } from '../state/adminAudit'

type ContentType = '메시지' | '영상' | 'AI 프로젝트'
type ContentTarget = '전체' | '직장인' | '리더' | '팀' | '관리자'
type ContentStatus = '활성' | '비활성' | '임시 저장' | '검수 중'
type RegistrationMethod = 'direct' | 'batch'
type CoachingMode =
  | 'list' | 'type' | 'method' | 'editor' | 'upload' | 'validation' | 'errors'
  | 'preview' | 'exposure' | 'health' | 'review' | 'save' | 'active' | 'history' | 'detail'

interface CoachingContent {
  id: string
  title: string
  type: ContentType
  target: ContentTarget
  status: ContentStatus
  createdAt: string
  body: string
  tags: string[]
}

interface CoachingDraft {
  title: string
  type: ContentType
  target: ContentTarget
  body: string
  tags: string
  fileName: string
  audience: string
  exposureRule: '즉시 노출' | '지정일 노출'
  startDate: string
  endDate: string
  repeat: string
  repeatInterval: number
  priority: number
  goals: string[]
  fatigueMin: number
  fatigueMax: number
  recentData: string
  analysisState: string
  memo: string
}

interface CoachingHistory {
  id: number
  createdAt: string
  action: string
  contentTitle: string
  detail: string
  operator: string
}

const initialContents: CoachingContent[] = [
  { id: 'CTN-00045', title: '건강한 식습관 만들기 7가지 방법', type: '메시지', target: '전체', status: '활성', createdAt: '2024-05-20 09:15', body: '매일 실천할 수 있는 건강한 식습관을 소개합니다.', tags: ['식습관', '건강'] },
  { id: 'CTN-00044', title: '스트레스 관리와 마음 챙김', type: '영상', target: '직장인', status: '활성', createdAt: '2024-05-18 16:42', body: '업무 중 스트레스를 낮추는 마음 챙김 영상입니다.', tags: ['스트레스', '마음건강'] },
  { id: 'CTN-00043', title: '성공적인 목표 설정 가이드', type: 'AI 프로젝트', target: '리더', status: '활성', createdAt: '2024-05-15 11:08', body: '사용자의 목표 수립을 돕는 AI 코칭 프로젝트입니다.', tags: ['목표설정'] },
  { id: 'CTN-00042', title: '수면의 질을 높이는 생활 습관', type: '메시지', target: '전체', status: '비활성', createdAt: '2024-05-10 14:33', body: '수면 개선을 위한 생활 습관 안내입니다.', tags: ['수면'] },
  { id: 'CTN-00041', title: '효과적인 커뮤니케이션 스킬', type: '영상', target: '직장인', status: '활성', createdAt: '2024-05-08 10:21', body: '업무 커뮤니케이션 역량을 높이는 영상입니다.', tags: ['커뮤니케이션'] },
  { id: 'CTN-00040', title: '팀워크 향상을 위한 AI 프로젝트', type: 'AI 프로젝트', target: '팀', status: '비활성', createdAt: '2024-05-05 09:40', body: '팀 협업 상태를 진단하고 개선 활동을 제안합니다.', tags: ['팀워크'] },
]

const initialHistory: CoachingHistory[] = [
  { id: 1, createdAt: '2024-05-20 09:20:15', action: '상태 변경', contentTitle: '신입 관리자 코칭 가이드', detail: '임시 저장 → 사용 중 상태로 전환', operator: '김민수 (admin01)' },
  { id: 2, createdAt: '2024-05-20 09:15:42', action: '임시 저장', contentTitle: '신입 관리자 코칭 가이드', detail: '콘텐츠 임시 저장', operator: '김민수 (admin01)' },
  { id: 3, createdAt: '2024-05-20 08:50:11', action: '업로드', contentTitle: '신입 관리자 코칭 가이드', detail: 'CSV 파일 업로드 (coaching_guide_v2.csv)', operator: '김민수 (admin01)' },
  { id: 4, createdAt: '2024-05-19 16:35:22', action: '상태 변경', contentTitle: '리더십 향상 코칭 프로그램', detail: '검토 통과', operator: '이지현 (admin02)' },
  { id: 5, createdAt: '2024-05-18 11:08:45', action: '삭제', contentTitle: '코칭 기본 템플릿 (구버전)', detail: '콘텐츠 삭제', operator: '박서준 (admin03)' },
]

const emptyDraft: CoachingDraft = {
  title: '', type: '메시지', target: '전체', body: '', tags: '', fileName: '', audience: '직장인 전체',
  exposureRule: '즉시 노출', startDate: '', endDate: '', repeat: '반복 안함', repeatInterval: 1,
  priority: 5, goals: [], fatigueMin: 20, fatigueMax: 70, recentData: '최근 7일 이내',
  analysisState: '분석 완료', memo: '',
}

const goals = ['체중 감량', '근력 증가', '체지방 감소', '지구력 향상', '유연성 향상', '수면 개선', '스트레스 관리', '혈압 관리', '혈당 관리', '자세 교정']

function nowText() {
  return new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date())
}

function StepHeading({ code, title, description }: { code: string; title: string; description?: string }) {
  return <div className="coaching-heading"><span>{code}</span><h2>{title}</h2>{description && <p>{description}</p>}</div>
}

export function AdminCoaching() {
  const [contents, setContents] = useState(initialContents)
  const [history, setHistory] = useState(initialHistory)
  const [mode, setMode] = useState<CoachingMode>('list')
  const [draft, setDraft] = useState<CoachingDraft>({ ...emptyDraft })
  const [registrationMethod, setRegistrationMethod] = useState<RegistrationMethod>('direct')
  const [selectedId, setSelectedId] = useState(initialContents[0].id)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('전체')
  const [targetFilter, setTargetFilter] = useState('전체')
  const [statusFilter, setStatusFilter] = useState('전체')
  const [historySearch, setHistorySearch] = useState('')
  const [formError, setFormError] = useState('')
  const [page, setPage] = useState(1)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const selectedContent = contents.find((content) => content.id === selectedId) ?? contents[0]
  const filteredContents = useMemo(() => contents.filter((content) => {
    const matchesSearch = content.title.toLowerCase().includes(search.trim().toLowerCase())
    return matchesSearch && (typeFilter === '전체' || content.type === typeFilter)
      && (targetFilter === '전체' || content.target === targetFilter)
      && (statusFilter === '전체' || content.status === statusFilter)
  }), [contents, search, typeFilter, targetFilter, statusFilter])
  const pageSize = 5
  const pageCount = Math.max(1, Math.ceil(filteredContents.length / pageSize))
  const visibleContents = filteredContents.slice((page - 1) * pageSize, page * pageSize)
  const filteredHistory = history.filter((item) => [item.contentTitle, item.detail, item.operator].some((value) => value.toLowerCase().includes(historySearch.toLowerCase())))

  function resetDraft() {
    setDraft({ ...emptyDraft, goals: [] })
    setFormError('')
    setRegistrationMethod('direct')
    setMode('type')
  }

  function selectType(type: ContentType) {
    setDraft((current) => ({ ...current, type }))
  }

  function validateEditor() {
    if (!draft.title.trim() || !draft.body.trim()) {
      setFormError('제목과 내용을 입력해 주세요.')
      return
    }
    if (draft.title.length > 100 || draft.body.length > 2000) {
      setFormError('제목 또는 내용의 최대 글자 수를 확인해 주세요.')
      return
    }
    setFormError('')
    setMode('exposure')
  }

  function chooseFile(file: File | undefined) {
    if (!file) return
    const extension = file.name.split('.').pop()?.toLowerCase()
    if (!['csv', 'xlsx'].includes(extension ?? '')) {
      setFormError('CSV 또는 XLSX 파일만 업로드할 수 있습니다.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setFormError('파일 크기는 10MB 이하여야 합니다.')
      return
    }
    setDraft((current) => ({ ...current, fileName: file.name }))
    setFormError('')
  }

  function addHistory(action: string, detail: string, title = draft.title || '업로드 코칭 콘텐츠') {
    setHistory((current) => [{ id: Math.max(...current.map((item) => item.id), 0) + 1, createdAt: `${nowText()}:00`, action, contentTitle: title, detail, operator: 'system_admin (admin01)' }, ...current])
    appendAuditRecord({ moduleCode: 'A-08', moduleName: '코칭 콘텐츠 관리', actionType: action, targetType: action === '업로드' ? '업로드 파일' : '코칭 콘텐츠', targetId: selectedId || `CTN-${Date.now()}`, targetName: title, before: action === '업로드' ? '업로드 대기' : '작성 중', after: detail, summary: detail, relatedPath: '/admin/coaching', requestMethod: 'POST', requestPath: '/admin/coaching', memo: draft.memo || '코칭 콘텐츠 관리 화면에서 수행된 작업입니다.' })
  }

  function saveContent(status: ContentStatus) {
    const number = Math.max(...contents.map((content) => Number(content.id.replace(/\D/g, '')) || 0)) + 1
    const id = `CTN-${String(number).padStart(5, '0')}`
    const title = draft.title.trim() || (registrationMethod === 'batch' ? '일괄 업로드 코칭 콘텐츠' : '새 코칭 콘텐츠')
    const newContent: CoachingContent = { id, title, type: draft.type, target: draft.target, status, createdAt: nowText(), body: draft.body || '업로드된 코칭 콘텐츠입니다.', tags: draft.tags.split(',').map((tag) => tag.trim()).filter(Boolean) }
    setContents((current) => [newContent, ...current])
    setSelectedId(id)
    addHistory(status === '임시 저장' ? '임시 저장' : '상태 변경', status === '임시 저장' ? '콘텐츠 임시 저장' : '검수 통과 후 사용 중 상태로 전환', title)
    setMode(status === '활성' ? 'active' : 'list')
  }

  function toggleGoal(goal: string) {
    setDraft((current) => ({ ...current, goals: current.goals.includes(goal) ? current.goals.filter((item) => item !== goal) : [...current.goals, goal] }))
  }

  if (mode === 'type') return (
    <section className="content-panel coaching-panel"><StepHeading code="A-08-2" title="콘텐츠 등록" description="등록할 콘텐츠의 유형을 선택해 주세요." />
      <div className="content-type-grid">{(['메시지', '영상', 'AI 프로젝트'] as ContentType[]).map((type) => <button className={draft.type === type ? 'selected' : ''} key={type} onClick={() => selectType(type)}><span className="type-icon">{type === '메시지' ? '···' : type === '영상' ? '▶' : 'AI'}</span><strong>{type}</strong><small>{type === '메시지' ? '코칭 메시지 또는 텍스트 콘텐츠' : type === '영상' ? '코칭 영상 콘텐츠 업로드' : 'AI 기반 과제·진단·실습 콘텐츠'}</small></button>)}</div>
      <div className="coaching-note">등록 후 콘텐츠 유형은 변경할 수 없습니다. 유형에 따라 등록 절차가 달라질 수 있습니다.</div><ActionsStandalone previous={() => setMode('list')} next={() => setMode('method')} />
    </section>
  )

  if (mode === 'method') return (
    <section className="content-panel coaching-panel"><StepHeading code="A-08-3" title="등록 방식 선택" description={`${draft.type} 콘텐츠를 등록할 방식을 선택해 주세요.`} />
      <div className="method-grid"><button className={registrationMethod === 'direct' ? 'selected' : ''} onClick={() => setRegistrationMethod('direct')}><strong>직접 작성</strong><span>메시지·프로젝트를 작성하거나 영상 파일을 등록합니다.</span></button><button className={registrationMethod === 'batch' ? 'selected' : ''} onClick={() => setRegistrationMethod('batch')}><strong>CSV/엑셀 일괄 등록</strong><span>여러 콘텐츠를 파일 하나로 등록하고 검증합니다.</span></button></div>
      <ActionsStandalone previous={() => setMode('type')} next={() => setMode(registrationMethod === 'direct' ? 'editor' : 'upload')} />
    </section>
  )

  if (mode === 'editor') return (
    <section className="content-panel coaching-panel"><StepHeading code="A-08-4" title="코칭 콘텐츠 등록" description="콘텐츠 기본 정보와 내용을 입력해 주세요." />
      <div className="coaching-form"><label><span>콘텐츠 유형 *</span><div className="inline-radio">{(['메시지', 'AI 프로젝트', '영상'] as ContentType[]).map((type) => <label key={type}><input type="radio" checked={draft.type === type} onChange={() => selectType(type)} />{type}</label>)}</div></label><label><span>제목 *</span><div className="counted-input"><input maxLength={100} value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} placeholder="제목을 입력하세요." /><small>{draft.title.length}/100</small></div></label><label><span>내용 *</span><div className="counted-input"><textarea maxLength={2000} rows={7} value={draft.body} onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))} placeholder="내용을 입력하세요." /><small>{draft.body.length}/2000</small></div></label><label><span>대상 *</span><select value={draft.target} onChange={(event) => setDraft((current) => ({ ...current, target: event.target.value as ContentTarget }))}>{['전체', '직장인', '리더', '팀', '관리자'].map((item) => <option key={item}>{item}</option>)}</select></label><label><span>태그</span><input value={draft.tags} onChange={(event) => setDraft((current) => ({ ...current, tags: event.target.value }))} placeholder="쉼표로 구분해 입력하세요." /></label>{draft.type === '영상' && <label><span>영상 파일 *</span><input type="file" accept="video/mp4,image/png,image/jpeg" /></label>}</div>
      {formError && <p className="coaching-error">{formError}</p>}<ActionsStandalone previous={() => setMode('method')} next={validateEditor} nextLabel="저장 후 다음" />
    </section>
  )

  if (mode === 'upload') return (
    <section className="content-panel coaching-panel"><StepHeading code="A-08-4" title="CSV/엑셀 파일 업로드" description="코칭 콘텐츠 정보를 파일로 일괄 등록할 수 있습니다." />
      <div className="upload-guide"><strong>업로드 안내</strong><ul><li>첫 번째 행은 컬럼명이어야 합니다.</li><li>필수 항목 누락 및 잘못된 형식은 검증 단계에서 안내됩니다.</li><li>허용 형식은 CSV(.csv), Excel(.xlsx), 최대 10MB입니다.</li></ul></div>
      <div className="upload-drop" onClick={() => fileInputRef.current?.click()}><span>⇧</span><strong>{draft.fileName || '파일을 드래그 & 드롭하거나 클릭하여 선택하세요'}</strong><small>CSV, XLSX 파일만 업로드 가능합니다.</small><button type="button">파일 선택</button><input ref={fileInputRef} type="file" accept=".csv,.xlsx" onChange={(event) => chooseFile(event.target.files?.[0])} /></div>
      {formError && <p className="coaching-error">{formError}</p>}<ActionsStandalone previous={() => setMode('method')} next={() => draft.fileName ? (addHistory('업로드', `CSV/엑셀 파일 업로드 (${draft.fileName})`), setMode('validation')) : setFormError('업로드할 파일을 선택해 주세요.')} />
    </section>
  )

  if (mode === 'validation') return <ValidationView onError={() => setMode('errors')} onPreview={() => setMode('preview')} onBack={() => setMode('upload')} />
  if (mode === 'errors') return <ErrorView onBack={() => setMode('validation')} onUpload={() => setMode('upload')} />
  if (mode === 'preview') return <PreviewView onBack={() => setMode('validation')} onNext={() => setMode('exposure')} />

  if (mode === 'exposure') return (
    <section className="content-panel coaching-panel"><StepHeading code="A-08-8" title="노출 조건 설정" description="코칭 콘텐츠의 노출 대상과 기간, 반복 주기, 우선순위를 지정합니다." />
      <div className="condition-table"><label><span>대상 그룹 *</span><div><select value={draft.audience} onChange={(event) => setDraft((current) => ({ ...current, audience: event.target.value }))}><option>직장인 전체</option><option>리더 그룹</option><option>관리자 그룹</option><option>신규 가입자</option></select><small>콘텐츠를 노출할 사용자 그룹을 선택하세요.</small></div></label><label><span>노출 기준 *</span><div className="stacked-radio"><label><input type="radio" checked={draft.exposureRule === '즉시 노출'} onChange={() => setDraft((current) => ({ ...current, exposureRule: '즉시 노출' }))} />조건 충족 시 즉시 노출</label><label><input type="radio" checked={draft.exposureRule === '지정일 노출'} onChange={() => setDraft((current) => ({ ...current, exposureRule: '지정일 노출' }))} />조건 충족 후 지정일에 노출</label></div></label><label><span>노출 기간 *</span><div className="date-pair"><input type="date" value={draft.startDate} onChange={(event) => setDraft((current) => ({ ...current, startDate: event.target.value }))} /><b>~</b><input type="date" value={draft.endDate} onChange={(event) => setDraft((current) => ({ ...current, endDate: event.target.value }))} /></div></label><label><span>반복 주기</span><div className="inline-fields"><select value={draft.repeat} onChange={(event) => setDraft((current) => ({ ...current, repeat: event.target.value }))}><option>반복 안함</option><option>일 단위</option><option>주 단위</option></select><input type="number" min="1" value={draft.repeatInterval} onChange={(event) => setDraft((current) => ({ ...current, repeatInterval: Number(event.target.value) }))} /></div></label><label><span>우선순위 *</span><select value={draft.priority} onChange={(event) => setDraft((current) => ({ ...current, priority: Number(event.target.value) }))}>{[1,2,3,4,5,6,7,8,9,10].map((number) => <option key={number} value={number}>{number === 1 ? '가장 높음 (1)' : number === 10 ? '가장 낮음 (10)' : `보통 (${number})`}</option>)}</select></label></div>
      <ActionsStandalone previous={() => setMode(registrationMethod === 'batch' ? 'preview' : 'editor')} next={() => setMode('health')} />
    </section>
  )

  if (mode === 'health') return (
    <section className="content-panel coaching-panel"><StepHeading code="A-08-9" title="건강 목표/피로 위험도/데이터 상태 조건 설정" description="콘텐츠 표현 검수 전에 적용할 조건을 설정합니다." />
      <div className="condition-card"><h3>1. 건강 목표 조건</h3><p>해당 콘텐츠를 표시할 건강 목표를 선택하세요.</p><div className="goal-grid">{goals.map((goal) => <label key={goal}><input type="checkbox" checked={draft.goals.includes(goal)} onChange={() => toggleGoal(goal)} />{goal}</label>)}</div></div>
      <div className="condition-card"><h3>2. 피로 위험도 조건</h3><div className="range-fields"><label>최소<input type="number" min="0" max="100" value={draft.fatigueMin} onChange={(event) => setDraft((current) => ({ ...current, fatigueMin: Number(event.target.value) }))} /></label><span>% ~</span><label>최대<input type="number" min="0" max="100" value={draft.fatigueMax} onChange={(event) => setDraft((current) => ({ ...current, fatigueMax: Number(event.target.value) }))} /></label><span>%</span></div></div>
      <div className="condition-card"><h3>3. 데이터 상태 조건</h3><div className="data-condition"><strong>최근 데이터 수집</strong>{['상관없음','최근 3일 이내','최근 7일 이내','최근 14일 이내'].map((item) => <label key={item}><input type="radio" checked={draft.recentData === item} onChange={() => setDraft((current) => ({ ...current, recentData: item }))} />{item}</label>)}<strong>분석 상태</strong>{['상관없음','분석 완료','분석 중 포함','분석 실패 제외'].map((item) => <label key={item}><input type="radio" checked={draft.analysisState === item} onChange={() => setDraft((current) => ({ ...current, analysisState: item }))} />{item}</label>)}</div></div>
      <ActionsStandalone previous={() => setMode('exposure')} next={() => setMode('review')} />
    </section>
  )

  if (mode === 'review') return <ReviewView onBack={() => setMode('health')} onNext={() => setMode('save')} />

  if (mode === 'save') return (
    <section className="content-panel coaching-panel"><StepHeading code="A-08-11" title="임시 저장 또는 검수 중 저장" description="콘텐츠를 임시 저장하거나 검수 중 상태로 저장합니다." />
      <div className="save-summary-grid"><div><h3>선택한 코칭 콘텐츠 정보</h3><dl><div><dt>제목</dt><dd>{draft.title || '일괄 업로드 코칭 콘텐츠'}</dd></div><div><dt>유형</dt><dd>{draft.type}</dd></div><div><dt>대상</dt><dd>{draft.target}</dd></div><div><dt>등록 방식</dt><dd>{registrationMethod === 'direct' ? '직접 작성' : draft.fileName}</dd></div></dl></div><div><h3>현재 검수 결과 요약</h3><strong>정상 62건</strong><strong>주의 0건</strong><strong>위험 0건</strong></div></div>
      <div className="save-choice"><label><input type="radio" name="save-type" defaultChecked /><span><strong>임시 저장</strong><small>추후 수정 및 검수를 다시 진행할 수 있습니다.</small></span></label><label><input type="radio" name="save-type" /><span><strong>검수 중 저장</strong><small>검수 진행 내역을 유지하고 이어서 진행합니다.</small></span></label></div>
      <label className="memo-field"><span>관리자 메모</span><textarea maxLength={500} value={draft.memo} onChange={(event) => setDraft((current) => ({ ...current, memo: event.target.value }))} placeholder="필요 시 메모를 입력하세요." /></label>
      <div className="detail-actions coaching-actions"><button className="secondary-action" onClick={() => setMode('review')}>이전</button><button className="secondary-action" onClick={() => saveContent('임시 저장')}>임시 저장</button><button onClick={() => saveContent('활성')}>사용 설정</button></div>
    </section>
  )

  if (mode === 'active') return <ActiveView content={selectedContent} draft={draft} onList={() => setMode('list')} />

  if (mode === 'history') return (
    <section className="content-panel coaching-panel"><div className="coaching-title-row"><StepHeading code="A-08-13" title="관리자 작업 이력" /><button className="secondary-inline-action" onClick={() => setMode('list')}>콘텐츠 목록</button></div><div className="history-search"><input placeholder="콘텐츠명/작업 내용 검색" value={historySearch} onChange={(event) => setHistorySearch(event.target.value)} /><button onClick={() => setHistorySearch('')}>필터 초기화</button></div><div className="coaching-data-table history-log"><div className="table-head"><span>날짜/시간</span><span>작업 유형</span><span>대상 콘텐츠</span><span>작업 내용</span><span>작업자</span></div>{filteredHistory.map((item) => <div className="table-row" key={item.id}><span>{item.createdAt}</span><span>{item.action}</span><span>{item.contentTitle}</span><span>{item.detail}</span><span>{item.operator}</span></div>)}</div><div className="coaching-note">모든 콘텐츠 변경 이력은 감사 및 추적을 위해 저장됩니다.</div></section>
  )

  if (mode === 'detail') return (
    <section className="content-panel coaching-panel"><div className="coaching-title-row"><StepHeading code="A-08" title="코칭 콘텐츠 상세" /><button className="secondary-inline-action" onClick={() => setMode('list')}>목록으로</button></div><div className="content-detail-card"><h3>{selectedContent.title}</h3><dl><div><dt>ID</dt><dd>{selectedContent.id}</dd></div><div><dt>유형</dt><dd>{selectedContent.type}</dd></div><div><dt>대상</dt><dd>{selectedContent.target}</dd></div><div><dt>상태</dt><dd>{selectedContent.status}</dd></div><div><dt>등록일</dt><dd>{selectedContent.createdAt}</dd></div><div><dt>태그</dt><dd>{selectedContent.tags.join(', ') || '-'}</dd></div><div className="wide"><dt>내용</dt><dd>{selectedContent.body}</dd></div></dl></div></section>
  )

  return (
    <section className="content-panel coaching-panel"><div className="coaching-title-row"><StepHeading code="A-08-1" title="코칭 콘텐츠 관리" /><div><button className="primary-action" onClick={resetDraft}>＋ 콘텐츠 등록</button></div></div>
      <div className="coaching-filters"><input placeholder="제목 검색" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} /><select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}><option>전체</option><option>메시지</option><option>영상</option><option>AI 프로젝트</option></select><select value={targetFilter} onChange={(event) => setTargetFilter(event.target.value)}><option>전체</option><option>직장인</option><option>리더</option><option>팀</option><option>관리자</option></select><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>전체</option><option>활성</option><option>비활성</option><option>임시 저장</option></select><button onClick={() => { setSearch(''); setTypeFilter('전체'); setTargetFilter('전체'); setStatusFilter('전체') }}>초기화</button></div>
      <div className="coaching-data-table content-list"><div className="table-head"><span>ID</span><span>제목</span><span>유형</span><span>대상</span><span>등록일</span><span>상태</span><span>작업</span></div>{visibleContents.map((content) => <div className="table-row" key={content.id}><span>{content.id}</span><span>{content.title}</span><span>{content.type}</span><span>{content.target}</span><span>{content.createdAt}</span><span><em data-status={content.status}>{content.status}</em></span><span><button onClick={() => { setSelectedId(content.id); setMode('detail') }}>상세</button></span></div>)}</div>
      <div className="account-pagination">{Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => <button className={page === number ? 'active' : ''} key={number} onClick={() => setPage(number)}>{number}</button>)}</div>
    </section>
  )
}

function ValidationView({ onError, onPreview, onBack }: { onError: () => void; onPreview: () => void; onBack: () => void }) {
  return <section className="content-panel coaching-panel"><div className="coaching-heading"><span>A-08-5</span><h2>필수 컬럼/중복/민감 표현 검증</h2><p>업로드 파일의 검증 결과입니다.</p></div><div className="validation-metrics"><article><span>전체 항목 수</span><strong>250</strong><small>검증 대상 전체 데이터</small></article><article><span>정상</span><strong>210</strong><small>84.0%</small></article><article><span>오류</span><strong>30</strong><small>12.0%</small></article><article><span>경고</span><strong>10</strong><small>4.0%</small></article></div><div className="validation-summary"><strong>오류 요약</strong><span>필수 컬럼 누락 12건 · 중복 항목 8건 · 민감 표현 10건</span></div><div className="coaching-data-table error-list"><div className="table-head"><span>행 번호</span><span>항목</span><span>오류 내용</span><span>수정 방법</span></div>{[[12,'제목','필수 컬럼 제목이 누락되었습니다.','제목을 입력해 주세요.'],[27,'콘텐츠 유형','허용되지 않은 값입니다.','목록의 유형을 입력해 주세요.'],[45,'제목','중복된 제목입니다.','중복을 제거해 주세요.'],[78,'내용','민감 표현이 포함되어 있습니다.','표현을 수정해 주세요.']].map((row) => <div className="table-row" key={row[0]}>{row.map((cell) => <span key={cell}>{cell}</span>)}</div>)}</div><div className="detail-actions coaching-actions"><button className="secondary-action" onClick={onBack}>이전</button><button className="secondary-action" onClick={onError}>오류 항목 안내</button><button onClick={onPreview}>정상 항목 미리보기</button></div></section>
}

function ErrorView({ onBack, onUpload }: { onBack: () => void; onUpload: () => void }) {
  return <section className="content-panel coaching-panel"><div className="coaching-heading"><span>A-08-6</span><h2>오류 항목 안내</h2><p>오류 항목을 수정한 후 파일을 다시 업로드해 주세요.</p></div><div className="failure-banner"><strong>×</strong><div><h3>업로드 검증 실패</h3><p>파일 일부 항목에서 오류가 발견되었습니다.</p></div></div><div className="validation-metrics"><article><span>전체 행 수</span><strong>128</strong></article><article><span>정상</span><strong>96</strong></article><article><span>오류</span><strong>28</strong></article><article><span>경고</span><strong>4</strong></article></div><div className="coaching-note">CSV 또는 Excel 파일의 오류 행을 수정하고 다시 업로드하면 새로운 검증이 수행됩니다.</div><ActionsStandalone previous={onBack} next={onUpload} nextLabel="수정 후 재업로드" /></section>
}

function PreviewView({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  const rows = [['1','효과적인 피드백 방법','영상','관리자','피드백의 원칙과 실천 방법을 소개합니다.'],['2','질문을 통한 코칭 스킬','메시지','리더','코칭에서 질문이 중요한 이유를 안내합니다.'],['3','경청의 기술','영상','직장인','상대방의 말을 온전히 듣는 방법을 알아봅니다.'],['4','성장 목표 설정 워크시트','AI 프로젝트','팀','달성 가능한 목표 설정을 단계별로 안내합니다.']]
  return <section className="content-panel coaching-panel"><div className="coaching-heading"><span>A-08-7</span><h2>업로드 항목 미리보기</h2><p>검증을 통과한 정상 항목입니다.</p></div><div className="preview-summary">검증 결과 요약 <span>정상 항목 12개 · 오류 0개 · 경고 0개</span></div><div className="coaching-data-table preview-list"><div className="table-head"><span>번호</span><span>제목</span><span>유형</span><span>대상</span><span>내용 미리보기</span></div>{rows.map((row) => <div className="table-row" key={row[0]}>{row.map((cell) => <span key={cell}>{cell}</span>)}</div>)}</div><ActionsStandalone previous={onBack} next={onNext} /></section>
}

function ReviewView({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  return <section className="content-panel coaching-panel"><div className="coaching-heading"><span>A-08-10</span><h2>과도한 진단/치료 표현 검수</h2><p>코칭 콘텐츠 내 표현을 검수하고 결과를 확인합니다.</p></div><div className="validation-metrics"><article><span>전체 검수 항목</span><strong>128</strong></article><article><span>정상</span><strong>62</strong><small>48.4%</small></article><article><span>주의</span><strong>38</strong><small>29.7%</small></article><article><span>위험</span><strong>28</strong><small>21.9%</small></article></div><div className="coaching-data-table review-list"><div className="table-head"><span>ID</span><span>유형</span><span>콘텐츠 제목</span><span>문제 내용</span><span>위험도</span><span>수정 권장 사항</span></div>{[['CC-000128','메시지','불안 다스리기','불안장애를 완치할 수 있습니다.','위험','확정 표현을 완화된 표현으로 수정'],['CC-000127','메시지','1:1 코칭 메시지','약물 복용을 권장합니다.','위험','치료 권장 표현 삭제'],['CC-000126','영상','수면 개선 가이드','불면증이 완전히 사라집니다.','주의','개인차 안내 문구 추가']].map((row) => <div className="table-row" key={row[0]}>{row.map((cell) => <span key={cell}>{cell}</span>)}</div>)}</div><div className="coaching-note">위험 표현은 수정이 필요하며, 주의 표현은 검토 후 수정을 권장합니다.</div><ActionsStandalone previous={onBack} next={onNext} nextLabel="검수 완료" /></section>
}

function ActiveView({ content, draft, onList }: { content: CoachingContent; draft: CoachingDraft; onList: () => void }) {
  return <section className="content-panel coaching-panel"><div className="coaching-heading"><span>A-08-12</span><h2>사용 중 상태로 전환</h2></div><div className="success-banner"><strong>✓</strong><div><h3>사용 중 상태로 전환 완료</h3><p>설정된 조건에 따라 콘텐츠 노출이 시작됩니다.</p></div></div><div className="active-summary"><h3>콘텐츠 요약</h3><dl><div><dt>콘텐츠 제목</dt><dd>{content.title}</dd></div><div><dt>콘텐츠 유형</dt><dd>{content.type}</dd></div><div><dt>대상</dt><dd>{content.target}</dd></div><div><dt>현재 상태</dt><dd>사용 중</dd></div><div><dt>대상 그룹</dt><dd>{draft.audience}</dd></div><div><dt>우선순위</dt><dd>{draft.priority}</dd></div></dl></div><div className="detail-actions coaching-actions"><button className="secondary-action" onClick={onList}>콘텐츠 목록으로</button><button onClick={onList}>확인</button></div></section>
}

function ActionsStandalone({ previous, next, nextLabel = '다음' }: { previous: () => void; next: () => void; nextLabel?: string }) {
  return <div className="detail-actions coaching-actions"><button className="secondary-action" onClick={previous}>이전</button><button onClick={next}>{nextLabel}</button></div>
}
