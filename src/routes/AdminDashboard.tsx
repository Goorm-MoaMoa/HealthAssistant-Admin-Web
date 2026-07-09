const metrics = [
  { label: '처리 대기 문의', value: '12' },
  { label: '오류 로그', value: '3' },
  { label: '전체 사용자', value: '1,284' },
]

const activities = [
  {
    time: '2025-05-20 14:32',
    title: '문의 항목 확인 후 처리 완료',
  },
  {
    time: '2025-05-20 14:20',
    title: '오류 로그 #1008 확인',
  },
  {
    time: '2025-05-20 13:44',
    title: '공지사항 등록',
  },
]

export function AdminDashboard() {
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
        <h2>최근 작업 이력</h2>
        <ul>
          {activities.map((activity) => (
            <li key={`${activity.time}-${activity.title}`}>
              <span>{activity.time}</span>
              <strong>{activity.title}</strong>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
