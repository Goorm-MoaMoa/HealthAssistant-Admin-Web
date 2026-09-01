export const menuPermissionMap: Record<string, string[]> = {
  '/admin/dashboard': ['DASHBOARD_READ', '대시보드 조회'],
  '/admin/inquiries': ['INQUIRY_MANAGE', '문의/신고 관리'],
  '/admin/errors': ['ERROR_LOG_MANAGE', '로그 관리', '오류 로그'],
  '/admin/notices': ['NOTICE_MANAGE', '공지사항 관리'],
  '/admin/users': ['USER_MANAGE', '사용자 관리'],
  '/admin/accounts': ['ADMIN_ACCOUNT_MANAGE', '관리자 계정 및 권한'],
  '/admin/coaching': ['COACHING_MANAGE', '코칭 콘텐츠 관리'],
  '/admin/push': ['PUSH_MANAGE', '푸시알림 관리'],
  '/admin/service-settings': ['SERVICE_SETTING', '시스템 관리', '서비스 설정'],
  '/admin/history': ['AUDIT_LOG_READ', '작업 이력 조회', '이력'],
}
