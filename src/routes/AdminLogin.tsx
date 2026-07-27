import { useState } from 'react'
import type { FormEvent } from 'react'
import {
  beginAdminSignIn,
  completeAdminNewPassword,
} from '../auth/cognito'
import { getCurrentAdmin } from '../api/adminApi'

type AdminLoginProps = {
  onLoginSuccess: () => void
}

type LoginStatus = 'idle' | 'loading' | 'error'

function loginErrorMessage(error: unknown) {
  if (!(error instanceof Error)) return '로그인에 실패했습니다.'

  if (error.name === 'NotAuthorizedException') {
    return '이메일 또는 비밀번호가 올바르지 않습니다.'
  }
  if (error.name === 'UserNotFoundException') {
    return '등록되지 않은 관리자 계정입니다.'
  }
  if (error.message.includes('403')) {
    return '관리자 권한이 없는 계정입니다.'
  }

  return error.message
}

export function AdminLogin({ onLoginSuccess }: AdminLoginProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [requiresNewPassword, setRequiresNewPassword] = useState(false)
  const [status, setStatus] = useState<LoginStatus>('idle')
  const [message, setMessage] = useState('')

  async function verifyAndFinish() {
    await getCurrentAdmin()
    onLoginSuccess()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setStatus('loading')
    setMessage('')

    try {
      if (requiresNewPassword) {
        await completeAdminNewPassword(newPassword)
        await verifyAndFinish()
        return
      }

      const nextStep = await beginAdminSignIn(email, password)
      if (nextStep === 'NEW_PASSWORD_REQUIRED') {
        setRequiresNewPassword(true)
        setStatus('idle')
        setMessage('최초 로그인입니다. 사용할 새 비밀번호를 설정해 주세요.')
        return
      }

      await verifyAndFinish()
    } catch (error) {
      localStorage.removeItem('adminAccessToken')
      setStatus('error')
      setMessage(loginErrorMessage(error))
    }
  }

  return (
    <main className="login-page">
      <section className="login-panel" aria-labelledby="login-title">
        <div className="login-brand">
          <span className="brand-mark" aria-hidden="true">H</span>
          <p>헬스케어 코칭 관리자</p>
        </div>

        <div className="login-heading">
          <h1 id="login-title">관리자 로그인</h1>
          <p>Cognito에 등록된 관리자 계정으로 로그인합니다.</p>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          {!requiresNewPassword ? (
            <>
              <label>
                <span>이메일</span>
                <input
                  autoComplete="username"
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="admin@example.com"
                  type="email"
                  value={email}
                />
              </label>

              <label>
                <span>비밀번호</span>
                <input
                  autoComplete="current-password"
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="비밀번호를 입력하세요"
                  type="password"
                  value={password}
                />
              </label>
            </>
          ) : (
            <label>
              <span>새 비밀번호</span>
              <input
                autoComplete="new-password"
                onChange={(event) => setNewPassword(event.target.value)}
                placeholder="8자 이상 입력하세요"
                type="password"
                value={newPassword}
              />
            </label>
          )}

          <p className={message ? 'form-message visible' : 'form-message'}>
            {message || ' '}
          </p>

          <button
            disabled={
              status === 'loading' ||
              (requiresNewPassword
                ? newPassword.length < 8
                : !email.trim() || password.length < 8)
            }
            type="submit"
          >
            {status === 'loading'
              ? '확인 중...'
              : requiresNewPassword
                ? '새 비밀번호 설정'
                : '로그인'}
          </button>
        </form>
      </section>
    </main>
  )
}
