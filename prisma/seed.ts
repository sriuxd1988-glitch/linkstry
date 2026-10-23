import { Prisma, PrismaClient } from '@prisma/client'
import { hashPassword } from '../lib/password'
import { catalog } from './catalog'

const prisma = new PrismaClient()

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

  // Upserts keep the seed safe to re-run
  for (const cat of categoriesData) {
    await prisma.toolCategory.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        icon: cat.icon,
        sortOrder: cat.sortOrder,
      },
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
      const saved = await prisma.tool.upsert({
        where: { slug: tool.slug },
        // Status is left alone on update so admin changes (e.g. archiving) stick
        update: data,
        create: { ...data, slug: tool.slug, status: 'PUBLISHED', publishedAt: new Date() },
      })
      // The catalog is the source of truth for FAQs of tools that define them
      if (tool.faqs) {
        await prisma.toolFaq.deleteMany({ where: { toolId: saved.id } })
        await prisma.toolFaq.createMany({
          data: tool.faqs.map((f, i) => ({ toolId: saved.id, question: f.q, answer: f.a, sortOrder: i })),
        })
      }
      catalogCount++
    }
  }
  console.log(`Catalog tools seeded: ${catalogCount}`)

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