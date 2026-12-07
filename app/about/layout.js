import { OG_IMAGE } from '@/lib/seo'

export const metadata = {
  title: { absolute: 'About Connect Auto Sales | Dearborn Heights, MI' },
  description: 'Connect Auto Sales is a used car dealership in Dearborn Heights, Michigan offering quality pre-owned vehicles, financing, warranty options, auction services and nationwide transport.',
  alternates: { canonical: '/about' },
  openGraph: {
    images: [OG_IMAGE],
    url: '/about',
    title: 'About Connect Auto Sales | Dearborn Heights, MI',
    description: 'A used car dealership in Dearborn Heights, Michigan offering quality pre-owned vehicles, financing, warranty and auction services.',
  },
}

export default function AboutLayout({ children }) {
  return children
}
