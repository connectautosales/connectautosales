'use client'
import { useState } from 'react'
import { useRecaptcha } from '@/hooks/useRecaptcha'
import { trackEvent, trackLead, vehicleParams } from '@/lib/analytics'
import styles from './AvailabilityForm.module.css'

const phoneRe = /^[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}$/

// Two-field "is it still available?" form on each vehicle page. Lands in
// Contact Messages (and the leads report) with the vehicle filled in, so the
// shopper doesn't have to type which car they mean.
export default function AvailabilityForm({ car, name: carLabel }) {
  const [active, setActive] = useState(false)
  const { getToken } = useRecaptcha({ preload: active })
  const [form, setForm] = useState({ name: '', phone: '' })
  const [errors, setErrors] = useState({})
  const [state, setState] = useState('idle') // idle | sending | sent | error

  const set = (k) => (e) => {
    setForm((p) => ({ ...p, [k]: e.target.value }))
    if (errors[k]) setErrors((p) => ({ ...p, [k]: undefined }))
  }

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!form.name.trim()) errs.name = 'Enter your name.'
    if (!form.phone.trim()) errs.phone = 'Enter your phone number.'
    else if (!phoneRe.test(form.phone.trim())) errs.phone = 'Enter a valid phone number.'
    if (errs.name || errs.phone) { setErrors(errs); return }

    setState('sending')
    const stock = car.stock ? ` (stock ${car.stock})` : ''
    const price = car.price ? ` listed at $${Number(car.price).toLocaleString('en-US')}` : ''
    const link = `https://www.connectautosales.com/inventory/${car.stock || car.slug || car.id}`
    try {
      const recaptchaToken = await getToken('availability')
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          phone: form.phone.trim(),
          subject: `Availability: ${carLabel}${stock}`,
          message: `Is the ${carLabel}${stock}${price} still available? Please call or text me back.\n\n${link}`,
          recaptchaToken,
        }),
      })
      if (!res.ok) throw new Error('Failed')
    } catch {
      setState('error')
      return
    }
    setState('sent')
    trackEvent('availability_submit', vehicleParams(car))
    trackLead('availability', vehicleParams(car))
    if (typeof fbq !== 'undefined') fbq('track', 'Lead')
  }

  if (state === 'sent') {
    return (
      <div className={styles.box}>
        <p className={styles.title}>Thanks, we got it</p>
        <p className={styles.sub}>
          We&apos;ll call or text you shortly about the {carLabel}. In a hurry? Call (313) 413-3400.
        </p>
      </div>
    )
  }

  return (
    <form className={styles.box} onSubmit={submit} onFocus={() => setActive(true)} noValidate>
      <p className={styles.title}>Is this car still available?</p>
      <p className={styles.sub}>Leave your name and number and we&apos;ll get right back to you.</p>
      <label className={styles.label} htmlFor="avail-name">Name</label>
      <input id="avail-name" className={styles.input} value={form.name} onChange={set('name')} autoComplete="name" maxLength={100} />
      {errors.name && <p className={styles.error}>{errors.name}</p>}
      <label className={styles.label} htmlFor="avail-phone">Phone</label>
      <input id="avail-phone" className={styles.input} value={form.phone} onChange={set('phone')} type="tel" autoComplete="tel" inputMode="tel" maxLength={20} />
      {errors.phone && <p className={styles.error}>{errors.phone}</p>}
      {state === 'error' && (
        <p className={styles.error}>Your request could not be sent. Please try again, or call (313) 413-3400.</p>
      )}
      <button type="submit" className={styles.button} disabled={state === 'sending'}>
        {state === 'sending' ? 'SENDING...' : 'CHECK AVAILABILITY'}
      </button>
    </form>
  )
}
