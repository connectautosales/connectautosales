'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSettings } from '@/context/SettingsContext'
import { trackEvent } from '@/lib/analytics'
import styles from './MobileContactBar.module.css'

// Phone-only Call / Text / Apply bar for every public page. Vehicle pages
// render their own copy (with the car's details in the tracking), and the
// admin has none, so it hides itself there.
export default function MobileContactBar() {
  const pathname = usePathname() || ''
  const s = useSettings()
  if (pathname.startsWith('/admin') || /^\/inventory\/[^/]+/.test(pathname)) return null

  const phone = (s?.phone || '3134133400').replace(/\D/g, '')
  const location = 'site_mobile_bar'

  return (
    <>
      <div className={styles.spacer} aria-hidden="true" />
      <div className={styles.bar}>
        <a href={`tel:${phone}`} className={styles.call} onClick={() => trackEvent('phone_click', { location })}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.58 3.44 2 2 0 0 1 3.56 1h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.5a16 16 0 0 0 5.55 5.55l.86-.86a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
          Call
        </a>
        <a href={`sms:${phone}`} className={styles.text} onClick={() => trackEvent('sms_click', { location })}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
          Text
        </a>
        <Link href="/financing" className={styles.apply} onClick={() => trackEvent('finance_cta_click', { location })}>
          Apply for Financing
        </Link>
      </div>
    </>
  )
}
