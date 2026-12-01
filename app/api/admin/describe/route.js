import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import OpenAI from 'openai'
import { authOptions } from '@/lib/auth'
import { decodeVin } from '@/lib/vin'

const clip = (v, n = 200) => String(v ?? '').trim().slice(0, n)

// Writes a short listing description from the car's own details (plus the
// VIN decode for engine and body style). Admins only. The text comes back to
// the form for the admin to read and edit before saving; nothing is saved here.
export async function POST(req) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!process.env.OPENAI_API_KEY) return NextResponse.json({ error: 'AI is not configured.' }, { status: 500 })

  const b = await req.json().catch(() => ({}))
  if (!b.make || !b.model) return NextResponse.json({ error: 'Enter Make and Model first.' }, { status: 400 })

  const vin = clip(b.vin, 17).toUpperCase()
  const decoded = vin.length === 17 ? await decodeVin(vin) : null
  const features = String(b.features || '').split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 30)

  const facts = [
    `Vehicle: ${[b.year, b.make, b.model, b.trim].map((v) => clip(v, 60)).filter(Boolean).join(' ')}`,
    b.type && `Body type: ${clip(b.type, 40)}`,
    decoded?.body && `Body class (from VIN): ${decoded.body}`,
    decoded?.engine && `Engine (from VIN): ${decoded.engine}`,
    b.drivetrain && `Drivetrain: ${clip(b.drivetrain, 40)}`,
    b.transmission && `Transmission: ${clip(b.transmission, 40)}`,
    b.fuelType && `Fuel: ${clip(b.fuelType, 40)}`,
    b.color && `Exterior color: ${clip(b.color, 40)}`,
    b.mileage && `Mileage: ${Number(String(b.mileage).replace(/\D/g, '')).toLocaleString('en-US')} miles`,
    b.titleType === 'rebuilt' ? 'Title: rebuilt' : 'Title: clean',
    features.length && `Features (from the dealer): ${features.join(', ')}`,
  ].filter(Boolean).join('\n')

  const instructions = `You write short used-car listing descriptions for Connect Auto Sales, a used car dealer in Dearborn Heights, Michigan.

Write one paragraph of 70 to 110 words in plain text. It appears on the vehicle's page on the dealer's website, so it should help that page show up when shoppers search Google for this car (for example "used 2020 Honda Accord EX Dearborn Heights").

Start with the year, make, model and trim, then a dash, then the description. Match this style:
"2020 Nissan Murano SV – Stylish and comfortable midsize SUV featuring a 3.5L V6 engine, automatic transmission, spacious seating for five, Apple CarPlay, Android Auto and a rearview camera. Perfect for daily commuting, family outings and long road trips."

For search:
- Use the full year, make, model and trim once at the start, and the make and model once more later in a natural sentence.
- Name the body style (for example sedan, SUV, pickup truck, minivan) and the engine, drivetrain and transmission when known, since shoppers search for these.
- End with one natural sentence saying it is available now at Connect Auto Sales in Dearborn Heights, Michigan, and inviting a test drive. Mention the location only in that sentence.
- Write for people first: no keyword lists, no repeating the same phrase, no "used car for sale" stuffing.

Rules:
- Only mention equipment that appears in the facts (engine, drivetrain, transmission, listed features). Do not invent features, options, condition, accident history or service history.
- Do not mention price, discounts, financing terms, interest rates, down payments or monthly payments.
- Do not include phone numbers, web addresses, emojis, hashtags or words in all capital letters.
- If the title is rebuilt, do not mention the title at all; the website already shows it.
- Mention the mileage only if it is under 60,000 miles.
- Sound friendly and confident, not pushy.`

  try {
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
    const r = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      temperature: 0.7,
      max_tokens: 300,
      messages: [
        { role: 'system', content: instructions },
        { role: 'user', content: `Facts about the vehicle:\n${facts}` },
      ],
    })
    const text = (r.choices?.[0]?.message?.content || '').trim().replace(/^"|"$/g, '')
    if (!text) throw new Error('Empty response')
    return NextResponse.json({ description: text })
  } catch (e) {
    console.error('Describe error:', e?.message || e)
    return NextResponse.json({ error: 'Could not write a description right now. Try again.' }, { status: 502 })
  }
}
