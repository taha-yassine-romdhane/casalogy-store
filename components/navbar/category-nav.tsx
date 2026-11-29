"use client"

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { ChevronDown } from 'lucide-react'

interface CategoryChild {
  id: string
  name: string
  slug: string
}

interface CategoryNode {
  id: string
  name: string
  slug: string
  children: CategoryChild[]
}

// ─── Desktop dropdown nav ────────────────────────────────────────────────────

export function CategoryNavDesktop() {
  const [tree, setTree] = useState<CategoryNode[]>([])
  const [open, setOpen] = useState<string | null>(null)
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    fetch('/api/categories')
      .then(r => r.json())
      .then(d => setTree(d.tree || []))
      .catch(() => {})
  }, [])

  const handleEnter = (id: string) => {
    if (leaveTimer.current) clearTimeout(leaveTimer.current)
    setOpen(id)
  }
  const handleLeave = () => {
    leaveTimer.current = setTimeout(() => setOpen(null), 120)
  }

  if (tree.length === 0) return null

  return (
    <div className="hidden lg:block border-t border-line">
      <div className="flex items-center justify-center gap-10 py-3">
        {tree.map(cat => (
          <div
            key={cat.id}
            className="relative"
            onMouseEnter={() => handleEnter(cat.id)}
            onMouseLeave={handleLeave}
          >
            {cat.children.length > 0 ? (
              <>
                <button
                  className={`flex items-center gap-1 text-sm font-medium text-ink transition-opacity ${
                    open === cat.id ? 'opacity-100' : 'hover:opacity-70'
                  }`}
                >
                  {cat.name}
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${open === cat.id ? 'rotate-180' : ''}`}
                  />
                </button>

                {/* Dropdown panel */}
                <div
                  className={`absolute top-full left-1/2 -translate-x-1/2 mt-3 bg-white border border-line rounded-xl shadow-xl overflow-hidden z-50 transition-all duration-200 origin-top ${
                    open === cat.id
                      ? 'opacity-100 scale-y-100 pointer-events-auto'
                      : 'opacity-0 scale-y-95 pointer-events-none'
                  }`}
                  style={{ minWidth: '190px' }}
                >
                  <div className="px-2 py-2">
                    <Link
                      href={`/category/${cat.slug}`}
                      className="block px-3 py-2 text-xs font-medium text-subtle uppercase tracking-wider hover:text-muted hover:bg-mist rounded-lg"
                      onClick={() => setOpen(null)}
                    >
                      View All {cat.name}
                    </Link>
                    <div className="my-1 border-t border-line" />
                    {cat.children.map(child => (
                      <Link
                        key={child.id}
                        href={`/category/${child.slug}`}
                        className="flex items-center px-3 py-2 text-sm text-ink hover:bg-mist rounded-lg transition-colors"
                        onClick={() => setOpen(null)}
                      >
                        {child.name}
                      </Link>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <Link
                href={`/category/${cat.slug}`}
                className="text-sm font-medium text-ink hover:opacity-70 transition-opacity"
              >
                {cat.name}
              </Link>
            )}
          </div>
        ))}

        <Link
          href="/size-guide"
          className="text-sm font-medium text-ink hover:opacity-70 transition-opacity"
        >
          Size Guide
        </Link>
      </div>
    </div>
  )
}

// ─── Mobile accordion nav ─────────────────────────────────────────────────────

interface CategoryNavMobileProps {
  onLinkClick?: () => void
}

export function CategoryNavMobile({ onLinkClick }: CategoryNavMobileProps) {
  const [tree, setTree] = useState<CategoryNode[]>([])
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/categories')
      .then(r => r.json())
      .then(d => setTree(d.tree || []))
      .catch(() => {})
  }, [])

  const toggle = (id: string) => setExpanded(prev => (prev === id ? null : id))
  const rowClass = 'flex min-h-12 w-full items-center justify-between gap-3 py-3 text-left text-base text-ink'

  if (tree.length === 0) return null

  return (
    <ul className="divide-y divide-line">
      {tree.map(cat => {
        const open = expanded === cat.id
        return (
          <li key={cat.id}>
            {cat.children.length > 0 ? (
              <>
                <button
                  type="button"
                  className={rowClass}
                  onClick={() => toggle(cat.id)}
                  aria-expanded={open}
                  aria-controls={`mobile-cat-${cat.id}`}
                >
                  <span>{cat.name}</span>
                  <ChevronDown className={`h-4 w-4 flex-shrink-0 text-subtle transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
                </button>
                <div
                  id={`mobile-cat-${cat.id}`}
                  hidden={!open}
                  className="mb-3 space-y-1 rounded-2xl bg-mist p-2"
                >
                  <Link
                    href={`/category/${cat.slug}`}
                    className="flex min-h-11 items-center rounded-xl px-3 text-sm text-pine"
                    onClick={onLinkClick}
                  >
                    All {cat.name.toLowerCase()}
                  </Link>
                  {cat.children.map(child => (
                    <Link
                      key={child.id}
                      href={`/category/${child.slug}`}
                      className="flex min-h-11 items-center rounded-xl px-3 text-sm text-ink active:bg-white"
                      onClick={onLinkClick}
                    >
                      {child.name}
                    </Link>
                  ))}
                </div>
              </>
            ) : (
              <Link href={`/category/${cat.slug}`} className={rowClass} onClick={onLinkClick}>
                {cat.name}
              </Link>
            )}
          </li>
        )
      })}
    </ul>
  )
}
