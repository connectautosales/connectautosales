import { prisma } from '@/lib/prisma'
import { BODY_TYPES } from '@/lib/bodyTypes'
import { CITY_SLUGS } from '@/lib/cities'
import { getLiveMakes, MIN_INDEXED } from '@/lib/makes'

const BASE_URL = 'https://www.connectautosales.com'

// Inventory turns over during the week, so regenerate rather than freezing the
// vehicle list at build time.
export const revalidate = 3600

const staticRoutes = [
  { url: '/',                   priority: 1.0,  changeFrequency: 'weekly' },
  { url: '/inventory',          priority: 0.9,  changeFrequency: 'daily'  },
  { url: '/financing',          priority: 0.8,  changeFrequency: 'monthly' },
  { url: '/warranty',           priority: 0.8,  changeFrequency: 'monthly' },
  { url: '/trade-in',           priority: 0.7,  changeFrequency: 'monthly' },
  { url: '/auction-services',   priority: 0.7,  changeFrequency: 'monthly' },
  { url: '/salvage-inspections',priority: 0.7,  changeFrequency: 'monthly' },
  { url: '/buy-direct',         priority: 0.7,  changeFrequency: 'monthly' },
  { url: '/transportation',     priority: 0.7,  changeFrequency: 'monthly' },
  { url: '/buy-here-pay-here',  priority: 0.8,  changeFrequency: 'monthly' },
  { url: '/used-cars-under-10000', priority: 0.85, changeFrequency: 'daily' },
  { url: '/rebuilt-title',      priority: 0.6,  changeFrequency: 'monthly' },
  { url: '/contact',            priority: 0.6,  changeFrequency: 'monthly' },
  { url: '/about',              priority: 0.5,  changeFrequency: 'monthly' },
  { url: '/privacy',            priority: 0.3,  changeFrequency: 'yearly'  },
  { url: '/terms',              priority: 0.3,  changeFrequency: 'yearly'  },
]

export default async function sitemap() {
  const now = new Date()

  const statics = staticRoutes.map(({ url, priority, changeFrequency }) => ({
    url: `${BASE_URL}${url}`,
    lastModified: now,
    changeFrequency,
    priority,
  }))

  const bodyTypes = [
    {
      url: `${BASE_URL}/body-type`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    ...Object.keys(BODY_TYPES).map((slug) => ({
      url: `${BASE_URL}/body-type/${slug}`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.85,
    })),
  ]

  const cities = CITY_SLUGS.map((slug) => ({
    url: `${BASE_URL}/used-cars/${slug}`,
    lastModified: now,
    changeFrequency: 'daily',
    priority: 0.8,
  }))

  // Only makes with enough stock to be indexed; thinner ones are noindex.
  const makes = (await getLiveMakes())
    .filter((m) => m.count >= MIN_INDEXED)
    .map((m) => ({
      url: `${BASE_URL}/make/${m.slug}`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.75,
    }))

  let dynamics = []
  try {
    const cars = await prisma.$queryRaw`
      SELECT stock, slug, id, updatedAt FROM car
      WHERE status IN ('available', 'pending', 'coming_soon')
      ORDER BY createdAt DESC
    `
    dynamics = cars.map((car) => ({
      url: `${BASE_URL}/inventory/${car.stock || car.slug || car.id}`,
      lastModified: car.updatedAt ?? now,
      changeFrequency: 'weekly',
      priority: 0.8,
    }))
  } catch {}

  return [...statics, ...bodyTypes, ...cities, ...makes, ...dynamics]
}
