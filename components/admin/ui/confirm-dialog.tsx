"use client"

import { createContext, useCallback, useContext, useRef, useState } from 'react'
import { AlertTriangle, Info, Loader2 } from 'lucide-react'
import { Modal } from './modal'
import { cn } from '@/lib/utils'

export interface ConfirmOptions {
  title: string
  description?: React.ReactNode
  confirmLabel?: string
  cancelLabel?: string
  /** 'danger' renders a red confirm button; 'default' renders the dark brand button. */
  tone?: 'danger' | 'default'
  /**
   * Optional async action. If provided, the dialog shows a spinner while it runs and
   * closes when it resolves. If it throws, the dialog stays open and the error is rethrown
   * to the caller of `confirm()`.
   */
  onConfirm?: () => Promise<void> | void
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>

const ConfirmContext = createContext<ConfirmFn | null>(null)

interface PendingState extends ConfirmOptions {
  resolve: (value: boolean) => void
  reject: (reason: unknown) => void
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [pending, setPending] = useState<PendingState | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const busyRef = useRef(false)

  const confirm = useCallback<ConfirmFn>((options) => {
    return new Promise<boolean>((resolve, reject) => {
      setError(null)
      setPending({ ...options, resolve, reject })
    })
  }, [])

  const close = (result: boolean) => {
    if (busyRef.current) return
    pending?.resolve(result)
    setPending(null)
    setError(null)
  }

  const handleConfirm = async () => {
    if (!pending) return
    if (!pending.onConfirm) {
      close(true)
      return
    }
    busyRef.current = true
    setBusy(true)
    setError(null)
    try {
      await pending.onConfirm()
      busyRef.current = false
      setBusy(false)
      pending.resolve(true)
      setPending(null)
    } catch (err) {
      busyRef.current = false
      setBusy(false)
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    }
  }

  const tone = pending?.tone ?? 'default'
  const Icon = tone === 'danger' ? AlertTriangle : Info

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={pending !== null}
        onClose={() => close(false)}
        size="sm"
        locked={busy}
        footer={
          pending && (
            <>
              <button
                type="button"
                onClick={() => close(false)}
                disabled={busy}
                className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {pending.cancelLabel ?? 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={busy}
                className={cn(
                  'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-60',
                  tone === 'danger' ? 'bg-red-600 hover:bg-red-700' : 'bg-slate-900 hover:bg-slate-800',
                )}
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {pending.confirmLabel ?? 'Confirm'}
              </button>
            </>
          )
        }
      >
        {pending && (
          <div className="flex gap-4">
            <div
              className={cn(
                'flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full',
                tone === 'danger' ? 'bg-red-100 text-red-600' : 'bg-slate-100 text-slate-700',
              )}
            >
              <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-semibold text-slate-900">{pending.title}</h2>
              {pending.description && <div className="mt-1.5 text-sm text-slate-600">{pending.description}</div>}
              {error && (
                <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>
    </ConfirmContext.Provider>
  )
}

/**
 * Returns a function that opens a confirmation dialog and resolves to `true` when the
 * user confirms. Replaces `window.confirm`.
 *
 *   const confirm = useConfirm()
 *   if (await confirm({ title: 'Delete product?', tone: 'danger' })) { ... }
 */
export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext)
  if (!ctx) {
    throw new Error('useConfirm must be used inside <ConfirmProvider>')
  }
  return ctx
}
