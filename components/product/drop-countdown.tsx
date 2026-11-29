"use client"

import { useEffect, useState } from 'react'

function parts(msLeft: number) {
  const total = Math.max(0, Math.floor(msLeft / 1000))
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  }
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Ticks once a second until `dropAt`; returns null once the drop has happened. */
export function useDropCountdown(dropAt?: string | Date | null) {
  const target = dropAt ? new Date(dropAt).getTime() : NaN
  // Start as null so server and client render the same thing before the first tick.
  const [msLeft, setMsLeft] = useState<number | null>(null)

  useEffect(() => {
    if (Number.isNaN(target)) {
      setMsLeft(null)
      return
    }
    const tick = () => setMsLeft(target - Date.now())
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [target])

  if (msLeft === null || msLeft <= 0) return null
  return parts(msLeft)
}

/** Compact text countdown for badges, e.g. "2d 04:12:09". */
export function DropCountdownText({ dropAt }: { dropAt: string | Date }) {
  const left = useDropCountdown(dropAt)
  if (!left) return null
  return (
    <span className="tabular-nums">
      {left.days > 0 && `${left.days}d `}
      {pad(left.hours)}:{pad(left.minutes)}:{pad(left.seconds)}
    </span>
  )
}

/** Large countdown for the product page. */
export function DropCountdown({ dropAt }: { dropAt: string | Date }) {
  const left = useDropCountdown(dropAt)
  if (!left) return null

  const cells: Array<[string, number]> = [
    ['Days', left.days],
    ['Hours', left.hours],
    ['Min', left.minutes],
    ['Sec', left.seconds],
  ]

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
      <p className="text-sm font-semibold text-[#282828] mb-3">Drops in</p>
      <div className="grid grid-cols-4 gap-2 text-center">
        {cells.map(([label, value]) => (
          <div key={label} className="rounded-lg bg-[#282828] py-2 text-white">
            <div className="text-xl font-bold tabular-nums">{pad(value)}</div>
            <div className="text-[10px] uppercase tracking-wide text-gray-300">{label}</div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-gray-600">
        Available from {new Date(dropAt).toLocaleString()}. Ordering opens when the countdown ends.
      </p>
    </div>
  )
}
