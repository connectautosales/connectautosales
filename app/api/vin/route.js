import { NextResponse } from 'next/server'
import { decodeVin, isValidVin } from '@/lib/vin'

// Lets the trade-in form show "2020 Honda Accord EX" as soon as a VIN is
// typed. The browser can't call NHTSA directly because of the site's CSP.
export async function GET(req) {
  const vin = (new URL(req.url).searchParams.get('vin') || '').trim().toUpperCase()
  if (!isValidVin(vin)) return NextResponse.json({ error: 'Invalid VIN' }, { status: 400 })
  const car = await decodeVin(vin)
  if (!car) return NextResponse.json({ error: 'Could not decode this VIN' }, { status: 404 })
  return NextResponse.json(car, { headers: { 'Cache-Control': 'public, max-age=86400' } })
}
