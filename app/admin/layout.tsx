"use client"

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ExternalLink, Menu } from 'lucide-react'
import AdminSidebar, { findNavItem } from '@/components/admin/admin-sidebar'
import { ConfirmProvider, ToastProvider } from '@/components/admin/ui'

export interface AdminUser {
  firstName: string | null
  lastName: string | null
  email: string
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [user, setUser] = useState<AdminUser | null>(null)

  // Close the drawer whenever the route changes (covers back/forward navigation too).
  useEffect(() => {
    setSidebarOpen(false)
  }, [pathname])

  useEffect(() => {
    let cancelled = false
    fetch('/api/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.user) setUser(data.user)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const current = findNavItem(pathname)

  return (
    <ToastProvider>
      <ConfirmProvider>
        <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900">
          <AdminSidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} user={user} />

          <div className="flex min-w-0 flex-1 flex-col">
            {/* Mobile top bar */}
            <header className="flex h-14 flex-shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="-ml-2 rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                aria-label="Open navigation"
              >
                <Menu className="h-6 w-6" />
              </button>
              <span className="truncate text-sm font-semibold text-slate-900">{current?.name ?? 'Admin'}</span>
              <Link
                href="/"
                target="_blank"
                rel="noopener noreferrer"
                className="-mr-2 inline-flex items-center gap-1 rounded-lg p-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                Store
                <ExternalLink className="h-4 w-4" />
              </Link>
            </header>

            <main className="flex-1 overflow-y-auto overflow-x-hidden">{children}</main>
          </div>

          {/* Mobile overlay */}
          {sidebarOpen && (
            <div
              className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-[1px] lg:hidden"
              onClick={() => setSidebarOpen(false)}
              aria-hidden="true"
            />
          )}
        </div>
      </ConfirmProvider>
    </ToastProvider>
  )
}
