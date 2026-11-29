"use client"

import { useState } from 'react'
import { ExternalLink, FileCode, Globe, Info, Share2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Card, CardHeader, Field, PageContainer, PageHeader, inputClassName } from '@/components/admin/ui'

/* ---------------------------------------------------------------------------
 * NOTE: This section has no backend yet (no Prisma model, no API route).
 * The form is shown read-only (inside a disabled <fieldset>) with example values
 * so the planned layout can be reviewed. Nothing here is loaded or saved.
 * ------------------------------------------------------------------------- */

type TabId = 'general' | 'social' | 'sitemap'

interface GeneralSeo {
  siteTitle: string
  titleSuffix: string
  metaDescription: string
  keywords: string
  canonicalUrl: string
  indexSite: boolean
}

interface SocialSeo {
  ogTitle: string
  ogDescription: string
  ogImage: string
  twitterCard: 'summary' | 'summary_large_image'
  twitterSite: string
  facebookAppId: string
}

interface SitemapSeo {
  sitemapEnabled: boolean
  includeProducts: boolean
  includeCategories: boolean
  includeContentPages: boolean
  changeFrequency: 'daily' | 'weekly' | 'monthly'
  robotsTxt: string
}

const SITE_URL = 'https://casalogy.tn'

const INITIAL_GENERAL: GeneralSeo = {
  siteTitle: 'Casalogy Tunisia - Premium Medical Wear for Healthcare Professionals',
  titleSuffix: ' | Casalogy',
  metaDescription:
    'Shop high-quality medical scrubs, lab coats, and healthcare apparel in Tunisia. Student discounts available. Fast delivery across Tunis, Sfax, Sousse.',
  keywords: 'medical scrubs tunisia, lab coats tunisia, healthcare clothing, medical wear, scrubs tunis, medical uniforms',
  canonicalUrl: SITE_URL,
  indexSite: true,
}

const INITIAL_SOCIAL: SocialSeo = {
  ogTitle: 'Casalogy Tunisia - Premium Medical Wear',
  ogDescription: 'Quality medical scrubs and healthcare apparel for professionals and students in Tunisia',
  ogImage: '/og-image.jpg',
  twitterCard: 'summary_large_image',
  twitterSite: '@CasalogyTunisia',
  facebookAppId: '',
}

const INITIAL_SITEMAP: SitemapSeo = {
  sitemapEnabled: true,
  includeProducts: true,
  includeCategories: true,
  includeContentPages: true,
  changeFrequency: 'weekly',
  robotsTxt: `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\nSitemap: ${SITE_URL}/sitemap.xml`,
}

const TABS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'general', label: 'General', icon: Globe },
  { id: 'social', label: 'Social', icon: Share2 },
  { id: 'sitemap', label: 'Sitemap & robots', icon: FileCode },
]

const TITLE_MAX = 60
const DESCRIPTION_MAX = 160

function PreviewNotice() {
  return (
    <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900" role="status">
      <Info className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-600" />
      <div className="text-sm">
        <p className="font-semibold">Not connected yet</p>
        <p className="mt-0.5 text-amber-800">
          This page cannot be edited or saved. The fields show example values, not what the live site uses: the site title,
          description, sitemap and robots.txt are currently fixed in the store&apos;s code.
        </p>
      </div>
    </div>
  )
}

function CharCount({ value, max }: { value: string; max: number }) {
  const over = value.length > max
  return (
    <span className={cn('text-xs tabular-nums', over ? 'font-medium text-red-600' : 'text-muted')}>
      {value.length}/{max}
    </span>
  )
}

function Toggle({
  id,
  label,
  description,
  checked,
  onChange,
}: {
  id: string
  label: string
  description?: string
  checked: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <label htmlFor={id} className="flex items-start justify-between gap-4 rounded-lg border border-line p-4">
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-muted">{description}</span>}
      </span>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-field text-ink focus:ring-pine"
      />
    </label>
  )
}

