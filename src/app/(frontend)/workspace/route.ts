import { getPayload } from 'payload'
import config from '@payload-config'
import { auth } from '@/lib/app-auth'
import { projectSchema } from '@/lib/typeface'
import { z } from 'zod'

const credentials = {
  email: z.email().max(254).toLowerCase(),
  password: z.string().min(8).max(128),
}
const profile = { name: z.string().trim().min(1).max(80), studio: z.string().trim().max(100) }
const account = z.string().min(1)
const input = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('signup'), ...credentials, ...profile }),
  z.strictObject({ action: z.literal('login'), ...credentials }),
  z.strictObject({ action: z.literal('logout') }),
  z.strictObject({ action: z.literal('refresh') }),
  z.strictObject({ action: z.literal('profile'), account, ...profile }),
  z.strictObject({ action: z.literal('save'), account, project: projectSchema }),
  z.strictObject({ action: z.literal('delete'), account, id: z.uuid() }),
])
function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
}
const error = (message: string, status = 400) => reply({ error: message }, status)
export async function GET() {
  try {
    const session = await auth.current()
    if (!session) return reply({ user: null, projects: [] })
    const { payload, user } = session
    const { docs } = await payload.find({
      collection: 'typefaces',
      user,
      overrideAccess: false,
      depth: 0,
      pagination: false,
      where: { owner: { equals: user.id } },
      sort: '-updatedAt',
      select: { design: true },
    })
    return reply({
      user: { id: user.id, name: user.name, email: user.email, studio: user.studio ?? '' },
      projects: docs.map((d) => projectSchema.parse(d.design)),
    })
  } catch {
    return error('Could not load your workspace. Please retry.', 503)
  }
}
export async function POST(request: Request) {
  if (
    request.headers.get('x-puffin') !== 'studio' ||
    request.headers.get('content-type') !== 'application/json'
  )
    return error('Invalid request.', 403)
  const parsed = input.safeParse(await request.json().catch(() => null))
  if (!parsed.success)
    return error('Check your input and try again. ' + parsed.error.issues[0].message)
  const body = parsed.data
  try {
    if (body.action === 'logout') {
      await auth.logout()
      return reply({ ok: true })
    }
    if (body.action === 'refresh') return reply({ ok: await auth.refresh() })
    if (body.action === 'signup' || body.action === 'login') {
      const { email, password } = body
      if (body.action === 'signup') {
        const payload = await getPayload({ config })
        await payload.create({
          collection: 'users',
          data: { email, password, name: body.name, studio: body.studio },
          context: { signup: true },
          overrideAccess: false,
        })
      }
      await auth.login(email, password)
      return reply({ ok: true })
    }
    const session = await auth.current()
    if (!session || session.user.id !== body.account)
      return error('Your session changed. Sign in again to continue.', 401)
    const { payload, user } = session
    if (body.action === 'profile') {
      await payload.update({
        collection: 'users',
        id: user.id,
        user,
        overrideAccess: false,
        data: { name: body.name, studio: body.studio },
      })
      return reply({ ok: true })
    }
    const options = { collection: 'typefaces', overrideAccess: false, user, depth: 0 } as const
    const key = `${user.id}:${body.action === 'save' ? body.project.id : body.id}`
    const {
      docs: [doc],
    } = await payload.find({
      ...options,
      where: { and: [{ owner: { equals: user.id } }, { key: { equals: key } }] },
      limit: 1,
      select: { key: true },
    })
    if (body.action === 'delete') {
      if (doc) await payload.delete({ ...options, id: doc.id })
    } else if (doc) {
      await payload.update({ ...options, id: doc.id, data: { design: body.project } })
    } else {
      await payload.create({
        ...options,
        data: { key, name: body.project.name, owner: user.id, design: body.project },
      })
    }
    return reply({ ok: true })
  } catch {
    if (body.action === 'login')
      return error('Unable to log in. Check your email and password or try again later.', 401)
    if (body.action === 'signup')
      return error('Could not create your account. Check your details or try logging in.')
    return error('Could not complete this request. Please retry.', 503)
  }
}
