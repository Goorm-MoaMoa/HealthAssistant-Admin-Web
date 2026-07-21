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

  const metrics = [
    { label: '전체 사용자', value: statistics?.totalUsers.toLocaleString() ?? '-' },
    { label: '활성 사용자', value: statistics?.activeUsers.toLocaleString() ?? '-' },
    { label: '오늘 건강 분석', value: statistics?.todayAnalysisResults.toLocaleString() ?? '-' },
  ]

  return (
    <>
      <div className="metric-grid">
        {metrics.map((metric) => (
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