export default function SEOSettingsPage() {
  const [activeTab, setActiveTab] = useState<TabId>('general')

  const [general, setGeneral] = useState<GeneralSeo>(INITIAL_GENERAL)
  const [social, setSocial] = useState<SocialSeo>(INITIAL_SOCIAL)
  const [sitemap, setSitemap] = useState<SitemapSeo>(INITIAL_SITEMAP)

  const updateGeneral = <K extends keyof GeneralSeo>(key: K, value: GeneralSeo[K]) => {
    setGeneral((s) => ({ ...s, [key]: value }))
  }
  const updateSocial = <K extends keyof SocialSeo>(key: K, value: SocialSeo[K]) => {
    setSocial((s) => ({ ...s, [key]: value }))
  }
  const updateSitemap = <K extends keyof SitemapSeo>(key: K, value: SitemapSeo[K]) => {
    setSitemap((s) => ({ ...s, [key]: value }))
  }

  const previewTitle = general.siteTitle || 'Page title'
  const previewDescription = general.metaDescription || 'Meta description preview will appear here.'

  return (
    <PageContainer>
      <PageHeader
        title="SEO"
        description="Search engine and social sharing metadata for the storefront."
        actions={<Badge tone="amber">Not connected yet</Badge>}
      />

      <PreviewNotice />

      {/* Tabs */}
      <div className="mb-6 overflow-x-auto border-b border-line">
        <nav className="-mb-px flex gap-6" aria-label="SEO sections">
          {TABS.map((tab) => {
            const Icon = tab.icon
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-2 whitespace-nowrap border-b-2 px-1 py-3 text-sm font-medium transition-colors',
                  active ? 'border-ink text-ink' : 'border-transparent text-muted hover:border-field hover:text-ink',
                )}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            )
          })}
        </nav>
      </div>

      {/* Read-only: a disabled fieldset disables every input inside it. Links still work. */}
      <fieldset disabled className="m-0 min-w-0 border-0 p-0 [&_label]:cursor-not-allowed">
      {activeTab === 'general' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Default metadata" description="Used on pages that do not define their own title or description." />
            <div className="space-y-4">
              <Field label="Site title" htmlFor="seo-title" required hint="Recommended: 50–60 characters.">
                <input
                  id="seo-title"
                  type="text"
                  value={general.siteTitle}
                  onChange={(e) => updateGeneral('siteTitle', e.target.value)}
                  className={inputClassName}
                />
                <div className="mt-1 flex justify-end">
                  <CharCount value={general.siteTitle} max={TITLE_MAX} />
                </div>
              </Field>
              <Field label="Title suffix" htmlFor="seo-suffix" hint="Appended to product and category page titles.">
                <input
                  id="seo-suffix"
                  type="text"
                  value={general.titleSuffix}
                  onChange={(e) => updateGeneral('titleSuffix', e.target.value)}
                  className={inputClassName}
                />
              </Field>
              <Field label="Meta description" htmlFor="seo-desc" hint="Recommended: 150–160 characters.">
                <textarea
                  id="seo-desc"
                  rows={3}
                  value={general.metaDescription}
                  onChange={(e) => updateGeneral('metaDescription', e.target.value)}
                  className={`${inputClassName} resize-y`}
                />
                <div className="mt-1 flex justify-end">
                  <CharCount value={general.metaDescription} max={DESCRIPTION_MAX} />
                </div>
              </Field>
              <Field label="Keywords" htmlFor="seo-keywords" hint="Comma-separated. Most search engines ignore this, but some directories use it.">
                <input
                  id="seo-keywords"
                  type="text"
                  value={general.keywords}
                  onChange={(e) => updateGeneral('keywords', e.target.value)}
                  className={inputClassName}
                />
              </Field>
              <Field label="Canonical URL" htmlFor="seo-canonical" hint="Base URL used for canonical links and the sitemap.">
                <input
                  id="seo-canonical"
                  type="url"
                  value={general.canonicalUrl}
                  onChange={(e) => updateGeneral('canonicalUrl', e.target.value)}
                  placeholder="https://"
                  className={inputClassName}
                />
              </Field>
              <Toggle
                id="seo-index"
                label="Allow search engines to index the site"
                description="When off, every page gets a noindex tag. Useful while the store is not public yet."
                checked={general.indexSite}
                onChange={(v) => updateGeneral('indexSite', v)}
              />
            </div>
          </Card>

          <Card>
            <CardHeader title="Search preview" description="How these example values would look in Google results." />
            <div className="rounded-lg border border-line bg-[#f6f7f4] p-4">
              <p className="truncate text-xs text-pine">{general.canonicalUrl || SITE_URL}</p>
              <p className="mt-1 line-clamp-2 text-base font-medium text-pine">{previewTitle}</p>
              <p className="mt-1 line-clamp-3 text-sm text-muted">{previewDescription}</p>
            </div>
            <p className="mt-3 text-xs text-muted">Titles longer than {TITLE_MAX} and descriptions longer than {DESCRIPTION_MAX} characters are usually truncated.</p>
          </Card>
        </div>
      )}

      {activeTab === 'social' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Open Graph & Twitter" description="Controls how links look when shared on Facebook, WhatsApp, X and others." />
            <div className="space-y-4">
              <Field label="Share title" htmlFor="og-title">
                <input id="og-title" type="text" value={social.ogTitle} onChange={(e) => updateSocial('ogTitle', e.target.value)} className={inputClassName} />
              </Field>
              <Field label="Share description" htmlFor="og-desc">
                <textarea
                  id="og-desc"
                  rows={3}
                  value={social.ogDescription}
                  onChange={(e) => updateSocial('ogDescription', e.target.value)}
                  className={`${inputClassName} resize-y`}
                />
              </Field>
              <Field label="Share image URL" htmlFor="og-image" hint="Recommended size 1200×630 px.">
                <input id="og-image" type="text" value={social.ogImage} onChange={(e) => updateSocial('ogImage', e.target.value)} className={inputClassName} />
              </Field>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Twitter card type" htmlFor="tw-card">
                  <select
                    id="tw-card"
                    value={social.twitterCard}
                    onChange={(e) => updateSocial('twitterCard', e.target.value as SocialSeo['twitterCard'])}
                    className={inputClassName}
                  >
                    <option value="summary_large_image">Summary with large image</option>
                    <option value="summary">Summary</option>
                  </select>
                </Field>
                <Field label="Twitter / X handle" htmlFor="tw-site">
                  <input id="tw-site" type="text" value={social.twitterSite} onChange={(e) => updateSocial('twitterSite', e.target.value)} placeholder="@yourstore" className={inputClassName} />
                </Field>
              </div>
              <Field label="Facebook App ID" htmlFor="fb-app" hint="Optional. Needed for Facebook Insights on shared links.">
                <input id="fb-app" type="text" value={social.facebookAppId} onChange={(e) => updateSocial('facebookAppId', e.target.value)} className={inputClassName} />
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader title="Share preview" />
            <div className="overflow-hidden rounded-lg border border-line">
              <div className="flex aspect-[1.91/1] items-center justify-center break-all bg-mist px-2 text-center text-xs text-subtle">
                {social.ogImage ? social.ogImage : 'No image'}
              </div>
              <div className="bg-[#f6f7f4] p-3">
                <p className="text-[11px] uppercase tracking-wide text-muted">{(general.canonicalUrl || SITE_URL).replace(/^https?:\/\//, '')}</p>
                <p className="mt-0.5 line-clamp-1 text-sm font-semibold text-ink">{social.ogTitle || 'Share title'}</p>
                <p className="line-clamp-2 text-xs text-muted">{social.ogDescription || 'Share description'}</p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {activeTab === 'sitemap' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Sitemap"
              description="Which URLs are listed for search engines."
              actions={
                <a
                  href="/sitemap.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
                >
                  Open the live sitemap.xml
                  <ExternalLink className="h-4 w-4" />
                </a>
              }
            />
            <div className="space-y-3">
              <Toggle id="sm-enabled" label="Generate sitemap.xml" checked={sitemap.sitemapEnabled} onChange={(v) => updateSitemap('sitemapEnabled', v)} />
              <Toggle id="sm-products" label="Include product pages" checked={sitemap.includeProducts} onChange={(v) => updateSitemap('includeProducts', v)} />
              <Toggle id="sm-categories" label="Include category pages" checked={sitemap.includeCategories} onChange={(v) => updateSitemap('includeCategories', v)} />
              <Toggle id="sm-content" label="Include content pages" checked={sitemap.includeContentPages} onChange={(v) => updateSitemap('includeContentPages', v)} />
              <Field label="Change frequency" htmlFor="sm-freq" hint="Hint for crawlers about how often pages change.">
                <select
                  id="sm-freq"
                  value={sitemap.changeFrequency}
                  onChange={(e) => updateSitemap('changeFrequency', e.target.value as SitemapSeo['changeFrequency'])}
                  className={inputClassName}
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="robots.txt"
              description="Tells crawlers which paths they may visit."
              actions={
                <a
                  href="/robots.txt"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
                >
                  Open the live robots.txt
                  <ExternalLink className="h-4 w-4" />
                </a>
              }
            />
            <Field label="robots.txt content" htmlFor="robots">
              <textarea
                id="robots"
                rows={10}
                spellCheck={false}
                value={sitemap.robotsTxt}
                onChange={(e) => updateSitemap('robotsTxt', e.target.value)}
                className={`${inputClassName} resize-y font-mono text-xs leading-relaxed`}
              />
            </Field>
            <p className="mt-2 text-xs text-muted">Keep /admin/ and /api/ disallowed so private pages are never indexed.</p>
          </Card>
        </div>
      )}
      </fieldset>
    </PageContainer>
  )
}
