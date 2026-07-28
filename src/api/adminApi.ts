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
}

export interface AdminStatistics {
  totalUsers: number
  activeUsers: number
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
  roles: string[]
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
  comments: InquiryCommentApiRecord[]
}

function requestHeaders(hasBody = false): HeadersInit {
  const headers: Record<string, string> = {}
  const token = localStorage.getItem('adminAccessToken')

  if (hasBody) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  return headers
}

async function adminRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      ...requestHeaders(init.body !== undefined),
      ...init.headers,
    },
  })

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

export function createAdminUser(input: { email: string; password: string; name: string; roles: string[] }) {
  return adminRequest<AdminApiUser>('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify(input),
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
