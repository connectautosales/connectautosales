import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { buildWeeklyReport } from '@/lib/weeklyReport'
import { sendMail } from '@/lib/mailer'

export const dynamic = 'force-dynamic'

// GET: preview this week's report email in the browser (admins only).
export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { html } = await buildWeeklyReport()
  return new NextResponse(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
}

// POST { to }: send a test copy to one address (admins only).
export async function POST(request) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { to } = await request.json().catch(() => ({}))
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 })
  }
  const { subject, html } = await buildWeeklyReport()
  await sendMail({ to, subject: `[Test] ${subject}`, html })
  return NextResponse.json({ sent: true })
}
