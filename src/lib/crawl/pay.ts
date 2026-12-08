// @ts-nocheck
import { daysBetween } from './text.ts'

/**
 * Job-detail precision: half-up to 2 decimals (27.6 USD → ¥183.89).
 * The gig page rounds amounts ≥ ¥10 to integers; this catalog does not.
 * A rate is stale when its own date is more than 7 days from today, or in the future.
 */
export function convertAmount(amount, currency, rates, today) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return { amount: null, currency: currency || null, converted: false, reason: 'no-amount' }
  }
  if (!currency || currency === '$') {
    return { amount, currency: currency || null, converted: false, reason: 'no-currency' }
  }
  if (currency === 'CNY') {
    return { amount, currency: 'CNY', converted: false, reason: null }
  }
  const row = rates && rates[currency]
  if (!row || typeof row.rate !== 'number' || !Number.isFinite(row.rate) || row.rate <= 0 || !row.date) {
    return { amount, currency, converted: false, reason: 'no-rate' }
  }
  const age = daysBetween(row.date, today)
  if (!Number.isFinite(age) || age < 0 || age > 7) {
    return { amount, currency, converted: false, reason: 'stale-rate' }
  }
  return {
    amount: Math.round(amount * row.rate * 100) / 100,
    currency: 'CNY',
    converted: true,
    rate: row.rate,
    rateDate: row.date,
    originalAmount: amount,
    originalCurrency: currency,
    reason: null,
  }
}

export function applyPay(pay, rates, today) {
  if (!pay || (pay.min == null && pay.max == null)) return null
  const min = pay.min == null ? null : convertAmount(pay.min, pay.currency, rates, today)
  const max = pay.max == null ? null : convertAmount(pay.max, pay.currency, rates, today)
  const converted = (min == null || min.converted) && (max == null || max.converted)
  const rated = min && min.converted ? min : max && max.converted ? max : null
  const reason = converted ? null : (min && !min.converted ? min.reason : max.reason)
  return {
    min: converted && min ? min.amount : (pay.min ?? null),
    max: converted && max ? max.amount : (pay.max ?? null),
    currency: converted ? 'CNY' : (pay.currency || null),
    period: pay.period || null,
    converted,
    originalMin: pay.min ?? null,
    originalMax: pay.max ?? null,
    originalCurrency: pay.currency || null,
    rate: converted && rated ? (rated.rate ?? null) : null,
    rateDate: converted && rated ? (rated.rateDate ?? null) : null,
    reason,
  }
}

const CURRENCY = { USD: 'USD', USDT: 'USD', '美元': 'USD', 'US$': 'USD', CNY: 'CNY', RMB: 'CNY', '元': 'CNY', EUR: 'EUR', '欧元': 'EUR' }

function numberOf(value) {
  const n = Number(String(value).replace(/,/g, ''))
  return Number.isFinite(n) ? n : null
}

function periodOf(text) {
  if (/小时|\/\s*hour|\bhourly\b/i.test(text)) return 'hour'
  if (/日薪|\/\s*天|\bper day\b|\bdaily\b/i.test(text)) return 'day'
  if (/年薪|每年|\/\s*年|\bper year\b|\byearly\b|\bannually\b/i.test(text)) return 'year'
  if (/月薪|\/\s*月|\/\s*month|\bmonthly\b|月/i.test(text)) return 'month'
  return null
}

/** Pull a pay range only when a currency word is present. A bare "$" is not a currency. */
export function priceFromText(text) {
  if (!text) return null
  const range = /(\d[\d,]*(?:\.\d+)?)\s*[~～〜到至-]\s*(\d[\d,]*(?:\.\d+)?)\s*(USD|USDT|US\$|CNY|RMB|EUR|元|美元|欧元)/i.exec(text)
  if (range) {
    return {
      min: numberOf(range[1]),
      max: numberOf(range[2]),
      currency: CURRENCY[range[3].toUpperCase()] || CURRENCY[range[3]] || null,
      period: periodOf(text),
    }
  }
  const one = /(\d[\d,]*(?:\.\d+)?)\s*(USD|USDT|US\$|CNY|RMB|EUR|元|美元|欧元)/i.exec(text)
  if (!one) return null
  return {
    min: numberOf(one[1]),
    max: null,
    currency: CURRENCY[one[2].toUpperCase()] || CURRENCY[one[2]] || null,
    period: periodOf(text),
  }
}
