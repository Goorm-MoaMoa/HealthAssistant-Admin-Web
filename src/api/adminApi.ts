export interface ApiResponse<T> {
  status: number
  message: string
  data: T
}

export interface PageResponse<T> {
  content: T[]
  totalElements: number
  totalPages: number
  number: number
  size: number
}

export interface AdminApiUser {
  userId: string
  email: string
  nickname: string | null
  gender: string | null
  height: number | null
  weight: number | null
  healthGoal: string | null
  status: string | null
  createdAt: string | null
  lastLoginAt: string | null
  roles: string[] | null
  permissions: string[] | null
}

export interface AdminStatistics {
  totalUsers: number
  activeUsers: number
  totalNormalUsers: number
  activeNormalUsers: number
  totalAdmins: number
  activeAdmins: number
  totalAnalysisResults: number
  todayAnalysisResults: number
  totalCoachingMessages: number
}

export interface CurrentAdmin {
  sub: string
  email: string
  tokenIssuer: string
  issuedAt: string
  expiresAt: string
  roles?: string[]
  permissions?: string[]
}

export interface NoticeApiRecord {
  noticeId: number
  title: string
  content: string
  authorName: string | null
  createdAt: string
  updatedAt: string
}

export interface InquiryCommentApiRecord {
  commentId: number
  content: string
  adminName: string | null
  createdAt: string
}

export interface InquiryApiRecord {
  inquiryId: number
  title: string
  content: string
  status: 'PENDING' | 'ANSWERED'
  authorName: string | null
  createdAt: string
  memo?: string
  comments: InquiryCommentApiRecord[]
}

import { fetchAuthSession } from 'aws-amplify/auth'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

async function requestHeaders(hasBody = false): Promise<HeadersInit> {
  const headers: Record<string, string> = {}
  let token: string | undefined

  try {
    const session = await fetchAuthSession()
    token = session.tokens?.idToken?.toString()
    if (token) {
      localStorage.setItem('adminAccessToken', token)
    }
  } catch {
    token = localStorage.getItem('adminAccessToken') || undefined
  }

  if (hasBody) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  return headers
}

async function adminRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const defaultHeaders = await requestHeaders(init.body !== undefined)
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      ...defaultHeaders,
      ...init.headers,
    },
  })

  if (response.status === 401) {
    localStorage.removeItem('adminAccessToken')
    throw new Error('인증 세션이 만료되었습니다. 다시 로그인해 주세요.')
  }

  const body = (await response.json().catch(() => null)) as ApiResponse<T> | null
  if (!response.ok || !body) {
    throw new Error(body?.message || `API 요청 실패 (HTTP ${response.status})`)
  }

  return body.data
}

export function getAdminStatistics(signal?: AbortSignal) {
  return adminRequest<AdminStatistics>('/api/admin/statistics', { signal })
}

export function getCurrentAdmin(signal?: AbortSignal) {
  return adminRequest<CurrentAdmin>('/api/admin/me', { signal })
}

export function getAdminUsers(signal?: AbortSignal, size = 200) {
  return adminRequest<PageResponse<AdminApiUser>>(`/api/admin/users?page=0&size=${size}`, { signal })
}

export function updateAdminUserStatus(userId: string, status: string) {
  return adminRequest<null>(`/api/admin/users/${userId}/status?status=${encodeURIComponent(status)}`, {
    method: 'PUT',
  })
}

export function updateAdminUserRoles(userId: string, roles: string[]) {
  return adminRequest<null>(`/api/admin/users/${userId}/roles`, {
    method: 'PUT',
    body: JSON.stringify(roles),
  })
}

export function createAdminAccountApi(input: {
  name: string
  email: string
  password?: string
  roles?: string[]
  permissions?: string[]
}) {
  return adminRequest<AdminApiUser>('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updateAdminUserPermissionsApi(userId: string, permissions: string[]) {
  return adminRequest<null>(`/api/admin/users/${userId}/permissions`, {
    method: 'PUT',
    body: JSON.stringify(permissions),
  })
}

export interface CognitoMismatchRelatedCounts {
  notices: number
  inquiries: number
  inquiryComments: number
  inbodyRecords: number
  wearableMetrics: number
  analysisResults: number
  fatigueRecords: number
  coachingMessages: number
}

export interface RdsMismatchUser {
  userId: string
  email: string
  nickname: string | null
  status: string | null
  roles: string[] | null
  mismatchType: 'MISSING_IN_COGNITO' | 'UUID_SUB_MISMATCH' | string
  cognitoSub: string | null
  cognitoUsername: string | null
  cognitoEnabled: boolean | null
  cognitoStatus: string | null
  relatedCounts: CognitoMismatchRelatedCounts
}

export interface CognitoOnlyUser {
  cognitoSub: string | null
  cognitoUsername: string
  email: string | null
  enabled: boolean | null
  cognitoStatus: string | null
}

export interface CognitoMismatchReport {
  totalRdsUsers: number
  totalCognitoUsers: number
  missingInCognitoCount: number
  uuidSubMismatchCount: number
  onlyInCognitoCount: number
  rdsMismatches: RdsMismatchUser[]
  onlyInCognito: CognitoOnlyUser[]
}

export interface AdminDeleteUserResult {
  userId: string
  email: string
  reassignedNotices: number
  reassignedInquiryComments: number
  reassignedToUserId: string | null
}

export function getCognitoMismatchReportApi(signal?: AbortSignal) {
  return adminRequest<CognitoMismatchReport>('/api/admin/users/cognito-mismatch', { signal })
}

export function deleteAdminUserApi(userId: string) {
  return adminRequest<AdminDeleteUserResult>(`/api/admin/users/${userId}`, {
    method: 'DELETE',
  })
}

export function getAdminInquiries(signal?: AbortSignal, size = 200) {
  return adminRequest<PageResponse<InquiryApiRecord>>(`/api/inquiries/admin?page=0&size=${size}&sort=createdAt,desc`, { signal })
}

export function answerInquiry(inquiryId: number, content: string) {
  return adminRequest<InquiryCommentApiRecord>(`/api/inquiries/${inquiryId}/comments`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  })
}

