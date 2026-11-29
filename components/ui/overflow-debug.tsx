"use client"

import { useEffect, useState } from 'react'

/**
 * Support tool, off unless the address ends with ?debug-overflow=1.
 * Lists anything on the page that is wider than the screen (the cause of
 * sideways scrolling on phones) and outlines it in red.
 */
export function OverflowDebug() {
  const [report, setReport] = useState<string[] | null>(null)

  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has('debug-overflow')) return

    const measure = () => {
      const viewport = document.documentElement.clientWidth
      const lines: string[] = [
        `screen ${viewport}px · page ${document.documentElement.scrollWidth}px · body ${document.body.scrollWidth}px`,
      ]
      document.querySelectorAll<HTMLElement>('body *').forEach((el) => {
        if (el.closest('[data-overflow-debug]')) return
        const rect = el.getBoundingClientRect()
        if (rect.width === 0 || rect.height === 0) return
        if (rect.right <= viewport + 1) return
        // Skip things that scroll inside their own box on purpose
        let parent = el.parentElement
        while (parent && parent !== document.body) {
          const overflowX = getComputedStyle(parent).overflowX
          if (overflowX !== 'visible') return
          parent = parent.parentElement
        }
        el.style.outline = '2px solid red'
        const name = `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').slice(0, 4).join('.') : ''}`
        lines.push(`${Math.round(rect.right - viewport)}px over: ${name} (${getComputedStyle(el).position})`)
      })
      if (lines.length === 1) lines.push('Nothing is wider than the screen.')
      setReport(lines.slice(0, 14))
    }

    const timer = setTimeout(measure, 2500)
    return () => clearTimeout(timer)
  }, [])

  if (!report) return null

  return (
    <div
      data-overflow-debug
      className="fixed inset-x-2 bottom-2 z-[200] max-h-[60vh] overflow-y-auto rounded-xl bg-black/90 p-3 font-mono text-[11px] leading-4 text-white"
    >
      {report.map((line, index) => (
        <p key={index} className="break-all">
          {line}
        </p>
      ))}
    </div>
  )
}
