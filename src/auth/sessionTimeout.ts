import { useEffect, useState, useCallback, useRef } from 'react'

const TIMEOUT_STORAGE_KEY = 'adminSessionTimeoutMinutes'
export const SESSION_TIMEOUT_EVENT = 'adminSessionTimeoutConfigChanged'
const DEFAULT_TIMEOUT_MINUTES = 30
const WARNING_BEFORE_SECONDS = 60

export function getSessionTimeoutMinutes(): number {
  if (typeof window === 'undefined') return DEFAULT_TIMEOUT_MINUTES
  const stored = localStorage.getItem(TIMEOUT_STORAGE_KEY)
  const parsed = stored ? parseInt(stored, 10) : NaN
  return !isNaN(parsed) && parsed > 0 ? parsed : DEFAULT_TIMEOUT_MINUTES
}

export function setSessionTimeoutMinutes(minutes: number) {
  if (typeof window === 'undefined') return
  localStorage.setItem(TIMEOUT_STORAGE_KEY, String(minutes))
  window.dispatchEvent(new CustomEvent(SESSION_TIMEOUT_EVENT, { detail: minutes }))
}

export function useSessionTimeout(isLoggedIn: boolean, onLogout: () => void) {
  const [timeoutMinutes, setTimeoutMinutes] = useState(getSessionTimeoutMinutes)
  const [showWarningModal, setShowWarningModal] = useState(false)
  const [remainingSeconds, setRemainingSeconds] = useState(WARNING_BEFORE_SECONDS)

  const lastActivityRef = useRef<number>(Date.now())
  const lastThrottleRef = useRef<number>(0)

  // 설정 변경 이벤트 감지
  useEffect(() => {
    function handleConfigChange() {
      setTimeoutMinutes(getSessionTimeoutMinutes())
      lastActivityRef.current = Date.now()
    }
    window.addEventListener(SESSION_TIMEOUT_EVENT, handleConfigChange)
    return () => window.removeEventListener(SESSION_TIMEOUT_EVENT, handleConfigChange)
  }, [])

  // 활동 감지 핸들러 (2초 쓰로틀링)
  const recordActivity = useCallback(() => {
    const now = Date.now()
    if (now - lastThrottleRef.current > 2000) {
      lastActivityRef.current = now
      lastThrottleRef.current = now
    }
  }, [])

  // 세션 연장 함수
  const extendSession = useCallback(() => {
    lastActivityRef.current = Date.now()
    setShowWarningModal(false)
    setRemainingSeconds(WARNING_BEFORE_SECONDS)
  }, [])

  // 사용자 인터랙션 이벤트 리스너 등록
  useEffect(() => {
    if (!isLoggedIn) {
      setShowWarningModal(false)
      return
    }

    lastActivityRef.current = Date.now()

    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart']
    const onUserActivity = () => {
      // 경고 모달이 떠 있을 때는 마우스 움직임만으로 자동 연장되지 않고 명시적 [세션 연장] 버튼 클릭을 유도
      if (!showWarningModal) {
        recordActivity()
      }
    }

    events.forEach((ev) => window.addEventListener(ev, onUserActivity, { passive: true }))
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, onUserActivity))
    }
  }, [isLoggedIn, recordActivity, showWarningModal])

  // 1초 단위 세션 만료 및 경고 체크
  useEffect(() => {
    if (!isLoggedIn) return

    const interval = setInterval(() => {
      const now = Date.now()
      const totalTimeoutMs = timeoutMinutes * 60 * 1000
      const idleMs = now - lastActivityRef.current
      const remainingMs = totalTimeoutMs - idleMs

      if (remainingMs <= 0) {
        // 세션 만료!
        clearInterval(interval)
        setShowWarningModal(false)
        alert(`${timeoutMinutes}분 동안 활동이 없어 보안을 위해 세션이 만료되었습니다. 다시 로그인해 주세요.`)
        onLogout()
      } else if (remainingMs <= WARNING_BEFORE_SECONDS * 1000) {
        // 만료 60초 전 경고 모달 표시
        setShowWarningModal(true)
        setRemainingSeconds(Math.max(1, Math.ceil(remainingMs / 1000)))
      } else {
        setShowWarningModal(false)
      }
    }, 1000)

    return () => clearInterval(interval)
  }, [isLoggedIn, timeoutMinutes, onLogout])

  return {
    timeoutMinutes,
    showWarningModal,
    remainingSeconds,
    extendSession,
  }
}