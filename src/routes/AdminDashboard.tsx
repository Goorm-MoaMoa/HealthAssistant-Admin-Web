import { useEffect, useState } from 'react'
import { getAdminStatistics, type AdminStatistics } from '../api/adminApi'

export function AdminDashboard() {
  const [statistics, setStatistics] = useState<AdminStatistics | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    getAdminStatistics(controller.signal)
      .then((data) => {
        setStatistics(data)
        setLoadError(null)
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setStatistics(null)
        setLoadError('대시보드 통계를 불러오지 못했습니다. 백엔드 서버를 확인해 주세요.')
      })

    return () => controller.abort()
  }, [])

  const userMetrics = [
    { label: '일반 사용자', value: statistics?.totalNormalUsers?.toLocaleString() ?? '-' },
    { label: '활성 사용자', value: statistics?.activeNormalUsers?.toLocaleString() ?? '-' },
    { label: '오늘 건강 분석', value: statistics?.todayAnalysisResults?.toLocaleString() ?? '-' },
  ]

  const adminMetrics = [
    { label: '전체 관리자', value: statistics?.totalAdmins?.toLocaleString() ?? '-' },
    { label: '활성 관리자', value: statistics?.activeAdmins?.toLocaleString() ?? '-' },
  ]

  return (
    <>
      <h2 style={{ marginBottom: '0.5rem', fontSize: '1rem', color: '#666' }}>사용자 현황</h2>
      <div className="metric-grid">
        {userMetrics.map((metric) => (
          <article key={metric.label}>
            <span>{metric.label}</span>
            <strong>{metric.value}</strong>
          </article>
        ))}
      </div>

      <h2 style={{ marginTop: '1.5rem', marginBottom: '0.5rem', fontSize: '1rem', color: '#666' }}>관리자 현황</h2>
      <div className="metric-grid">
        {adminMetrics.map((metric) => (
          <article key={metric.label}>
            <span>{metric.label}</span>
            <strong>{metric.value}</strong>
          </article>
        ))}
      </div>

      <section className="activity-panel">
        <h2>분석·코칭 현황</h2>
        {loadError ? (
          <p className="empty-state">{loadError}</p>
        ) : (
          <ul>
            <li><span>누적 건강 분석</span><strong>{statistics?.totalAnalysisResults.toLocaleString() ?? '-'}</strong></li>
            <li><span>누적 코칭 메시지</span><strong>{statistics?.totalCoachingMessages.toLocaleString() ?? '-'}</strong></li>
          </ul>
        )}
      </section>
    </>
  )
}
