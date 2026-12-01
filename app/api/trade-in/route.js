import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'
import { sendMail } from '@/lib/mailer'
import { contactCustomer, contactAdmin } from '@/lib/emailTemplates'
import { verifyRecaptcha } from '@/lib/recaptcha'
import { decodeVin, isValidVin } from '@/lib/vin'

const LIEN = { yes: 'Yes, there is a loan or lien', no: 'No, the title is clear', unsure: 'Not sure' }

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

// Trade-in appraisal requests. Stored as a contact message (subject starts
// with "Trade-in") so they show in the admin and the leads report without a
// new table. The VIN is required; everything about the car is decoded from it.
export async function POST(req) {
  try {
    const body = await req.json()

    const captcha = await verifyRecaptcha(body.recaptchaToken)
    if (!captcha.success || captcha.score < 0.5) {
      return NextResponse.json({ error: 'Bot detected. Please try again.' }, { status: 403 })
    }

    const name = (body.name || '').toString().trim().slice(0, 100)
    const phone = (body.phone || '').toString().trim().slice(0, 20)
    const email = (body.email || '').toString().trim().slice(0, 200)
    const vin = (body.vin || '').toString().trim().toUpperCase()
    const mileage = (body.mileage || '').toString().replace(/[^\d]/g, '').slice(0, 7)
    const lien = LIEN[body.lien] ? body.lien : ''
    const issues = (body.issues || '').toString().trim().slice(0, 2000)

    if (!name || !phone) return NextResponse.json({ error: 'Name and phone are required.' }, { status: 400 })
    if (!isValidVin(vin)) return NextResponse.json({ error: 'Enter a valid 17-character VIN.' }, { status: 400 })
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Invalid email address.' }, { status: 400 })
    }

    const car = await decodeVin(vin)
    const label = car?.label || 'Vehicle'
    const subject = `Trade-in: ${label} (VIN ${vin})`.slice(0, 200)
    const lines = [
      `Trade-in appraisal request`,
      `Vehicle: ${car?.label || 'Could not decode VIN'}`,
      `VIN: ${vin}`,
      `Mileage: ${mileage ? Number(mileage).toLocaleString('en-US') : 'Not given'}`,
      `Loan or lien: ${lien ? LIEN[lien] : 'Not given'}`,
      `Known issues: ${issues || 'None given'}`,
    ]
    const message = lines.join('\n')

    await prisma.$executeRaw`
      INSERT INTO contactmessage (name, phone, email, subject, message, isRead, createdAt)
      VALUES (${name}, ${phone}, ${email || null}, ${subject}, ${message}, 0, NOW())
    `

    const results = await Promise.allSettled([
      email && sendMail({
        to: email,
        subject: 'We Received Your Trade-In Request — Connect Auto Sales',
        html: contactCustomer({ name: esc(name) }),
      }),
      sendMail({
        to: process.env.NOTIFY_EMAIL,
        subject: `New Trade-In Request — ${name} — ${label}`,
        html: contactAdmin({
          name: esc(name),
          phone: esc(phone),
          email: esc(email),
          subject: esc(subject),
          message: lines.map(esc).join('<br/>'),
        }),
      }),
    ])
    const emailErrors = results.filter((r) => r.status === 'rejected').map((r) => r.reason?.message || String(r.reason))
    if (emailErrors.length) console.error('Trade-in email errors:', emailErrors)

    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('Trade-in submit error:', e)
    return NextResponse.json({ error: 'Failed to send your request.' }, { status: 500 })
  }
}
