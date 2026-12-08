import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyPay, convertAmount, priceFromText } from '../src/lib/crawl/pay.ts'

const usd = { USD: { rate: 6.66266906522753, date: '2026-12-07' } }
const eur = { EUR: { rate: 7.209285559801024, date: '2026-12-07' } }

test('hourly and annual amounts match the saved two-decimal conversion', () => {
  assert.equal(convertAmount(27.6, 'USD', usd, '2026-12-07').amount, 183.89)
  assert.equal(convertAmount(47000, 'EUR', eur, '2026-12-07').amount, 338836.42)
  assert.equal(convertAmount(65000, 'EUR', eur, '2026-12-07').amount, 468603.56)
})

test('rates older than seven days, future rates, and a bare dollar sign stay unconverted', () => {
  const stale = convertAmount(27.6, 'USD', { USD: { rate: usd.USD.rate, date: '2026-11-29' } }, '2026-12-07')
  assert.equal(stale.converted, false)
  assert.equal(stale.reason, 'stale-rate')
  assert.equal(stale.amount, 27.6)
  const week = convertAmount(27.6, 'USD', { USD: { rate: usd.USD.rate, date: '2026-11-30' } }, '2026-12-07')
  assert.equal(week.converted, true)
  assert.equal(week.amount, 183.89)
  assert.equal(convertAmount(27.6, 'USD', { USD: { rate: usd.USD.rate, date: '2026-12-08' } }, '2026-12-07').reason, 'stale-rate')
  assert.equal(convertAmount(27.6, '$', usd, '2026-12-07').reason, 'no-currency')
  assert.equal(convertAmount(100, 'CNY', null, '2026-12-07').amount, 100)
})

test('a pay range converts both ends or neither', () => {
  const pay = applyPay({ min: 47000, max: 65000, currency: 'EUR', period: 'year' }, eur, '2026-12-07')
  assert.deepEqual({ min: pay.min, max: pay.max, currency: pay.currency, converted: pay.converted }, {
    min: 338836.42, max: 468603.56, currency: 'CNY', converted: true,
  })
})

test('domestic text needs a currency word', () => {
  assert.deepEqual(priceFromText('[远程/香港] 薪水 5000-10000USD/月'), {
    min: 5000, max: 10000, currency: 'USD', period: 'month',
  })
  assert.equal(priceFromText('预算 $500'), null)
  assert.equal(priceFromText('面议'), null)
})

test('fullwidth ranges, day rates, and a missing minimum still convert', () => {
  assert.deepEqual(priceFromText('700～900元/天'), {
    min: 700, max: 900, currency: 'CNY', period: 'day',
  })
  assert.equal(priceFromText('日薪 500元，预计3个月').period, 'day')
  const pay = applyPay({ min: null, max: 10, currency: 'USD' }, usd, '2026-12-07')
  assert.equal(pay.min, null)
  assert.equal(pay.max, 66.63)
  assert.equal(pay.converted, true)
  assert.equal(pay.currency, 'CNY')
  assert.equal(pay.originalMin, null)
  assert.equal(pay.originalMax, 10)
  assert.equal(pay.rate, usd.USD.rate)
  assert.equal(pay.rateDate, '2026-12-07')
})
