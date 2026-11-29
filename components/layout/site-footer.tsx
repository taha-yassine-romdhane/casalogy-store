import Link from 'next/link'
import { SocialLinks } from './social-links'
import { NewsletterForm } from './newsletter-form'

const SHOP_LINKS = [
  { href: '/women', label: 'Women' },
  { href: '/men', label: 'Men' },
  { href: '/scrubs', label: 'Scrubs' },
  { href: '/hijebi-scrubs', label: 'Hijebi' },
  { href: '/lab-coats', label: 'Lab coats' },
]

const HELP_LINKS = [
  { href: '/contact', label: 'Contact us' },
  { href: '/shipping', label: 'Shipping & returns' },
  { href: '/size-guide', label: 'Size guide' },
  { href: '/faq', label: 'FAQ' },
  { href: '/about', label: 'Our story' },
  { href: '/community', label: 'Community' },
]

const LEGAL_LINKS = [
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
  { href: '/accessibility', label: 'Accessibility' },
]

function Column({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <h3 className="text-xs font-normal uppercase tracking-[0.15em] text-white/50">{title}</h3>
      <ul className="mt-4 space-y-3 text-sm">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="text-white hover:opacity-70 transition-opacity">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function SiteFooter() {
  return (
    <footer className="bg-night text-white">
      <div className="mx-auto max-w-[1320px] px-5 py-14">
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1.2fr]">
          <div>
            <p className="text-2xl font-black leading-8 tracking-[0.08em]" style={{ fontFamily: '"Arial Black", "Segoe UI Black", Arial, Helvetica, sans-serif' }}>CASALOGY</p>
            <p className="mt-4 max-w-xs text-sm leading-6 text-white/60">
              Thoughtful medical wear for the people who care for everyone else.
            </p>
          </div>
          <Column title="Shop" links={SHOP_LINKS} />
          <Column title="Help" links={HELP_LINKS} />
          <div>
            <h3 className="text-xs font-normal uppercase tracking-[0.15em] text-white/50">The Casalogy Edit</h3>
            <p className="mt-4 text-sm leading-6 text-white/60">New colors, fit advice, and useful offers.</p>
            <div className="mt-4 max-w-xs">
              <NewsletterForm variant="footer" source="footer" />
            </div>
            <SocialLinks className="mt-5" />
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-white/45 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} Casalogy Tunisia. All rights reserved.</p>
          <div className="flex gap-6">
            {LEGAL_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className="hover:text-white transition-colors">
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}
