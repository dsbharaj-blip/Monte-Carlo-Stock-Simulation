import { NextResponse } from 'next/server'
import { z } from 'zod'

export const revalidate = 86400
const vendorSchema = z.object({ 'Time Series (Daily)': z.record(z.string(), z.record(z.string(), z.unknown())).optional(), Note: z.string().optional(), Information: z.string().optional(), 'Error Message': z.string().optional() })
const closeSchema = z.object({ '4. close': z.string(), '5. adjusted close': z.string().optional() })

export async function GET(request: Request) {
  const key = process.env.ALPHAVANTAGE_API_KEY
  const url = new URL(request.url)
  const symbol = url.searchParams.get('symbol')?.trim().toUpperCase()
  if (!symbol) return NextResponse.json({ available: Boolean(key) })
  if (!/^[A-Z0-9.^_-]{1,12}$/.test(symbol)) return NextResponse.json({ error: 'Enter a valid ticker symbol.' }, { status: 400 })
  if (!key) return NextResponse.json({ error: 'Ticker lookup is not enabled. Add an API key to enable ticker lookup.' }, { status: 503 })
  try {
    const vendorUrl = new URL('https://www.alphavantage.co/query')
    vendorUrl.searchParams.set('function', 'TIME_SERIES_DAILY')
    vendorUrl.searchParams.set('symbol', symbol)
    vendorUrl.searchParams.set('outputsize', 'full')
    vendorUrl.searchParams.set('apikey', key)
    const response = await fetch(vendorUrl, { next: { revalidate: 86400 } })
    if (!response.ok) return NextResponse.json({ error: 'The market data provider is temporarily unavailable.' }, { status: 502 })
    const parsed = vendorSchema.safeParse(await response.json())
    if (!parsed.success) return NextResponse.json({ error: 'The market data provider returned an unexpected response.' }, { status: 502 })
    const payload = parsed.data
    if (payload.Note || payload.Information) return NextResponse.json({ error: 'The provider rate limit was reached. Please try again later.' }, { status: 429 })
    if (payload['Error Message']) return NextResponse.json({ error: `No market data found for ${symbol}. Check the ticker and try again.` }, { status: 404 })
    const series = payload['Time Series (Daily)']
    if (!series || Object.keys(series).length === 0) return NextResponse.json({ error: `No daily prices were returned for ${symbol}.` }, { status: 404 })
    const rows = Object.entries(series).map(([date, raw]) => {
      const close = closeSchema.safeParse(raw)
      return { date, close: Number(close.success ? close.data['5. adjusted close'] ?? close.data['4. close'] : NaN) }
    })
    const validRows = rows.filter(row => /^\d{4}-\d{2}-\d{2}$/.test(row.date) && Number.isFinite(row.close) && row.close > 0).sort((a, b) => a.date.localeCompare(b.date))
    if (validRows.length < 60) return NextResponse.json({ error: 'The provider returned fewer than 60 valid observations.' }, { status: 422 })
    return NextResponse.json({ symbol, points: validRows }, { headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=3600' } })
  } catch {
    return NextResponse.json({ error: 'Could not reach the market data provider. Please retry.' }, { status: 502 })
  }
}
