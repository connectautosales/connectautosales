import { prisma } from '@/lib/prisma'
import { SOURCES, dayKey, loadCounts, sumRange } from '@/lib/leadCounts'
import { tidy } from '@/lib/makeUtils'

const RED = '#e50202'
const DARK = '#0f172a'
const SITE = 'https://www.connectautosales.com'

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

const fmtDay = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

// The dealership's date in Michigan, as a local Date at midnight.
function detroitToday(now = new Date()) {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Detroit', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now).split('-').map(Number)
  return new Date(y, m - 1, d)
}

const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

function change(now, before) {
  if (!before && !now) return { text: 'no change', color: '#64748b' }
  if (!before) return { text: 'new this week', color: '#15803d' }
  const diff = now - before
  if (diff === 0) return { text: 'same as the week before', color: '#64748b' }
  const pct = Math.round((diff / before) * 100)
  return {
    text: `${diff > 0 ? '+' : ''}${diff} (${diff > 0 ? '+' : ''}${pct}%) vs the week before`,
    color: diff > 0 ? '#15803d' : '#b45309',
  }
}

async function visitors(from, to) {
  try {
    const rows = await prisma.$queryRawUnsafe(
      `SELECT COUNT(DISTINCT ip) AS c FROM visitorlog
       WHERE DATE_FORMAT(createdAt, '%Y-%m-%d') BETWEEN ? AND ?`,
      from, to
    )
    return Number(rows[0]?.c) || 0
  } catch {
    return null
  }
}

// Most viewed vehicle pages (unique visitors), with the car's name and status.
async function topCars(from, to, limit = 5) {
  try {
    const rows = await prisma.$queryRawUnsafe(
      `SELECT page, COUNT(DISTINCT ip) AS c FROM visitorlog
       WHERE page LIKE '/inventory/_%' AND DATE_FORMAT(createdAt, '%Y-%m-%d') BETWEEN ? AND ?
       GROUP BY page ORDER BY c DESC LIMIT 40`,
      from, to
    )
    const byStock = {}
    for (const r of rows) {
      const stock = decodeURIComponent(String(r.page).split('?')[0].split('/')[2] || '')
      if (!stock) continue
      byStock[stock] = (byStock[stock] || 0) + Number(r.c)
    }
    const ranked = Object.entries(byStock).sort((a, b) => b[1] - a[1]).slice(0, limit)
    if (!ranked.length) return []
    const stocks = ranked.map(([s]) => s)
    const cars = await prisma.$queryRawUnsafe(
      `SELECT stock, year, make, model, trim, price, status FROM car WHERE stock IN (${stocks.map(() => '?').join(',')})`,
      ...stocks
    )
    const info = Object.fromEntries(cars.map((c) => [String(c.stock), c]))
    return ranked.map(([stock, views]) => {
      const c = info[stock]
      return {
        stock,
        views,
        name: c ? tidy(`${c.year} ${c.make} ${c.model}${c.trim ? ' ' + c.trim : ''}`) : `Stock ${stock}`,
        price: c?.price ? `$${Number(c.price).toLocaleString('en-US')}` : '',
        status: c ? c.status : 'unknown',
      }
    })
  } catch {
    return []
  }
}

// Builds the weekly email for the 7 full days before today (Michigan time),
// compared with the 7 days before that.
export async function buildWeeklyReport(now = new Date()) {
  const today = detroitToday(now)
  const start = addDays(today, -7)
  const end = addDays(today, -1)
  const prevStart = addDays(today, -14)
  const prevEnd = addDays(today, -8)
  const [from, to, pFrom, pTo] = [start, end, prevStart, prevEnd].map(dayKey)

  const counts = await loadCounts(addDays(today, -15))
  const perSource = SOURCES.map((s) => ({
    label: s.label,
    href: `${SITE}${s.href}`,
    now: sumRange(counts, s.key, from, to),
    before: sumRange(counts, s.key, pFrom, pTo),
  }))
  const total = perSource.reduce((a, s) => a + s.now, 0)
  const totalBefore = perSource.reduce((a, s) => a + s.before, 0)
  const [visNow, visBefore, cars] = await Promise.all([visitors(from, to), visitors(pFrom, pTo), topCars(from, to)])

  const range = `${fmtDay(start)} - ${fmtDay(end)}`
  const subject = `Connect Auto Sales weekly report: ${total} website lead${total === 1 ? '' : 's'} (${range})`
  const tc = change(total, totalBefore)
  const vc = visNow !== null && visBefore !== null ? change(visNow, visBefore) : null

  const sourceRows = perSource
    .filter((s) => s.now || s.before)
    .map((s) => {
      const c = change(s.now, s.before)
      return `<tr>
        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#1e293b;"><a href="${s.href}" style="color:#1e293b;text-decoration:none;">${esc(s.label)}</a></td>
        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-size:16px;font-weight:800;color:#1e293b;text-align:right;">${s.now}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-size:12px;color:${c.color};text-align:right;">${esc(c.text)}</td>
      </tr>`
    }).join('') || `<tr><td style="padding:12px 14px;font-size:14px;color:#64748b;">No website leads in either week.</td></tr>`

  const carRows = cars.map((c, i) => `<tr>
      <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#64748b;width:24px;">${i + 1}</td>
      <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#1e293b;">
        ${c.status === 'available' || c.status === 'pending' || c.status === 'coming_soon'
          ? `<a href="${SITE}/inventory/${encodeURIComponent(c.stock)}" style="color:#1e293b;text-decoration:none;font-weight:600;">${esc(c.name)}</a>`
          : `<span style="font-weight:600;">${esc(c.name)}</span> <span style="font-size:12px;color:#94a3b8;">(${esc(c.status)})</span>`}
        ${c.price ? `<br/><span style="font-size:12px;color:#64748b;">${esc(c.price)} &middot; stock ${esc(c.stock)}</span>` : ''}
      </td>
      <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-size:14px;font-weight:700;color:#1e293b;text-align:right;white-space:nowrap;">${c.views} visitor${c.views === 1 ? '' : 's'}</td>
    </tr>`).join('')

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:28px 0;"><tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
  <tr><td style="background:${DARK};border-radius:10px 10px 0 0;padding:22px 30px;">
    <span style="color:#fff;font-size:20px;font-weight:900;letter-spacing:0.05em;">CONNECT AUTO SALES</span><br/>
    <span style="color:#cbd5e1;font-size:13px;">Weekly website report &middot; ${esc(range)}</span>
  </td></tr>
  <tr><td style="background:${RED};height:4px;"></td></tr>
  <tr><td style="background:#fff;padding:28px 30px;border-radius:0 0 10px 10px;">

    <table width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="width:50%;padding:0 8px 0 0;vertical-align:top;">
        <p style="margin:0;font-size:12px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.05em;">Website leads</p>
        <p style="margin:4px 0 2px;font-size:40px;font-weight:900;color:${DARK};line-height:1;">${total}</p>
        <p style="margin:0;font-size:12px;color:${tc.color};">${esc(tc.text)}</p>
      </td>
      <td style="width:50%;padding:0 0 0 8px;vertical-align:top;">
        <p style="margin:0;font-size:12px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.05em;">Website visitors</p>
        <p style="margin:4px 0 2px;font-size:40px;font-weight:900;color:${DARK};line-height:1;">${visNow ?? '&mdash;'}</p>
        <p style="margin:0;font-size:12px;color:${vc ? vc.color : '#64748b'};">${vc ? esc(vc.text) : ''}</p>
      </td>
    </tr></table>

    <p style="margin:28px 0 8px;font-size:15px;font-weight:800;color:${DARK};">Leads by form</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e2e8f0;border-radius:8px;border-collapse:separate;">${sourceRows}</table>

    ${cars.length ? `<p style="margin:28px 0 8px;font-size:15px;font-weight:800;color:${DARK};">Most viewed vehicles this week</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e2e8f0;border-radius:8px;border-collapse:separate;">${carRows}</table>` : ''}

    <p style="margin:24px 0 0;font-size:12px;color:#64748b;line-height:1.6;">
      Leads are every form submitted on the website (financing, test drives, salvage inspections, contact and more), from all sources including your ads, and include leads later deleted in the admin. Phone calls and text messages from the site are tracked in Google Analytics, not here.
    </p>
    <div style="text-align:center;margin:24px 0 4px;">
      <a href="${SITE}/admin/leads" style="background:${RED};color:#fff;text-decoration:none;padding:12px 28px;border-radius:6px;font-size:14px;font-weight:800;letter-spacing:0.05em;display:inline-block;">OPEN LEADS REPORT</a>
    </div>
  </td></tr>
  <tr><td style="padding:16px 0;text-align:center;font-size:12px;color:#94a3b8;">Sent automatically every Monday by your website.</td></tr>
</table></td></tr></table></body></html>`

  return { subject, html, stats: { range, total, totalBefore, visNow, visBefore, perSource, cars } }
}
