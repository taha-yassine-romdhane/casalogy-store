"use client"

import { useState, useEffect, useCallback, useRef } from 'react'
import Image from 'next/image'
import { Facebook, Instagram, MessageSquare, Phone, Play, ChevronLeft, ChevronRight, Quote, X } from 'lucide-react'

interface Testimonial {
  id: string
  name: string
  role: string
  content: string
  rating: number
  socialMediaSource?: string
  screenshotUrl?: string | null
  isActive: boolean
  sortOrder: number
}

const SOCIAL_META: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  facebook:  { label: 'Facebook',  color: 'text-blue-600',  icon: <Facebook  className="w-4 h-4" /> },
  instagram: { label: 'Instagram', color: 'text-pink-500',  icon: <Instagram className="w-4 h-4" /> },
  messenger: { label: 'Messenger', color: 'text-blue-500',  icon: <MessageSquare className="w-4 h-4" /> },
  whatsapp:  { label: 'WhatsApp',  color: 'text-green-500', icon: <Phone      className="w-4 h-4" /> },
  tiktok:    { label: 'TikTok',    color: 'text-gray-900',  icon: <Play       className="w-4 h-4" /> },
}

function SocialBadge({ platform }: { platform: string }) {
  const meta = SOCIAL_META[platform]
  if (!meta) return null
  return (
    <span className={`flex items-center gap-1.5 text-xs font-semibold ${meta.color}`}>
      {meta.icon}
      {meta.label}
    </span>
  )
}

function StarRow({ rating }: { rating: number }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map(i => (
        <svg
          key={i}
          className={`w-5 h-5 ${i <= rating ? 'text-yellow-400' : 'text-gray-200'} fill-current`}
          viewBox="0 0 20 20"
        >
          <path d="M10 15l-5.878 3.09 1.123-6.545L.489 6.91l6.572-.955L10 0l2.939 5.955 6.572.955-4.756 4.635 1.123 6.545z" />
        </svg>
      ))}
    </div>
  )
}

