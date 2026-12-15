import 'server-only'
import { cookies } from 'next/headers'
import { createPayloadRequest, getPayload, logoutOperation, refreshOperation } from 'payload'
import config from '@payload-config'

const cookie = 'app-session'
const options = {
  path: '/',
  httpOnly: true,
  secure: true,
  sameSite: 'none',
  partitioned: true,
} as const
export function createAppAuth(collection: 'users') {
  async function set(token: string, exp: number) {
    ;(await cookies()).set(cookie, token, { ...options, expires: new Date(exp * 1000) })
  }
  async function current() {
    const token = (await cookies()).get(cookie)?.value
    if (!token) return null
    const payload = await getPayload({ config })
    const headers = new Headers({ Authorization: `JWT ${token}` })
    const { user } = await payload.auth({ headers })
    if (user?.collection !== collection) return null
    return { user, payload, headers }
  }
  async function login(email: string, password: string) {
    const payload = await getPayload({ config })
    const { token, exp } = await payload.login({
      collection,
      data: { email, password },
      overrideAccess: false,
    })
    if (!token || !exp) throw new Error('Login failed')
    await set(token, exp)
  }
  async function refresh() {
    const session = await current()
    if (!session) return false
    const { user, payload, headers } = session
    const req = await createPayloadRequest({ payload, user, req: { headers } })
    const result = await refreshOperation({ collection: payload.collections[collection], req })
    await set(result.refreshedToken, result.exp)
    return true
  }
  async function logout() {
    try {
      const session = await current()
      if (session) {
        const { user, payload, headers } = session
        const req = await createPayloadRequest({ payload, user, req: { headers } })
        await logoutOperation({ collection: payload.collections[collection], req })
      }
    } finally {
      ;(await cookies()).set(cookie, '', { ...options, maxAge: 0 })
    }
  }
  return { login, current, refresh, logout }
}
export const auth = createAppAuth('users')
