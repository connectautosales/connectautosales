import { OG_IMAGE } from '@/lib/seo'

// The page is a client component, so its metadata lives here. Without its
// own canonical it inherited the homepage's.
export const metadata = {
  title: 'Terms of Service',
  description: 'Terms of service for the Connect Auto Sales website, including vehicle information, pricing, rebuilt title and financing disclaimers.',
  alternates: { canonical: '/terms' },
  openGraph: { images: [OG_IMAGE], url: '/terms', title: 'Terms of Service | Connect Auto Sales' },
}

export default function TermsLayout({ children }) {
  return children
}
