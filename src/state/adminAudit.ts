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

const STORAGE_KEY = 'health-admin-audit-records-v1'
export const AUDIT_EVENT = 'health-admin-audit-updated'

const seeds: AuditRecord[] = [
  seed('A-01', '로그인 및 인증', '관리자 로그인', '관리자 계정', 'admin01', '김민수', '로그아웃', '로그인', '관리자 로그인 성공', '/admin/dashboard', '2024-05-20 08:30:05'),
  seed('A-01', '로그인 및 인증', '비밀번호 변경', '관리자 계정', 'admin02', '이지현', '기존 비밀번호', '새 비밀번호', '관리자 비밀번호 변경', '/admin/dashboard', '2024-05-19 18:12:41'),
  seed('A-02', '문의/신고 관리', '문의 답변', '문의', 'INQ-20240520-0142', '앱 이용 문의', '답변 대기', '답변 완료', '사용자 문의 답변 등록', '/admin/inquiries', '2024-05-20 08:42:18'),
  seed('A-02', '문의/신고 관리', '신고 처리', '신고', 'REPORT-0041', '부적절 콘텐츠 신고', '검토 중', '처리 완료', '신고 검토 및 조치 완료', '/admin/inquiries', '2024-05-19 16:20:10'),
  seed('A-03', '오류 로그 관리', '오류 상태 변경', '오류 로그', 'ERR-20240520-0099', '푸시 토큰 만료 오류', '확인 전', '해결', '오류 원인 확인 및 해결 처리', '/admin/errors', '2024-05-20 08:45:33'),
  seed('A-04', '공지사항 관리', '공지사항 등록', '공지사항', 'NOTICE-20240518-0015', '서비스 점검 안내', '미등록', '게시 중', '서비스 점검 안내 공지 등록', '/admin/notices', '2024-05-18 15:10:55'),
  seed('A-04', '공지사항 관리', '공지사항 수정', '공지사항', 'NOTICE-20240518-0023', '건강 챌린지 안내', '초안', '게시 중', '공지사항 제목 및 내용 수정', '/admin/notices', '2024-05-18 16:42:21'),
  seed('A-05', '사용자 관리', '사용자 상태 변경', '사용자', 'USER-20240518-0731', '정유나', '활성', '이용 정지', '신고 누적 사용자 상태 변경', '/admin/users', '2024-05-19 09:15:05'),
  seed('A-06', '관리자 계정 및 권한', '관리자 권한 변경', '관리자', 'admin02', '이지현', '운영 관리자', '최고 관리자', '관리자 역할 및 접근 권한 변경', '/admin/accounts', '2024-05-20 09:15:23'),
  seed('A-07', '관리자 계정 및 권한', '관리자 등록', '관리자', 'admin04', '최유리', '미등록', '모니터링 관리자', '관리자 계정 생성 및 역할 부여', '/admin/accounts', '2024-05-20 09:18:03'),
  seed('A-08', '코칭 콘텐츠 관리', '콘텐츠 등록', '코칭 콘텐츠', 'CTN-00045', '건강한 식습관 만들기', '임시 저장', '사용 중', '검수 완료 후 코칭 콘텐츠 활성화', '/admin/coaching', '2024-05-20 09:20:15'),
  seed('A-08', '코칭 콘텐츠 관리', 'CSV 업로드', '업로드 파일', 'UPLOAD-20240520-01', 'coaching_guide_v2.csv', '업로드 대기', '검증 완료', '코칭 콘텐츠 12건 일괄 검증', '/admin/coaching', '2024-05-20 08:50:11'),
  seed('A-09', '푸시알림 관리', '푸시 발송', '푸시알림', 'PUSH-20240520-0007', '스트레스 관리 챌린지 참여 안내', '발송 대기', '발송 완료', '전체 사용자 대상 즉시 발송', '/admin/push', '2024-05-20 09:25:22'),
  seed('A-09', '푸시알림 관리', '예약 저장', '푸시알림', 'PUSH-20240518-0003', '주간 미션 알림', '작성 완료', '예약', '미션 미참여 사용자 대상 예약 발송', '/admin/push', '2024-05-18 16:42:07'),
  seed('A-10', '서비스 설정', '점검 모드 설정 변경', '유지보수 모드', 'MAINT-20240520-0001', '점검 모드', '비활성화', '활성화', '정기 점검을 위한 점검 모드 활성화', '/admin/service-settings', '2024-05-20 09:00:12'),
  seed('A-10', '서비스 설정', '점검 안내 설정 변경', '점검 안내', 'NOTICE-20240520-0003', '시스템 정기 점검 안내', '비노출', '노출', '사용자 앱 점검 안내 노출', '/admin/service-settings', '2024-05-20 08:45:33'),
]

function seed(moduleCode: AuditModuleCode, moduleName: string, actionType: string, targetType: string, targetId: string, targetName: string, before: string, after: string, summary: string, relatedPath: string, createdAt: string): AuditRecord {
  return {
    id: `HIST-${createdAt.replace(/\D/g, '')}-${targetId.replace(/\W/g, '').slice(-4)}`,
    createdAt, moduleCode, moduleName, actionType, targetType, targetId, targetName,
    operator: '관리자', operatorEmail: 'admin@example.com', before, after, summary,
    result: '성공', ip: '192.168.1.25', client: 'Chrome 124 / Windows 10', relatedPath,
    requestMethod: 'POST', requestPath: relatedPath, memo: '관리자 화면에서 수행된 작업입니다.',
  }
}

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

let currentAdminEmail = 'admin@example.com'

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
  const next: AuditRecord = {
    ...record,
    id: `HIST-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    createdAt,
    operator: record.operator ?? currentAdminEmail,
    operatorEmail: record.operatorEmail ?? currentAdminEmail,
    result: record.result ?? '성공',
    ip: record.ip ?? '127.0.0.1',
    client: record.client ?? navigator.userAgent,
  }
  const records = [next, ...readStored()]
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records))
  window.dispatchEvent(new CustomEvent(AUDIT_EVENT, { detail: next }))

  // 백엔드 PostgreSQL DB에 실시간 감사로그 저장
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
  })

  return next
}

export function resetAuditRecords() {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeds))
  window.dispatchEvent(new Event(AUDIT_EVENT))
}