export function Testimonials() {
  const [testimonials, setTestimonials] = useState<Testimonial[]>([])
  const [loading, setLoading] = useState(true)
  const [current, setCurrent] = useState(0)
  const [fading, setFading] = useState(false)
  const [paused, setPaused] = useState(false)
  const [lightbox, setLightbox] = useState<string | null>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    fetch('/api/admin/homepage/testimonials')
      .then(r => r.ok ? r.json() : [])
      .then(data => setTestimonials(data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const goTo = useCallback((index: number) => {
    setFading(true)
    setTimeout(() => {
      setCurrent(index)
      setFading(false)
    }, 220)
  }, [])

  const handleNext = useCallback(() => {
    goTo((current + 1) % testimonials.length)
  }, [current, testimonials.length, goTo])

  const handlePrev = useCallback(() => {
    goTo((current - 1 + testimonials.length) % testimonials.length)
  }, [current, testimonials.length, goTo])

  useEffect(() => {
    if (testimonials.length <= 1 || paused) return
    intervalRef.current = setInterval(handleNext, 5000)
    return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
  }, [testimonials.length, paused, handleNext])

  // close lightbox on Escape
  useEffect(() => {
    if (!lightbox) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setLightbox(null) }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [lightbox])

  if (loading) {
    return (
      <section className="py-20 bg-gray-50">
        <div className="max-w-4xl mx-auto px-6">
          <div className="text-center mb-12 space-y-2">
            <div className="h-3 bg-gray-200 rounded w-24 mx-auto animate-pulse" />
            <div className="h-8 bg-gray-200 rounded w-72 mx-auto animate-pulse" />
          </div>
          <div className="bg-white rounded-2xl shadow-md p-10 animate-pulse space-y-4">
            <div className="h-4 bg-gray-200 rounded w-full" />
            <div className="h-4 bg-gray-200 rounded w-5/6" />
            <div className="h-4 bg-gray-200 rounded w-3/4" />
          </div>
        </div>
      </section>
    )
  }

  if (testimonials.length === 0) return null

  const t = testimonials[current]
  const hasScreenshot = !!t.screenshotUrl

  return (
    <>
      <section
        className="py-20 bg-gray-50 overflow-hidden"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div className="max-w-4xl mx-auto px-6">

          {/* Heading */}
          <div className="text-center mb-12">
            <p className="text-xs font-bold tracking-widest text-blue-600 uppercase mb-2">
              Testimonials
            </p>
            <h2 className="text-3xl lg:text-4xl font-bold text-[#282828]">
              What Our Customers Say
            </h2>
            <p className="mt-3 text-gray-500 text-sm">
              Trusted by medical professionals across Tunisia
            </p>
          </div>

          {/* Carousel wrapper */}
          <div className="relative">

            {/* Card */}
            <div
              className="transition-opacity duration-200"
              style={{ opacity: fading ? 0 : 1 }}
            >
              <div className="bg-white rounded-2xl shadow-md overflow-hidden flex flex-col md:flex-row">

                {/* Screenshot panel */}
                {hasScreenshot && (
                  <button
                    onClick={() => setLightbox(t.screenshotUrl!)}
                    className="md:w-56 lg:w-64 flex-shrink-0 relative bg-gray-100 overflow-hidden group"
                    style={{ minHeight: '220px' }}
                    aria-label="View screenshot"
                  >
                    <Image
                      src={t.screenshotUrl!}
                      alt={`Review screenshot from ${t.socialMediaSource || 'social media'}`}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                      sizes="256px"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-200 flex items-center justify-center">
                      <span className="opacity-0 group-hover:opacity-100 transition-opacity text-white text-xs font-semibold bg-black/60 px-3 py-1.5 rounded-full">
                        View screenshot
                      </span>
                    </div>
                  </button>
                )}

                {/* Text content */}
                <div className="flex-1 p-8 lg:p-10 flex flex-col justify-between gap-6">
                  <div>
                    <Quote className="w-9 h-9 text-blue-100 mb-4 fill-current" />
                    <StarRow rating={t.rating} />
                    <blockquote className="mt-4 text-gray-700 text-lg leading-relaxed">
                      &ldquo;{t.content}&rdquo;
                    </blockquote>
                  </div>

                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <p className="font-semibold text-[#282828]">{t.name}</p>
                      <p className="text-sm text-gray-500 mt-0.5">{t.role}</p>
                    </div>
                    {t.socialMediaSource && (
                      <SocialBadge platform={t.socialMediaSource} />
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Prev / Next arrows */}
            {testimonials.length > 1 && (
              <>
                <button
                  onClick={handlePrev}
                  aria-label="Previous"
                  className="absolute -left-4 lg:-left-7 top-1/2 -translate-y-1/2 w-11 h-11 bg-white border border-gray-100 shadow-md rounded-full flex items-center justify-center hover:bg-gray-50 transition-colors z-10"
                >
                  <ChevronLeft className="w-5 h-5 text-gray-700" />
                </button>
                <button
                  onClick={handleNext}
                  aria-label="Next"
                  className="absolute -right-4 lg:-right-7 top-1/2 -translate-y-1/2 w-11 h-11 bg-white border border-gray-100 shadow-md rounded-full flex items-center justify-center hover:bg-gray-50 transition-colors z-10"
                >
                  <ChevronRight className="w-5 h-5 text-gray-700" />
                </button>
              </>
            )}
          </div>

          {/* Dot indicators */}
          {testimonials.length > 1 && (
            <div className="flex justify-center items-center gap-2 mt-7">
              {testimonials.map((_, i) => (
                <button
                  key={i}
                  onClick={() => goTo(i)}
                  aria-label={`Testimonial ${i + 1}`}
                  className={`rounded-full transition-all duration-300 ${
                    i === current
                      ? 'w-7 h-2.5 bg-blue-600'
                      : 'w-2.5 h-2.5 bg-gray-300 hover:bg-gray-400'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Screenshot lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="relative max-w-sm w-full"
            onClick={e => e.stopPropagation()}
          >
            <Image
              src={lightbox}
              alt="Testimonial screenshot"
              width={420}
              height={800}
              className="w-full h-auto rounded-2xl shadow-2xl object-contain max-h-[85vh]"
            />
            <button
              onClick={() => setLightbox(null)}
              className="absolute -top-3 -right-3 w-9 h-9 bg-white rounded-full shadow-lg flex items-center justify-center hover:bg-gray-100 transition-colors"
              aria-label="Close"
            >
              <X className="w-4 h-4 text-gray-700" />
            </button>
          </div>
        </div>
      )}
    </>
  )
}
