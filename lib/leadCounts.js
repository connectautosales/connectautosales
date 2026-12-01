import { prisma } from '@/lib/prisma'

// Every lead form on the website and the table it lands in. recordType is how
// the same lead is labelled in archivedrecord once an admin deletes it.
export const SOURCES = [
  { key: 'financing',  table: 'financingapplication', label: 'Financing Applications', href: '/admin/financing' },
  { key: 'inspection', table: 'salvageinspection',    label: 'Salvage Inspections',    href: '/admin/inspections' },
  { key: 'testDrive',  table: 'testdriverequest',     label: 'Test Drives',            href: '/admin/test-drives' },
  { key: 'contact',    table: 'contactmessage',       label: 'Contact Messages',       href: '/admin/contacts' },
  { key: 'auction',    table: 'auctionrequest',       label: 'Auction Requests',       href: '/admin/auction' },
  { key: 'transport',  table: 'transportrequest',     label: 'Transport Quotes',       href: '/admin/transport' },
]

export const pad = (n) => String(n).padStart(2, '0')
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const monthKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`

// counts[sourceKey][YYYY-MM-DD] = number of leads that day, live and deleted
export async function loadCounts(since) {
  const counts = Object.fromEntries(SOURCES.map((s) => [s.key, {}]))
  const sinceSql = dayKey(since)

  await Promise.all(SOURCES.map(async (s) => {
    try {
      const rows = await prisma.$queryRawUnsafe(
        `SELECT DATE_FORMAT(createdAt, '%Y-%m-%d') AS d, COUNT(*) AS c
         FROM \`${s.table}\` WHERE createdAt >= ? GROUP BY d`,
        sinceSql
      )
      for (const r of rows) counts[s.key][r.d] = (counts[s.key][r.d] || 0) + Number(r.c)
    } catch {
      // a missing table just shows as zero
    }
  }))

  // Leads the admin deleted still happened; count them on the day they came in.
  try {
    const archived = await prisma.$queryRawUnsafe(
      `SELECT recordType, data FROM archivedrecord WHERE deletedAt >= ?`,
      sinceSql
    )
    for (const a of archived) {
      if (!counts[a.recordType]) continue
      let created
      try { created = JSON.parse(a.data)?.createdAt } catch { continue }
      if (!created) continue
      const d = new Date(created)
      if (isNaN(d) || d < since) continue
      const k = dayKey(d)
      counts[a.recordType][k] = (counts[a.recordType][k] || 0) + 1
    }
  } catch {
    // no archive table yet
  }
  return counts
}

export function sumRange(counts, key, from, to) {
  let n = 0
  for (const [d, c] of Object.entries(counts[key])) if (d >= from && d <= to) n += c
  return n
}
