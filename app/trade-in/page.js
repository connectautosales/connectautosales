import Link from 'next/link'
import styles from './page.module.css'
import { OG_IMAGE } from '@/lib/seo'
import TradeInForm from './TradeInForm'

export const metadata = {
  title: { absolute: 'Trade In Your Car in Dearborn Heights, MI | Connect Auto Sales' },
  description:
    'Get an offer for your trade-in at Connect Auto Sales in Dearborn Heights, MI. Enter your VIN, tell us about the car, and we will call or text you with an offer.',
  alternates: { canonical: '/trade-in' },
  openGraph: {
    images: [OG_IMAGE],
    url: '/trade-in',
    title: 'Trade In Your Car in Dearborn Heights, MI | Connect Auto Sales',
    description: 'Enter your VIN and get a trade-in offer from Connect Auto Sales in Dearborn Heights, MI.',
  },
}

export default function TradeInPage() {
  return (
    <>
      <section className={styles.hero}>
        <div className="container">
          <p className={styles.heroLabel}>CONNECT AUTO SALES</p>
          <h1 className={styles.heroTitle}>TRADE IN YOUR CAR IN DEARBORN HEIGHTS</h1>
          <p className={styles.heroSub}>
            Enter your VIN and a few details, and we&apos;ll call or text you with an offer.
          </p>
        </div>
      </section>

      <section className={styles.copy}>
        <div className="container">
          <div className={styles.copyGrid}>
            <div>
              <TradeInForm />
            </div>

            <aside className={styles.side}>
              <h3 className={styles.sideTitle}>How it works</h3>
              <p className={styles.sideText}>
                1. Enter your VIN. We look up the year, make and model for you.<br />
                2. Add mileage, any loan on the car and known issues if you can.<br />
                3. We review it and call or text you with an offer.
              </p>
              <div className={styles.divider} />
              <p className={styles.sideText}>
                Trading in toward one of our cars? Browse the{' '}
                <Link href="/inventory" className={styles.link}>inventory</Link> or{' '}
                <Link href="/financing" className={styles.link}>apply for financing</Link>.
              </p>
              <a href="tel:3134133400" className={styles.callBtn}>CALL (313) 413-3400</a>
            </aside>
          </div>
        </div>
      </section>
    </>
  )
}
