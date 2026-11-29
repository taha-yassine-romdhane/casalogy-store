"use client"

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { ChevronDown, ChevronUp } from 'lucide-react'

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
    <div className="hidden lg:block border-t border-gray-200">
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
                  className={`flex items-center gap-1 text-sm font-medium text-[#282828] transition-opacity ${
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
                  className={`absolute top-full left-1/2 -translate-x-1/2 mt-3 bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden z-50 transition-all duration-200 origin-top ${
                    open === cat.id
                      ? 'opacity-100 scale-y-100 pointer-events-auto'
                      : 'opacity-0 scale-y-95 pointer-events-none'
                  }`}
                  style={{ minWidth: '190px' }}
                >
                  <div className="px-2 py-2">
                    <Link
                      href={`/category/${cat.slug}`}
                      className="block px-3 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wider hover:text-gray-600 hover:bg-gray-50 rounded-lg"
                      onClick={() => setOpen(null)}
                    >
                      View All {cat.name}
                    </Link>
                    <div className="my-1 border-t border-gray-100" />
                    {cat.children.map(child => (
                      <Link
                        key={child.id}
                        href={`/category/${child.slug}`}
                        className="flex items-center px-3 py-2 text-sm text-[#282828] hover:bg-gray-50 rounded-lg transition-colors"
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
                className="text-sm font-medium text-[#282828] hover:opacity-70 transition-opacity"
              >
                {cat.name}
              </Link>
            )}
          </div>
        ))}

        <Link
          href="/size-guide"
          className="text-sm font-medium text-[#282828] hover:opacity-70 transition-opacity"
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

  return (
    <div className="divide-y divide-gray-100">
      {tree.map(cat => (
        <div key={cat.id}>
          {cat.children.length > 0 ? (
            <>
              <button
                className="w-full flex items-center justify-between px-4 py-3.5 text-[#282828] font-medium"
                onClick={() => toggle(cat.id)}
              >
                <span>{cat.name}</span>
                {expanded === cat.id ? (
                  <ChevronUp className="w-4 h-4 text-gray-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-400" />
                )}
              </button>

              {/* Accordion children */}
              <div
                className={`overflow-hidden transition-all duration-200 ${
                  expanded === cat.id ? 'max-h-96' : 'max-h-0'
                }`}
              >
                <div className="bg-gray-50 px-4 pb-2">
                  <Link
                    href={`/category/${cat.slug}`}
                    className="block py-2.5 text-xs font-semibold text-gray-400 uppercase tracking-wider"
                    onClick={onLinkClick}
                  >
                    View All {cat.name}
                  </Link>
                  {cat.children.map(child => (
                    <Link
                      key={child.id}
                      href={`/category/${child.slug}`}
                      className="block py-2.5 pl-2 text-sm text-[#282828] border-l-2 border-gray-200 hover:border-[#282828] transition-colors"
                      onClick={onLinkClick}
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
              className="block px-4 py-3.5 text-[#282828] font-medium"
              onClick={onLinkClick}
            >
              {cat.name}
            </Link>
          )}
        </div>
      ))}

      <Link
        href="/size-guide"
        className="block px-4 py-3.5 text-[#282828] font-medium"
        onClick={onLinkClick}
      >
        Size Guide
      </Link>
    </div>
  )
}
