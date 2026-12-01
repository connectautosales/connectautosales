// VINs are 17 characters and never use I, O or Q.
export const isValidVin = (vin) => /^[A-HJ-NPR-Z0-9]{17}$/.test(String(vin || '').toUpperCase())

const titleWord = (w) => (w.length > 3 && w === w.toUpperCase() ? w.charAt(0) + w.slice(1).toLowerCase() : w)

// Year, make and model from the free NHTSA vPIC decoder. Returns null when
// the service is down or the VIN doesn't decode, so callers carry on without.
export async function decodeVin(vin) {
  if (!isValidVin(vin)) return null
  try {
    const res = await fetch(
      `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${encodeURIComponent(vin)}?format=json`,
      { signal: AbortSignal.timeout(5000), next: { revalidate: 86400 } }
    )
    if (!res.ok) return null
    const r = (await res.json())?.Results?.[0]
    if (!r || !r.Make || !r.ModelYear) return null
    const year = r.ModelYear
    const make = r.Make.split(' ').map(titleWord).join(' ')
    const model = (r.Model || '').trim()
    const trim = (r.Trim || '').trim()
    const litres = r.DisplacementL ? `${Number(r.DisplacementL).toFixed(1)}L` : ''
    const cyl = r.EngineCylinders ? `${r.EngineCylinders}-cylinder` : ''
    const turbo = /^(yes|turbo)/i.test(r.Turbo || '') || /turbo/i.test(r.EngineConfiguration || '') ? 'turbocharged' : ''
    return {
      year, make, model, trim,
      label: [year, make, model, trim].filter(Boolean).join(' '),
      engine: [litres, turbo, cyl].filter(Boolean).join(' '),
      body: (r.BodyClass || '').trim(),
      doors: r.Doors || '',
      seats: r.Seats || '',
    }
  } catch {
    return null
  }
}
