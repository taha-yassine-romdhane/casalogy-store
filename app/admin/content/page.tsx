"use client"

import Link from 'next/link'
import { ArrowRight, Edit, FileText, Info, Plus, Trash2 } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  PageContainer,
  PageHeader,
  TableWrapper,
  tableClassName,
  tdClassName,
  thClassName,
  type BadgeTone,
} from '@/components/admin/ui'

/* ---------------------------------------------------------------------------
 * NOTE: This section has no backend yet (no Prisma model, no API route, and the
 * storefront has no route that renders these pages). It is shown read-only with
 * example rows so the planned layout can be reviewed. Nothing is loaded or saved.
 * Homepage content is edited on /admin/welcome-page.
 * ------------------------------------------------------------------------- */

type PageType = 'page' | 'blog' | 'faq'
type PageStatus = 'published' | 'draft' | 'archived'

interface ExamplePage {
  id: string
  title: string
  slug: string
  type: PageType
  status: PageStatus
}

const EXAMPLE_PAGES: ExamplePage[] = [
  { id: '1', title: 'About Us', slug: 'about', type: 'page', status: 'published' },
  { id: '2', title: 'Privacy Policy', slug: 'privacy', type: 'page', status: 'published' },
  { id: '3', title: 'How to choose your scrubs', slug: 'how-to-choose-scrubs', type: 'blog', status: 'draft' },
  { id: '4', title: 'Shipping & returns FAQ', slug: 'shipping-faq', type: 'faq', status: 'archived' },
]

const STATUS_TONE: Record<PageStatus, BadgeTone> = { published: 'green', draft: 'amber', archived: 'slate' }
const TYPE_LABEL: Record<PageType, string> = { page: 'Page', blog: 'Blog post', faq: 'FAQ' }

const NOT_CONNECTED_HINT = 'Not connected yet'

export default function ContentPagesManagement() {
  return (
    <PageContainer>
      <PageHeader
        title="Content Pages"
        description="Planned: static pages, blog posts and FAQ entries for the storefront."
        actions={
          <>
            <Badge tone="amber">Not connected yet</Badge>
            <Button icon={Plus} disabled title={NOT_CONNECTED_HINT}>
              Add page
            </Button>
          </>
        }
      />

      <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900" role="status">
        <Info className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-600" />
        <div className="min-w-0 text-sm">
          <p className="font-semibold">Not connected yet</p>
          <p className="mt-0.5 text-amber-800">
            Pages cannot be created, edited or deleted here. The rows below are examples only: they are not stored anywhere
            and do not exist on the storefront.
          </p>
        </div>
      </div>

      <Card className="mb-6">
        <CardHeader
          title="Looking for the homepage?"
          description="The hero, featured categories, featured products and the other homepage sections are edited on the Homepage screen, and those changes do go live."
          actions={
            <Link
              href="/admin/welcome-page"
              className="inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-ink px-4 text-sm font-medium text-white transition-colors hover:bg-char focus:outline-none focus-visible:ring-2 focus-visible:ring-pine focus-visible:ring-offset-2"
            >
              Edit the homepage
              <ArrowRight className="h-4 w-4" />
            </Link>
          }
          className="mb-0"
        />
      </Card>

      <TableWrapper>
        <table className={tableClassName}>
          <thead>
            <tr>
              <th className={thClassName}>Page (example)</th>
              <th className={thClassName}>Type</th>
              <th className={thClassName}>Status</th>
              <th className={`${thClassName} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {EXAMPLE_PAGES.map((page) => (
              <tr key={page.id} className="opacity-70">
                <td className={tdClassName}>
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-mist text-muted">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="max-w-[14rem] truncate font-medium text-ink sm:max-w-none">{page.title}</p>
                      <p className="max-w-[14rem] truncate text-xs text-muted sm:max-w-none">/{page.slug}</p>
                    </div>
                  </div>
                </td>
                <td className={tdClassName}>
                  <Badge tone="slate">{TYPE_LABEL[page.type]}</Badge>
                </td>
                <td className={tdClassName}>
                  <Badge tone={STATUS_TONE[page.status]} className="capitalize">
                    {page.status}
                  </Badge>
                </td>
                <td className={`${tdClassName} text-right`}>
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="sm" icon={Edit} disabled aria-label={`Edit ${page.title}`} title={NOT_CONNECTED_HINT} />
                    <Button variant="ghost" size="sm" icon={Trash2} disabled aria-label={`Delete ${page.title}`} title={NOT_CONNECTED_HINT} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrapper>
    </PageContainer>
  )
}
