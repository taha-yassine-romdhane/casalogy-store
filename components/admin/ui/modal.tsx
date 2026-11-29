"use client"

import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full'

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  '2xl': 'max-w-6xl',
  full: 'max-w-[95vw]',
}

export interface ModalProps {
  open: boolean
  onClose: () => void
  title?: React.ReactNode
  description?: React.ReactNode
  children: React.ReactNode
  /** Sticky footer, typically action buttons. */
  footer?: React.ReactNode
  size?: ModalSize
  /** Prevent closing by backdrop click / Escape (e.g. while a request is in flight). */
  locked?: boolean
  className?: string
  bodyClassName?: string
}

/**
 * Accessible modal dialog: closes on Escape and backdrop click, locks body scroll,
 * scrolls its own body when content is tall, and keeps header/footer visible.
 */
/** Open dialogs, oldest first. Escape closes only the last one. */
const openModals: symbol[] = []

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  locked = false,
  className,
  bodyClassName,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const token = Symbol('modal')
    openModals.push(token)

    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || openModals[openModals.length - 1] !== token) return
      if (!locked) {
        event.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('keydown', onKey)

    // Move focus into the dialog so keyboard users land in the right place.
    const focusable = panelRef.current?.querySelector<HTMLElement>(
      'input:not([type=hidden]), select, textarea, button:not([data-modal-close]), [href], [tabindex]:not([tabindex="-1"])',
    )
    ;(focusable ?? panelRef.current)?.focus({ preventScroll: true })

    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKey)
      const index = openModals.indexOf(token)
      if (index !== -1) openModals.splice(index, 1)
    }
  }, [open, locked, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (!locked && event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? 'admin-modal-title' : undefined}
        tabIndex={-1}
        className={cn(
          'admin-scale-in flex w-full flex-col bg-white shadow-2xl outline-none',
          'max-h-[92vh] rounded-t-2xl sm:max-h-[90vh] sm:rounded-xl',
          SIZE_CLASSES[size],
          className,
        )}
      >
        {(title || description) && (
          <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
            <div className="min-w-0">
              {title && (
                <h2 id="admin-modal-title" className="text-lg font-semibold text-ink">
                  {title}
                </h2>
              )}
              {description && <p className="mt-1 text-sm text-muted">{description}</p>}
            </div>
            <button
              type="button"
              data-modal-close
              onClick={onClose}
              disabled={locked}
              className="-m-2 rounded-lg p-2 text-subtle transition-colors hover:bg-mist hover:text-muted disabled:opacity-50"
              aria-label="Close dialog"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}
        <div className={cn('flex-1 overflow-y-auto px-6 py-5', bodyClassName)}>{children}</div>
        {footer && (
          <div className="flex flex-col-reverse gap-2 border-t border-line bg-[#f6f7f4] px-6 py-4 sm:flex-row sm:justify-end sm:gap-3 rounded-b-xl">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
