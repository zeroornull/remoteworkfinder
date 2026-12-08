import { fail, redirect } from '@sveltejs/kit'
import { attemptLogin } from '#lib/server/admin-auth.ts'
import { openDb } from '#lib/server/db/client.ts'

export const actions = {
  default: async ({ request, cookies }: { request: Request, cookies: Parameters<typeof attemptLogin>[2] }) => {
    const form = await request.formData()
    const field = form.get('password')
    const password = typeof field === 'string' ? field : ''
    const result = attemptLogin(openDb(), password, cookies)
    if (!result.ok) return fail(401, { message: result.message })
    redirect(303, '/admin')
  },
}
