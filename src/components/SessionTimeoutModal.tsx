interface SessionTimeoutModalProps {
  remainingSeconds: number
  onExtend: () => void
  onLogout: () => void
}

export function SessionTimeoutModal({
  remainingSeconds,
  onExtend,
  onLogout,
}: SessionTimeoutModalProps) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 99999,
        backdropFilter: 'blur(3px)',
      }}
    >
      <div
        style={{
          background: '#fff',
          borderRadius: '16px',
          padding: '32px 28px',
          maxWidth: '440px',
          width: '90%',
          textAlign: 'center',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          border: '1px solid #fed7aa',
        }}
      >
        <div style={{ fontSize: '48px', marginBottom: '10px' }}>⏳</div>
        <h3 style={{ margin: '0 0 10px', fontSize: '20px', fontWeight: 800, color: '#111827' }}>
          세션 만료 안내
        </h3>
        <p style={{ color: '#4b5563', fontSize: '14px', lineHeight: '1.6', margin: '0 0 20px' }}>
          보안 규정(ISMS-P)에 따라 일정 시간 동안 비활동 상태가 지속되어<br />
          <strong style={{ color: '#ea580c', fontSize: '20px', fontWeight: 900 }}>
            {remainingSeconds}초 후
          </strong>{' '}
          자동으로 로그아웃됩니다.
        </p>
        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
          <button
            type="button"
            onClick={onLogout}
            style={{
              padding: '10px 18px',
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              background: '#f9fafb',
              color: '#374151',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            지금 로그아웃
          </button>
          <button
            type="button"
            onClick={onExtend}
            style={{
              padding: '10px 24px',
              border: 'none',
              borderRadius: '8px',
              background: '#1f2937',
              color: '#fff',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
            }}
          >
            세션 연장하기
          </button>
        </div>
      </div>
    </div>
  )
}