export function updateInquiryMemoApi(inquiryId: number, memo: string) {
  return adminRequest<null>(`/api/inquiries/admin/${inquiryId}/memo`, {
    method: 'PUT',
    body: JSON.stringify({ memo }),
  })
}

export function getAdminNotices(signal?: AbortSignal, size = 200) {
  return adminRequest<PageResponse<NoticeApiRecord>>(`/api/notices?page=0&size=${size}&sort=createdAt,desc`, { signal })
}

export function getAdminNoticeDetail(noticeId: number, signal?: AbortSignal) {
  return adminRequest<NoticeApiRecord>(`/api/notices/${noticeId}`, { signal })
}

export function createNotice(input: { title: string; content: string }) {
  return adminRequest<NoticeApiRecord>('/api/notices', { method: 'POST', body: JSON.stringify(input) })
}

export function updateNotice(noticeId: number, input: { title: string; content: string }) {
  return adminRequest<NoticeApiRecord>(`/api/notices/${noticeId}`, { method: 'PUT', body: JSON.stringify(input) })
}

export function deleteNotice(noticeId: number) {
  return adminRequest<null>(`/api/notices/${noticeId}`, { method: 'DELETE' })
}



export interface ServiceSettingApiRecord {
  settingId: number
  maintenanceEnabled: boolean
  maintenanceDate: string
  startTime: string
  endTime: string
  timezone: string
  reason: string
  accessMode: string
  restrictedFeature: string
  noticeTitle: string
  noticeMessage: string
  recoveryMessage: string
  updatedBy: string
  updatedAt: string
}

export function getServiceSettingApi(signal?: AbortSignal) {
  return adminRequest<ServiceSettingApiRecord>('/api/admin/service-settings', { signal })
}

export function updateServiceSettingApi(input: Partial<ServiceSettingApiRecord>) {
  return adminRequest<ServiceSettingApiRecord>('/api/admin/service-settings', {
    method: 'PUT',
    body: JSON.stringify(input),
  })
}

export interface AuditLogApiRecord {
  id: number
  moduleCode: string
  moduleName: string
  actionType: string
  targetType: string
  targetId: string
  targetName: string
  before: string
  after: string
  summary: string
  operator: string
  operatorEmail: string
  ip: string
  client: string
  requestMethod: string
  requestPath: string
  result: string
  memo: string
  createdAt: string
}

export function getAuditLogListApi(params?: {
  startDate?: string
  endDate?: string
  moduleCode?: string
  actionType?: string
  result?: string
  operator?: string
  keyword?: string
  page?: number
  size?: number
}, signal?: AbortSignal) {
  const query = new URLSearchParams()
  if (params?.startDate) query.append('startDate', params.startDate)
  if (params?.endDate) query.append('endDate', params.endDate)
  if (params?.moduleCode) query.append('moduleCode', params.moduleCode)
  if (params?.actionType) query.append('actionType', params.actionType)
  if (params?.result) query.append('result', params.result)
  if (params?.operator) query.append('operator', params.operator)
  if (params?.keyword) query.append('keyword', params.keyword)
  query.append('page', String(params?.page ?? 0))
  query.append('size', String(params?.size ?? 50))
  query.append('sort', 'createdAt,desc')

  return adminRequest<PageResponse<AuditLogApiRecord>>(`/api/admin/audit-logs?${query.toString()}`, { signal })
}

export function createAuditLogApi(input: {
  moduleCode: string
  moduleName: string
  actionType: string
  targetType?: string
  targetId?: string
  targetName?: string
  before?: string
  after?: string
  summary?: string
  memo?: string
  relatedPath?: string
  requestMethod?: string
  requestPath?: string
  operator?: string
  operatorEmail?: string
}) {
  return adminRequest<AuditLogApiRecord>('/api/admin/audit-logs', {
    method: 'POST',
    body: JSON.stringify(input),
  }).catch((e) => {
    console.warn('감사로그 백엔드 전송 오류 (무시됨):', e)
    return null
  })
}

