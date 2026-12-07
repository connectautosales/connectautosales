import { OG_IMAGE } from '@/lib/seo'

// The page is a client component, so its metadata lives here. Without its
// own canonical it inherited the homepage's, which told Google this page was
// a copy of the homepage.
export const metadata = {
  title: 'Privacy Policy',
  description: 'How Connect Auto Sales in Dearborn Heights, MI collects, uses and protects the information you share on our website and financing application.',
  alternates: { canonical: '/privacy' },
  openGraph: { images: [OG_IMAGE], url: '/privacy', title: 'Privacy Policy | Connect Auto Sales' },
}

export default function PrivacyLayout({ children }) {
  return children
}
