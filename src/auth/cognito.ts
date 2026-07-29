import { Amplify } from 'aws-amplify'
import {
  confirmSignIn,
  fetchAuthSession,
  getCurrentUser,
  signIn,
  signOut,
} from 'aws-amplify/auth'

const userPoolId =
  import.meta.env.VITE_COGNITO_USER_POOL_ID ??
  import.meta.env.EXPO_PUBLIC_COGNITO_USER_POOL_ID
const userPoolClientId =
  import.meta.env.VITE_COGNITO_USER_POOL_CLIENT_ID ??
  import.meta.env.EXPO_PUBLIC_COGNITO_USER_POOL_CLIENT_ID

if (!userPoolId || !userPoolClientId) {
  throw new Error('Cognito 환경변수가 설정되지 않았습니다.')
}

Amplify.configure({
  Auth: {
    Cognito: {
      userPoolId,
      userPoolClientId,
      loginWith: { email: true },
    },
  },
})

export type AdminSignInStep = 'DONE' | 'NEW_PASSWORD_REQUIRED'

async function saveIdToken() {
  const session = await fetchAuthSession()
  const token = session.tokens?.idToken?.toString()

  if (!token) {
    throw new Error('로그인 토큰을 발급받지 못했습니다.')
  }

  localStorage.setItem('adminAccessToken', token)
}

export async function beginAdminSignIn(
  email: string,
  password: string,
): Promise<AdminSignInStep> {
  // 기존 세션이 남아있으면 먼저 로그아웃
  try {
    await signOut()
  } catch {
    // 세션이 없어도 무시
  }
  localStorage.removeItem('adminAccessToken')

  const result = await signIn({ username: email.trim(), password })

  if (result.nextStep.signInStep === 'DONE') {
    await saveIdToken()
    return 'DONE'
  }

  if (
    result.nextStep.signInStep ===
    'CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED'
  ) {
    return 'NEW_PASSWORD_REQUIRED'
  }

  throw new Error(`지원하지 않는 추가 인증 단계입니다: ${result.nextStep.signInStep}`)
}

export async function completeAdminNewPassword(newPassword: string) {
  const result = await confirmSignIn({ challengeResponse: newPassword })

  if (!result.isSignedIn) {
    throw new Error(`로그인이 완료되지 않았습니다: ${result.nextStep.signInStep}`)
  }

  await saveIdToken()
}

export async function restoreAdminSession() {
  try {
    await getCurrentUser()
    await saveIdToken()
    return true
  } catch {
    localStorage.removeItem('adminAccessToken')
    return false
  }
}

export async function endAdminSession() {
  localStorage.removeItem('adminAccessToken')
  await signOut()
}
