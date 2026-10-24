import { Prisma, PrismaClient } from '@prisma/client'
import { hashPassword } from '../lib/password'
import { catalog } from './catalog'
import { ARTICLES } from '../lib/blog/articles'
import { DEFAULT_PAGES } from '../lib/pages-defaults'

const prisma = new PrismaClient()

/** Drops the fields an admin has edited, so re-running the seed doesn't undo admin changes */
function withoutEdited<T extends Record<string, unknown>>(data: T, edited: string[] = []): Partial<T> {
  return Object.fromEntries(Object.entries(data).filter(([key]) => !edited.includes(key))) as Partial<T>
}

async function main() {
  // Seed categories
  const categoriesData = [
    {
      name: 'Network & DNS',
      slug: 'network-dns-ip',
      description: 'DNS lookup, IP tools, and network diagnostics',
      icon: 'Globe',
      sortOrder: 0,
    },
    {
      name: 'Text & Encoding',
      slug: 'encoding-text-unicode',
      description: 'Text encoding, base64, URL encoding/decoding',
      icon: 'Type',
      sortOrder: 1,
    },
    {
      name: 'Image Tools',
      slug: 'image-tools',
      description: 'Image processing, compression, and conversion',
      icon: 'Image',
      sortOrder: 2,
    },
    {
      name: 'Code & Data Converters',
      slug: 'code-data-converters',
      description: 'JSON formatting, data transformation, code tools',
      icon: 'Code',
      sortOrder: 3,
    },
    {
      name: 'SEO & Web Generators',
      slug: 'seo-web-generators',
      description: 'Meta tags, Open Graph, sitemap generators',
      icon: 'Search',
      sortOrder: 4,
    },
    {
      name: 'Developer Security',
      slug: 'developer-security',
      description: 'Hashing, security utilities for developers',
      icon: 'Terminal',
      sortOrder: 5,
    },
    {
      name: 'Security & Hashing',
      slug: 'security-hashing',
      description: 'Password generation, hash computation',
      icon: 'Shield',
      sortOrder: 6,
    },
    {
      name: 'Unit Converters',
      slug: 'unit-converters',
      description: 'Convert between different measurement units',
      icon: 'Scale',
      sortOrder: 7,
    },
    {
      name: 'URL & Domain Tools',
      slug: 'url-domains',
      description: 'URL parsing, domain analysis, redirect tools',
      icon: 'Link',
      sortOrder: 8,
    },
    {
      name: 'Fun & Utilities',
      slug: 'fun-utilities',
      description: 'Text effects, randomizers, timers, clocks and everyday helpers',
      icon: 'Gamepad2',
      sortOrder: 9,
    },
    {
      name: 'Calculators',
      slug: 'calculators',
      description: 'Percentages, averages, discounts, tax, loans, fees, hours and calories',
      icon: 'Calculator',
      sortOrder: 10,
    },
    {
      name: 'PDF Tools',
      slug: 'pdf-tools',
      description: 'Merge, split, compress, convert and edit PDFs in your browser',
      icon: 'FileText',
      sortOrder: 11,
    },
  ]

  // Upserts keep the seed safe to re-run. Fields an admin changed in the admin panel are left alone.
  for (const cat of categoriesData) {
    const existing = await prisma.toolCategory.findUnique({ where: { slug: cat.slug }, select: { editedFields: true } })
    await prisma.toolCategory.upsert({
      where: { slug: cat.slug },
      update: withoutEdited({ name: cat.name, description: cat.description, icon: cat.icon, sortOrder: cat.sortOrder }, existing?.editedFields),
      create: cat,
    })
  }

  console.log('Categories seeded')

  // Every tool is defined in prisma/catalog (one file per category)

  // Catalog tools, one file per category in prisma/catalog
  const categoryIdBySlug = new Map((await prisma.toolCategory.findMany()).map((c) => [c.slug, c.id]))
  let catalogCount = 0
  for (const group of catalog) {
    const categoryId = categoryIdBySlug.get(group.category)
    if (!categoryId) {
      console.error(`Category not found: ${group.category}`)
      continue
    }
    for (const [index, tool] of group.tools.entries()) {
      const data = {
        name: tool.name,
        shortDesc: tool.shortDesc,
        longDesc: tool.longDesc,
        categoryId,
        type: tool.type,
        mode: tool.mode ?? 'CLIENT',
        featured: tool.featured ?? false,
        sortOrder: 10 + index,
        processorConfig: tool.processorConfig,
        guide: tool.guide as Prisma.InputJsonValue | undefined,
      }
      const existing = await prisma.tool.findUnique({ where: { slug: tool.slug }, select: { editedFields: true } })
      const edited = existing?.editedFields ?? []
      const saved = await prisma.tool.upsert({
        where: { slug: tool.slug },
        // Status and access are never overwritten, and neither is anything else an admin edited, so admin changes stick
        update: withoutEdited(data, edited),
        create: { ...data, slug: tool.slug, status: 'PUBLISHED', publishedAt: new Date() },
      })
      // The catalog is the source of truth for FAQs of tools that define them, unless an admin edited the FAQs
      if (tool.faqs && !edited.includes('faqs')) {
        await prisma.toolFaq.deleteMany({ where: { toolId: saved.id } })
        await prisma.toolFaq.createMany({
          data: tool.faqs.map((f, i) => ({ toolId: saved.id, question: f.q, answer: f.a, sortOrder: i })),
        })
      }
      catalogCount++
    }
  }
  console.log(`Catalog tools seeded: ${catalogCount}`)

  // Blog: one guide per tool. Fields an admin edited are left alone; articles written in the admin are never touched.
  for (const [index, a] of ARTICLES.entries()) {
    const existing = await prisma.blogPost.findUnique({ where: { slug: a.slug }, select: { editedFields: true, kind: true } })
    if (existing?.kind === 'POST') continue
    const data = { title: a.title, description: a.description, category: a.category, image: a.image, icon: a.icon, toolSlug: a.toolSlug, sortOrder: index }
    await prisma.blogPost.upsert({
      where: { slug: a.slug },
      update: withoutEdited(data, existing?.editedFields),
      create: { ...data, slug: a.slug, kind: 'GUIDE', status: 'PUBLISHED' },
    })
  }
  console.log(`Blog guides seeded: ${ARTICLES.length}`)

  // Built-in pages (privacy, terms, cookies): their text is only replaced if no admin has edited it
  for (const page of DEFAULT_PAGES) {
    const existing = await prisma.page.findUnique({ where: { slug: page.slug }, select: { editedFields: true } })
    const data = { title: page.title, content: page.content, seoDesc: page.summary }
    const update: Record<string, unknown> = { system: true }
    if (!existing?.editedFields.includes('title')) update.title = data.title
    if (!existing?.editedFields.includes('content')) update.content = data.content
    if (!existing?.editedFields.includes('summary')) update.seoDesc = data.seoDesc
    await prisma.page.upsert({ where: { slug: page.slug }, update, create: { ...data, slug: page.slug, status: 'PUBLISHED', system: true } })
  }
  console.log(`Pages seeded: ${DEFAULT_PAGES.length}`)

  // Account plans: every new user starts on free; paid and admin are given separately
  for (const [name, description] of [['free', 'Free plan'], ['paid', 'Paid plan']]) {
    await prisma.role.upsert({ where: { name }, update: {}, create: { name, description } })
  }

  // Bootstrap admin user (password is only set when the user is first created)
  const adminEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.toLowerCase()
  const adminPassword = process.env.ADMIN_BOOTSTRAP_PASSWORD
  if (adminEmail && adminPassword) {
    const adminRole = await prisma.role.upsert({
      where: { name: 'admin' },
      update: {},
      create: { name: 'admin', description: 'Full access to the admin dashboard' },
    })
    const existing = await prisma.user.findUnique({ where: { email: adminEmail } })
    const admin = existing ?? await prisma.user.create({
      data: {
        email: adminEmail,
        name: 'Administrator',
        passwordHash: await hashPassword(adminPassword),
      },
    })
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: admin.id, roleId: adminRole.id } },
      update: {},
      create: { userId: admin.id, roleId: adminRole.id },
    })
    console.log(existing ? `Admin user ${adminEmail} already exists` : `Admin user ${adminEmail} created`)
  } else {
    console.warn('ADMIN_BOOTSTRAP_EMAIL / ADMIN_BOOTSTRAP_PASSWORD not set - no admin user created')
  }

  // Count totals
  const toolCount = await prisma.tool.count()
  const categoryCount = await prisma.toolCategory.count()
  console.log(`Seeded ${toolCount} tools and ${categoryCount} categories`)
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })