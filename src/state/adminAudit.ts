export type AuditModuleCode = `A-${string}`

export type AuditResult = '성공' | '실패' | '진행 중'

export type AuditRecord = {
  id: string
  createdAt: string
  moduleCode: AuditModuleCode
  moduleName: string
  actionType: string
  targetType: string
  targetId: string
  targetName: string
  operator: string
  operatorEmail: string
  before: string
  after: string
  summary: string
  result: AuditResult
  ip: string
  client: string
  relatedPath: string
  requestMethod?: string
  requestPath?: string
  memo?: string
}

export type NewAuditRecord = Omit<AuditRecord, 'id' | 'createdAt' | 'operator' | 'operatorEmail' | 'result' | 'ip' | 'client'> &
  Partial<Pick<AuditRecord, 'createdAt' | 'operator' | 'operatorEmail' | 'result' | 'ip' | 'client'>>

const STORAGE_KEY = 'health-admin-audit-records-v2'
export const AUDIT_EVENT = 'health-admin-audit-updated'

const seeds: AuditRecord[] = []

function readStored(): AuditRecord[] {
  if (typeof window === 'undefined') return seeds
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return value ? JSON.parse(value) as AuditRecord[] : seeds
  } catch {
    return seeds
  }
}

export function getAuditRecords() {
  return [...readStored()].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

import { createAuditLogApi } from '../api/adminApi'

let currentAdminEmail = ''

export function setCurrentAdminEmail(email: string) {
  currentAdminEmail = email
}

export function getCurrentAdminEmail() {
  return currentAdminEmail
}

export function appendAuditRecord(record: NewAuditRecord) {
  const createdAt = record.createdAt ?? new Intl.DateTimeFormat('sv-SE', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).format(new Date())
  
  const tempId = `HIST-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
  const next: AuditRecord = {
    ...record,
    id: tempId,
    createdAt,
    operator: record.operator ?? currentAdminEmail,
    operatorEmail: record.operatorEmail ?? currentAdminEmail,
    result: record.result ?? '성공',
    ip: record.ip ?? '-',
    client: record.client ?? navigator.userAgent,
  }
  const records = [next, ...readStored()]
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records))
  window.dispatchEvent(new CustomEvent(AUDIT_EVENT, { detail: next }))

  // 백엔드 PostgreSQL DB에 실시간 감사로그 저장 후 응답받은 실제 서버 IP로 갱신
  void createAuditLogApi({
    moduleCode: record.moduleCode,
    moduleName: record.moduleName,
    actionType: record.actionType,
    targetType: record.targetType,
    targetId: record.targetId,
    targetName: record.targetName,
    before: record.before,
    after: record.after,
    summary: record.summary,
    memo: record.memo,
    relatedPath: record.relatedPath,
    requestMethod: record.requestMethod,
    requestPath: record.requestPath,
    operator: record.operator,
    operatorEmail: record.operatorEmail,
  }).then((created) => {
    if (created && created.ip) {
      const stored = readStored()
      const updated = stored.map((item) => (item.id === tempId ? { ...item, ip: created.ip, id: `HIST-${created.id}` } : item))
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      window.dispatchEvent(new CustomEvent(AUDIT_EVENT, { detail: created }))
    }
  })

  return next
}

export function resetAuditRecords() {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeds))
  window.dispatchEvent(new Event(AUDIT_EVENT))
}
