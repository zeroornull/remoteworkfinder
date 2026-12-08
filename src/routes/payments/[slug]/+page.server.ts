import { error } from '@sveltejs/kit'
import { paymentBySlug } from '#lib/guides/content.ts'

export function load({ params }: { params: { slug: string } }) {
  const payment = paymentBySlug(params.slug)
  if (!payment) error(404, '没有这个收款工具')
  return { payment }
}
