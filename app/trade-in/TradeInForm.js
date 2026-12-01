'use client'
import { useEffect, useState } from 'react'
import { useRecaptcha } from '@/hooks/useRecaptcha'
import { trackEvent, trackLead } from '@/lib/analytics'
import styles from './page.module.css'

const phoneRe = /^[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}$/
const vinRe = /^[A-HJ-NPR-Z0-9]{17}$/
const empty = { vin: '', mileage: '', lien: '', issues: '', name: '', phone: '', email: '' }

export default function TradeInForm() {
  const { getToken } = useRecaptcha()
  const [form, setForm] = useState(empty)
  const [errors, setErrors] = useState({})
  const [decoded, setDecoded] = useState(null) // { label } | 'fail' | null
  const [state, setState] = useState('idle') // idle | sending | sent | error

  const set = (k) => (e) => {
    const v = k === 'vin' ? e.target.value.toUpperCase().replace(/\s/g, '') : e.target.value
    setForm((p) => ({ ...p, [k]: v }))
    if (errors[k]) setErrors((p) => ({ ...p, [k]: undefined }))
  }

  // Show the decoded vehicle as soon as a full VIN is typed.
  useEffect(() => {
    if (!vinRe.test(form.vin)) { setDecoded(null); return }
    let live = true
    fetch(`/api/vin?vin=${form.vin}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (live) setDecoded(d?.label ? d : 'fail') })
      .catch(() => { if (live) setDecoded('fail') })
    return () => { live = false }
  }, [form.vin])

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!vinRe.test(form.vin)) errs.vin = 'Enter the 17-character VIN (no I, O or Q).'
    if (!form.name.trim()) errs.name = 'Enter your name.'
    if (!form.phone.trim()) errs.phone = 'Enter your phone number.'
    else if (!phoneRe.test(form.phone.trim())) errs.phone = 'Enter a valid phone number.'
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = 'Enter a valid email address.'
    if (Object.values(errs).some(Boolean)) { setErrors(errs); return }

    setState('sending')
    try {
      const recaptchaToken = await getToken('trade_in')
      const res = await fetch('/api/trade-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, recaptchaToken }),
      })
      if (!res.ok) throw new Error('Failed')
    } catch {
      setState('error')
      return
    }
    setState('sent')
    trackEvent('trade_in_submit')
    trackLead('trade_in')
    if (typeof fbq !== 'undefined') fbq('track', 'Lead')
  }

  if (state === 'sent') {
    return (
      <div className={styles.success}>
        <h2>Thanks, we got your trade-in details</h2>
        <p>We&apos;ll look up your {decoded?.label || 'vehicle'} and call or text you with an offer shortly. In a hurry? Call (313) 413-3400.</p>
      </div>
    )
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <div className={`${styles.field} ${styles.full}`}>
        <label className={styles.label} htmlFor="ti-vin">VIN</label>
        <input id="ti-vin" className={`${styles.input} ${styles.vinInput}`} value={form.vin} onChange={set('vin')} maxLength={17} autoComplete="off" spellCheck={false} />
        {decoded && decoded !== 'fail' && <p className={styles.decoded}>{decoded.label}</p>}
        {decoded === 'fail' && <p className={styles.hint}>We couldn&apos;t look up this VIN automatically. Double-check it, or send it anyway.</p>}
        {!decoded && !errors.vin && <p className={styles.hint}>17 characters. It&apos;s on your registration, insurance card or the driver&apos;s side of the windshield.</p>}
        {errors.vin && <p className={styles.error}>{errors.vin}</p>}
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="ti-mileage">Mileage <span className={styles.optional}>(optional)</span></label>
        <input id="ti-mileage" className={styles.input} value={form.mileage} onChange={set('mileage')} inputMode="numeric" maxLength={9} />
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="ti-lien">Loan or lien? <span className={styles.optional}>(optional)</span></label>
        <select id="ti-lien" className={styles.select} value={form.lien} onChange={set('lien')}>
          <option value="">Choose one</option>
          <option value="no">No, the title is clear</option>
          <option value="yes">Yes, there is a loan or lien</option>
          <option value="unsure">Not sure</option>
        </select>
      </div>

      <div className={`${styles.field} ${styles.full}`}>
        <label className={styles.label} htmlFor="ti-issues">Known issues <span className={styles.optional}>(optional)</span></label>
        <textarea id="ti-issues" className={styles.textarea} value={form.issues} onChange={set('issues')} maxLength={2000} placeholder="Warning lights, accidents, body damage, anything we should know" />
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="ti-name">Your name</label>
        <input id="ti-name" className={styles.input} value={form.name} onChange={set('name')} autoComplete="name" maxLength={100} />
        {errors.name && <p className={styles.error}>{errors.name}</p>}
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="ti-phone">Phone</label>
        <input id="ti-phone" className={styles.input} value={form.phone} onChange={set('phone')} type="tel" autoComplete="tel" inputMode="tel" maxLength={20} />
        {errors.phone && <p className={styles.error}>{errors.phone}</p>}
      </div>

      <div className={`${styles.field} ${styles.full}`}>
        <label className={styles.label} htmlFor="ti-email">Email <span className={styles.optional}>(optional)</span></label>
        <input id="ti-email" className={styles.input} value={form.email} onChange={set('email')} type="email" autoComplete="email" maxLength={200} />
        {errors.email && <p className={styles.error}>{errors.email}</p>}
      </div>

      {state === 'error' && (
        <p className={`${styles.error} ${styles.full}`}>Your request could not be sent. Please try again, or call (313) 413-3400.</p>
      )}
      <button type="submit" className={`${styles.submit} ${styles.full}`} disabled={state === 'sending'}>
        {state === 'sending' ? 'SENDING...' : 'GET MY TRADE-IN OFFER'}
      </button>
    </form>
  )
}
