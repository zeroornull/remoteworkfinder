import { fail, redirect } from '@sveltejs/kit'
import { saveAdminPassword } from '#lib/server/admin-auth.ts'
import { openDb } from '#lib/server/db/client.ts'

export const actions = {
  default: async ({ request }: { request: Request }) => {
    const form = await request.formData()
    const field = form.get('password')
    const password = typeof field === 'string' ? field : ''
    const result = saveAdminPassword(openDb(), password)
    if (result.ok) redirect(303, '/')
    if (result.reason === 'short') return fail(400, { message: '密码至少 8 位' })
    return { ignored: true }
  },
}
