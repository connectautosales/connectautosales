import { NextResponse } from 'next/server'
import { buildWeeklyReport } from '@/lib/weeklyReport'
import { sendMail } from '@/lib/mailer'

export const dynamic = 'force-dynamic'

// Called by Vercel Cron every Monday (see vercel.json). Vercel sends
// "Authorization: Bearer <CRON_SECRET>" when the CRON_SECRET env var is set.
// Nothing is sent unless WEEKLY_REPORT_TO (comma-separated) is configured.
export async function GET(request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const to = (process.env.WEEKLY_REPORT_TO || '').split(',').map((s) => s.trim()).filter(Boolean)
  if (!to.length) return NextResponse.json({ skipped: 'WEEKLY_REPORT_TO is not set' })

  const { subject, html, stats } = await buildWeeklyReport()
  await sendMail({ to: to.join(','), subject, html })
  return NextResponse.json({ sent: to.length, range: stats.range, total: stats.total })
}
