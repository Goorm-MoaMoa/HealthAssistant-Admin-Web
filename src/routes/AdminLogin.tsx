import { useState } from 'react'
import type { FormEvent } from 'react'

type AdminLoginProps = {
  onLoginSuccess: () => void
}

type LoginStatus = 'idle' | 'error'

export function AdminLogin({ onLoginSuccess }: AdminLoginProps) {
  const [adminId, setAdminId] = useState('')
  const [password, setPassword] = useState('')
  const [status, setStatus] = useState<LoginStatus>('idle')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (adminId.trim() === 'admin' && password === 'admin1234') {
      onLoginSuccess()
      return
    }

    setStatus('error')
  }

  return (
    <main className="login-page">
      <section className="login-panel" aria-labelledby="login-title">
        <div className="login-brand">
          <span className="brand-mark" aria-hidden="true">
            H
          </span>
          <p>헬스케어 코칭 관리자</p>
        </div>

        <div className="login-heading">
          <h1 id="login-title">관리자 로그인</h1>
          <p>관리자 접속 후 로그인합니다.</p>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          <label>
            <span>아이디</span>
            <input
              autoComplete="username"
              onChange={(event) => setAdminId(event.target.value)}
              placeholder="admin"
              type="text"
              value={adminId}
            />
          </label>

          <label>
            <span>비밀번호</span>
            <input
              autoComplete="current-password"
              onChange={(event) => setPassword(event.target.value)}
              placeholder="admin1234"
              type="password"
              value={password}
            />
          </label>

          <p className={status === 'error' ? 'form-message visible' : 'form-message'}>
            관리자 계정 정보를 다시 확인해주세요.
          </p>

          <button type="submit">로그인</button>
        </form>
      </section>
    </main>
  )
}