export interface HealthCheckResult {
  database: { status: string; responseTime: string }
  api: { status: string; responseTime: string }
  pushService: { status: string; successRate: string }
  uptime: string
  version: string
  startedAt: string
}

export function getHealthCheck(signal?: AbortSignal) {
  return adminRequest<HealthCheckResult>('/api/admin/health-check', { signal })
}

export interface MaintenanceScheduleRecord {
  id: number
  date: string
  startTime: string
  endTime: string
  memo: string
  status: string
  createdBy: string
  createdAt: string
}

export function getMaintenanceSchedules(signal?: AbortSignal) {
  return adminRequest<MaintenanceScheduleRecord[]>('/api/admin/maintenance-schedules', { signal })
}

export function createMaintenanceSchedule(input: { date: string; startTime: string; endTime: string; memo: string }) {
  return adminRequest<MaintenanceScheduleRecord>('/api/admin/maintenance-schedules', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updateMaintenanceSchedule(id: number, input: Partial<MaintenanceScheduleRecord>) {
  return adminRequest<MaintenanceScheduleRecord>(`/api/admin/maintenance-schedules/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  })
}

// ── 코칭 메시지 관리 API ──

export interface CoachingMessageApiRecord {
  coachingMessageId: string
  category: string
  message: string
  analysisResultId?: number | null
  fatigueScore?: number | null
  createdAt: string
  userEmail?: string
}

export function getAdminCoachingMessages(signal?: AbortSignal, page = 0, size = 100) {
  return adminRequest<PageResponse<CoachingMessageApiRecord>>(
    `/api/admin/coaching/messages?page=${page}&size=${size}&sort=createdAt,desc`,
    { signal }
  )
}

export function sendAdminManualCoaching(input: {
  userEmail: string
  category: string
  message: string
}) {
  return adminRequest<CoachingMessageApiRecord>('/api/admin/coaching/messages', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function getAdminCoachingStats(signal?: AbortSignal) {
  return adminRequest<{ totalCount: number }>('/api/admin/coaching/stats', { signal })
}

// ── 에러 및 장애 로그 관리 API ──

export interface ErrorLogApiRecord {
  errorId: number
  errorCode: string
  errorType: string
  message: string
  stackTrace?: string
  requestMethod: string
  requestPath: string
  requestIp: string
  userAgent?: string
  userEmail?: string
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'
  status: 'NEW' | 'INVESTIGATING' | 'RESOLVED'
  assignedTo?: string
  memo?: string
  resolvedAt?: string
  createdAt: string
}

export function getAdminErrorLogs(params?: {
  severity?: string
  status?: string
  page?: number
  size?: number
}, signal?: AbortSignal) {
  const query = new URLSearchParams()
  if (params?.severity && params.severity !== 'ALL') query.append('severity', params.severity)
  if (params?.status && params.status !== 'ALL') query.append('status', params.status)
  query.append('page', String(params?.page ?? 0))
  query.append('size', String(params?.size ?? 50))
  return adminRequest<PageResponse<ErrorLogApiRecord>>(`/api/admin/errors?${query.toString()}`, { signal })
}

export function getAdminErrorDetail(errorId: number, signal?: AbortSignal) {
  return adminRequest<ErrorLogApiRecord>(`/api/admin/errors/${errorId}`, { signal })
}

export function updateAdminErrorStatus(errorId: number, status: string) {
  return adminRequest<ErrorLogApiRecord>(`/api/admin/errors/${errorId}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  })
}

export function assignAdminError(errorId: number, assignedTo: string) {
  return adminRequest<ErrorLogApiRecord>(`/api/admin/errors/${errorId}/assign`, {
    method: 'PUT',
    body: JSON.stringify({ assignedTo }),
  })
}

export function updateAdminErrorMemo(errorId: number, memo: string) {
  return adminRequest<ErrorLogApiRecord>(`/api/admin/errors/${errorId}/memo`, {
    method: 'PUT',
    body: JSON.stringify({ memo }),
  })
}

export function getAdminErrorStats(signal?: AbortSignal) {
  return adminRequest<Record<string, any>>('/api/admin/errors/stats', { signal })
}
// ── 푸시 알림 관리 API ──

export interface PushNotificationApiRecord {
  pushId: number
  title: string
  body: string
  targetType: string
  targetValue?: string
  status: string
  sentCount?: number
  failedCount?: number
  scheduledAt?: string
  sentAt?: string
  createdBy: string
  createdAt: string
}

export interface PushSendRequestInput {
  title: string
  body: string
  targetType: 'ALL' | 'USER'
  targetValue?: string
  scheduledAt?: string
}

export function getAdminPushHistory(signal?: AbortSignal, page = 0, size = 50) {
  return adminRequest<PageResponse<PushNotificationApiRecord>>(
    `/api/admin/push?page=${page}&size=${size}`,
    { signal }
  )
}

export function sendAdminPush(input: PushSendRequestInput) {
  return adminRequest<PushNotificationApiRecord>('/api/admin/push', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}