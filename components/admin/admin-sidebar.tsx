"use client"

import { useState } from 'react'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  Package,
  Users,
  ShoppingCart,
  Settings,
  LogOut,
  X,
  BarChart3,
  GraduationCap,
  Image as ImageIcon,
  Home,
  FolderTree,
  Palette,
  MessageSquare,
  FileText,
  Globe,
  Ticket,
  Star,
  ExternalLink,
  Loader2,
  Megaphone,
  Stamp,
  Minimize2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { AdminUser } from '@/app/admin/layout'

export interface NavItem {
  name: string
  href: string
  icon: React.ComponentType<{ className?: string }>
}

export interface NavSection {
  title: string
  items: NavItem[]
}

export const sidebarSections: NavSection[] = [
  {
    title: 'Overview',
    items: [
      { name: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
      { name: 'Analytics', href: '/admin/analytics', icon: BarChart3 },
    ],
  },
  {
    title: 'Catalog',
    items: [
      { name: 'Products', href: '/admin/products', icon: Package },
      { name: 'Categories', href: '/admin/categories', icon: FolderTree },
      { name: 'Colors & Sizes', href: '/admin/variants', icon: Palette },
      { name: 'Logos', href: '/admin/logos', icon: Stamp },
      { name: 'Reviews', href: '/admin/reviews', icon: Star },
    ],
  },
  {
    title: 'Sales',
    items: [
      { name: 'Orders', href: '/admin/orders', icon: ShoppingCart },
      { name: 'Promo Codes', href: '/admin/promo-codes', icon: Ticket },
      { name: 'Customers', href: '/admin/customers', icon: Users },
      { name: 'Student Verification', href: '/admin/student-verification', icon: GraduationCap },
      { name: 'Contact Messages', href: '/admin/messages', icon: MessageSquare },
    ],
  },
  {
    title: 'Website',
    items: [
      { name: 'Homepage', href: '/admin/welcome-page', icon: Home },
      { name: 'Community Page', href: '/admin/community', icon: Megaphone },
      { name: 'Content Pages', href: '/admin/content', icon: FileText },
      { name: 'Media Library', href: '/admin/images', icon: ImageIcon },
      { name: 'Image Compressor', href: '/admin/compress', icon: Minimize2 },
      { name: 'SEO', href: '/admin/seo', icon: Globe },
    ],
  },
  {
    title: 'System',
    items: [{ name: 'Settings', href: '/admin/settings', icon: Settings }],
  },
]

/** Returns the nav item that matches the current pathname (exact or nested route). */
export function findNavItem(pathname: string | null): NavItem | undefined {
  if (!pathname) return undefined
  for (const section of sidebarSections) {
    for (const item of section.items) {
      if (pathname === item.href || pathname.startsWith(item.href + '/')) return item
    }
  }
  return undefined
}

interface AdminSidebarProps {
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  user?: AdminUser | null
}

export default function AdminSidebar({ sidebarOpen, setSidebarOpen, user }: AdminSidebarProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [loggingOut, setLoggingOut] = useState(false)

  const handleLogout = async () => {
    setLoggingOut(true)
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
    } catch (error) {
      console.error('Logout error:', error)
    } finally {
      router.push('/login')
      router.refresh()
    }
  }

  const displayName = user ? [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email : null
  const initials = user
    ? ((user.firstName?.[0] ?? '') + (user.lastName?.[0] ?? '')).toUpperCase() || user.email[0].toUpperCase()
    : 'A'

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-slate-900 text-slate-300 shadow-xl transition-transform duration-300 ease-in-out',
        'lg:static lg:translate-x-0 lg:shadow-none lg:border-r lg:border-slate-800',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full',
      )}
      aria-label="Admin navigation"
    >
      {/* Brand */}
      <div className="flex h-14 flex-shrink-0 items-center justify-between border-b border-slate-800 px-5">
        <Link href="/admin/dashboard" className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-sm font-bold text-slate-900">C</div>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-wide text-white">CASALOGY</div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Admin panel</div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="-mr-2 rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 scrollbar-hide">
        {sidebarSections.map((section) => (
          <div key={section.title} className="mb-5">
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{section.title}</p>
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon
                const isActive = pathname === item.href || pathname?.startsWith(item.href + '/')
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white',
                      )}
                    >
                      <Icon
                        className={cn(
                          'h-4 w-4 flex-shrink-0 transition-colors',
                          isActive ? 'text-slate-900' : 'text-slate-500 group-hover:text-slate-200',
                        )}
                      />
                      <span className="truncate">{item.name}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="flex-shrink-0 border-t border-slate-800 p-3">
        <Link
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="mb-2 flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
        >
          <ExternalLink className="h-4 w-4 text-slate-500" />
          View store
        </Link>

        <div className="flex items-center gap-3 rounded-lg px-3 py-2">
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-semibold text-white">
            {initials}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-medium text-white">{displayName ?? 'Administrator'}</p>
            {user?.email && displayName !== user.email && (
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            )}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
            aria-label="Log out"
            title="Log out"
          >
            {loggingOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </aside>
  )
}
