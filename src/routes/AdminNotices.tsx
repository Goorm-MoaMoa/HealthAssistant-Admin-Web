import { useEffect, useMemo, useState } from 'react'
import {
  createNotice,
  deleteNotice,
  getAdminNoticeDetail,
  getAdminNotices,
  updateNotice,
  type NoticeApiRecord,
} from '../api/adminApi'
import { appendAuditRecord } from '../state/adminAudit'

type Mode = 'list' | 'compose' | 'detail' | 'edit'
type Draft = { title: string; content: string }

function createEmptyDraft(): Draft {
  return { title: '', content: '' }
}

function dateText(value: string) {
  return value?.replace('T', ' ').slice(0, 16) || '-'
}

function updatedDateText(notice: NoticeApiRecord) {
  if (!notice.updatedAt || notice.updatedAt === notice.createdAt) return '-'
  return dateText(notice.updatedAt)
}

export function AdminNotices() {
  const [notices, setNotices] = useState<NoticeApiRecord[]>([])
  const [mode, setMode] = useState<Mode>('list')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [draft, setDraft] = useState<Draft>(createEmptyDraft)
  const [formVersion, setFormVersion] = useState(0)
  const [searchTerm, setSearchTerm] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const [message, setMessage] = useState('')

  const selected = notices.find((notice) => notice.noticeId === selectedId) ?? null
  const filtered = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase()
    return notices.filter((notice) =>
      notice.title.toLowerCase().includes(keyword) ||
      notice.content.toLowerCase().includes(keyword) ||
      (notice.authorName ?? '').toLowerCase().includes(keyword),
    )
  }, [notices, searchTerm])

  useEffect(() => {
    const controller = new AbortController()
    void getAdminNotices(controller.signal)
      .then((page) => {
        setNotices(page.content)
        setMessage('')
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setMessage(error instanceof Error ? error.message : '공지사항을 불러오지 못했습니다.')
      })
      .finally(() => setIsLoading(false))
    return () => controller.abort()
  }, [])

  function openCompose() {
    setSelectedId(null)
    setDraft(createEmptyDraft())
    setIsSaving(false)
    setIsConfirmingDelete(false)
    setMessage('')
    setFormVersion((current) => current + 1)
    setMode('compose')
  }

  function openDetail(notice: NoticeApiRecord) {
    setSelectedId(notice.noticeId)
    setIsConfirmingDelete(false)
    setMessage('')
    setMode('detail')
  }

  function openEdit() {
    if (!selected) return
    setDraft({ title: selected.title, content: selected.content })
    setMessage('')
    setMode('edit')
  }

  async function save() {
    if (!draft.title.trim() || !draft.content.trim()) {
      setMessage('제목과 내용을 모두 입력해 주세요.')
      return
    }
    setIsSaving(true)
    try {
      if (mode === 'edit' && selected) {
        await updateNotice(selected.noticeId, {
          title: draft.title.trim(),
          content: draft.content.trim(),
        })
        const updated = await getAdminNoticeDetail(selected.noticeId)
        setNotices((current) => current.map((notice) => notice.noticeId === updated.noticeId ? updated : notice))
        appendAuditRecord({ moduleCode: 'A-04', moduleName: '공지사항 관리', actionType: '공지사항 수정', targetType: '공지사항', targetId: `NOTICE-${updated.noticeId}`, targetName: updated.title, before: selected.title, after: updated.title, summary: '공지사항 제목 및 내용 수정', relatedPath: '/admin/notices', requestMethod: 'PUT', requestPath: `/api/notices/${updated.noticeId}` })
        setMode('detail')
        setMessage('공지사항이 수정되었습니다.')
      } else {
        const created = await createNotice({ title: draft.title.trim(), content: draft.content.trim() })
        setNotices((current) => [created, ...current])
        setSelectedId(created.noticeId)
        appendAuditRecord({ moduleCode: 'A-04', moduleName: '공지사항 관리', actionType: '공지사항 등록', targetType: '공지사항', targetId: `NOTICE-${created.noticeId}`, targetName: created.title, before: '미등록', after: '게시 중', summary: '공지사항 등록', relatedPath: '/admin/notices', requestMethod: 'POST', requestPath: '/api/notices' })
        setMode('detail')
        setMessage('공지사항이 등록되었습니다.')
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '공지사항 저장에 실패했습니다.')
    } finally {
      setIsSaving(false)
    }
  }

  async function remove() {
    if (!selected) return
    setIsSaving(true)
    try {
      await deleteNotice(selected.noticeId)
      setNotices((current) => current.filter((notice) => notice.noticeId !== selected.noticeId))
      appendAuditRecord({ moduleCode: 'A-04', moduleName: '공지사항 관리', actionType: '공지사항 삭제', targetType: '공지사항', targetId: `NOTICE-${selected.noticeId}`, targetName: selected.title, before: '게시 중', after: '삭제', summary: '공지사항 삭제', relatedPath: '/admin/notices', requestMethod: 'DELETE', requestPath: `/api/notices/${selected.noticeId}` })
      setSelectedId(null)
      setDraft(createEmptyDraft())
      setMode('list')
      setMessage('공지사항이 삭제되었습니다.')
    } catch (error) {
      setIsConfirmingDelete(false)
      setMessage(error instanceof Error ? error.message : '공지사항 삭제에 실패했습니다.')
    } finally {
      setIsSaving(false)
    }
  }

  if (mode === 'compose' || mode === 'edit') {
    return (
      <section className="content-panel">
        <section className="detail-panel standalone-panel" aria-labelledby="notice-form-title">
          <div className="detail-header">
            <div><span>A-04</span><h2 id="notice-form-title">{mode === 'edit' ? '공지사항 수정' : '공지사항 작성'}</h2></div>
          </div>
          <div className="admin-form-grid" key={`${mode}-${formVersion}`}>
            <label><span>공지 제목</span><input autoFocus maxLength={100} value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} /></label>
            <label><span>공지 내용</span><textarea rows={12} value={draft.content} onChange={(event) => setDraft((current) => ({ ...current, content: event.target.value }))} /></label>
          </div>
          <div className="detail-actions">
            <button className="secondary-action leading-action" type="button" onClick={() => setMode(mode === 'edit' ? 'detail' : 'list')}>취소</button>
            <button disabled={isSaving} type="button" onClick={() => void save()}>{isSaving ? '저장 중...' : '저장'}</button>
          </div>
          {message ? <p className="save-message" role="status">{message}</p> : null}
        </section>
      </section>
    )
  }

  if (mode === 'detail' && selected) {
    return (
      <section className="content-panel">
        <section className="detail-panel standalone-panel" aria-labelledby="notice-detail-title">
          <div className="detail-header"><div><span>NOTICE-{selected.noticeId}</span><h2 id="notice-detail-title">{selected.title}</h2></div><em>게시 중</em></div>
          <dl className="detail-meta">
            <div><dt>작성자</dt><dd>{selected.authorName ?? '-'}</dd></div>
            <div><dt>작성일</dt><dd>{dateText(selected.createdAt)}</dd></div>
            <div><dt>수정일</dt><dd>{updatedDateText(selected)}</dd></div>
          </dl>
          <div className="detail-content"><h3>공지 내용</h3><p>{selected.content}</p></div>
          <div className="detail-actions">
            <button className="secondary-action leading-action" type="button" onClick={() => setMode('list')}>목록으로</button>
            <button className="secondary-action" type="button" onClick={openEdit}>수정</button>
            <button disabled={isSaving} type="button" onClick={() => setIsConfirmingDelete(true)}>삭제</button>
          </div>
          {isConfirmingDelete ? (
            <div className="notice-delete-confirm" role="alertdialog" aria-labelledby="notice-delete-title">
              <div>
                <strong id="notice-delete-title">이 공지사항을 삭제할까요?</strong>
                <span>삭제한 공지사항은 다시 복구할 수 없습니다.</span>
              </div>
              <div>
                <button type="button" onClick={() => setIsConfirmingDelete(false)}>취소</button>
                <button className="danger-action" disabled={isSaving} type="button" onClick={() => void remove()}>
                  {isSaving ? '삭제 중...' : '삭제 확인'}
                </button>
              </div>
            </div>
          ) : null}
          {message ? <p className="save-message" role="status">{message}</p> : null}
        </section>
      </section>
    )
  }

  return (
    <section className="content-panel">
      <div className="notice-toolbar">
        <div className="notice-search-row">
          <label className="search-field"><span>공지사항 검색</span><input type="search" placeholder="제목, 내용, 작성자 검색" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} /></label>
          <button className="primary-action" type="button" onClick={openCompose}>＋ 공지 작성</button>
        </div>
      </div>
      {message ? <p className="save-message" role="status">{message}</p> : null}
      {isLoading ? <p className="empty-state">공지사항을 불러오는 중입니다.</p> : filtered.length > 0 ? (
        <div className="table-list notice-list">
          {filtered.map((notice) => (
            <article key={notice.noticeId}>
              <span>안내</span><strong>{notice.title}</strong><span>{notice.authorName ?? '-'}</span><em>게시 중</em>
              <span>{dateText(notice.createdAt)}</span>
              <button type="button" onClick={() => openDetail(notice)}>상세 보기</button>
            </article>
          ))}
        </div>
      ) : <p className="empty-state">등록된 공지사항이 없습니다.</p>}
    </section>
  )
}
