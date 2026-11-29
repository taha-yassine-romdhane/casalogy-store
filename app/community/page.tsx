"use client"

import { useState, useEffect } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Calendar, MapPin, Users, Loader2 } from 'lucide-react'

interface CommunitySection {
  id: string
  type: string
  title: string
  subtitle?: string | null
  description?: string | null
  imageUrl?: string | null
  imageUrls?: string[] | null
  eventDate?: string | null
  eventLocation?: string | null
  buttonText?: string | null
  buttonLink?: string | null
}

export default function CommunityPage() {
  const [sections, setSections] = useState<CommunitySection[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/community')
      .then(r => r.json())
      .then(d => setSections(d.sections || []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Page header — always shown */}
      <div className="bg-[#282828] text-white py-16 text-center px-4">
        <div className="inline-flex items-center justify-center w-14 h-14 bg-white/10 rounded-full mb-4">
          <Users className="w-7 h-7" />
        </div>
        <h1 className="text-4xl md:text-5xl font-bold mb-3">Our Community</h1>
        <p className="text-gray-300 max-w-xl mx-auto text-lg">
          Where Tunisia's medical community comes together — events, stories, and moments.
        </p>
      </div>

      {sections.length === 0 ? (
        <div className="text-center py-32 text-gray-400">
          <Users className="w-14 h-14 mx-auto mb-4 opacity-40" />
          <p className="text-xl font-medium">Coming soon</p>
          <p className="text-sm mt-1">Check back soon for events and community content.</p>
        </div>
      ) : (
        <div>
          {sections.map(s => {
            switch (s.type) {
              case 'HERO':     return <HeroSection    key={s.id} s={s} />
              case 'EVENT':    return <EventSection   key={s.id} s={s} />
              case 'GALLERY':  return <GallerySection key={s.id} s={s} />
              case 'TEXT':     return <TextSection    key={s.id} s={s} />
              case 'HIGHLIGHT':return <HighlightSection key={s.id} s={s} />
              default:         return null
            }
          })}
        </div>
      )}
    </div>
  )
}

// ─── Section renderers ────────────────────────────────────────────────────────

function HeroSection({ s }: { s: CommunitySection }) {
  return (
    <section className="relative h-[70vh] min-h-[400px] flex items-center justify-center overflow-hidden">
      {s.imageUrl ? (
        <Image src={s.imageUrl} alt={s.title} fill className="object-cover" priority />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-slate-800 to-slate-600" />
      )}
      <div className="absolute inset-0 bg-black/40" />
      <div className="relative z-10 text-center text-white px-6 max-w-3xl mx-auto">
        <h2 className="text-4xl md:text-6xl font-bold mb-4 leading-tight">{s.title}</h2>
        {s.subtitle && <p className="text-xl md:text-2xl text-white/90 mb-8">{s.subtitle}</p>}
        {s.buttonText && s.buttonLink && (
          <Link
            href={s.buttonLink}
            className="inline-block px-8 py-3 bg-white text-[#282828] font-semibold rounded-full hover:bg-gray-100 transition-colors"
          >
            {s.buttonText}
          </Link>
        )}
      </div>
    </section>
  )
}

function EventSection({ s }: { s: CommunitySection }) {
  const eventDate = s.eventDate ? new Date(s.eventDate) : null
  const isPast = eventDate ? eventDate < new Date() : false

  return (
    <section className="py-12 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
          <div className={`flex flex-col md:flex-row ${s.imageUrl ? '' : ''}`}>
            {s.imageUrl && (
              <div className="relative md:w-72 h-56 md:h-auto flex-shrink-0">
                <Image src={s.imageUrl} alt={s.title} fill className="object-cover" />
                {isPast && (
                  <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                    <span className="bg-white/90 text-gray-700 text-xs font-semibold px-3 py-1 rounded-full">Past Event</span>
                  </div>
                )}
              </div>
            )}
            <div className="flex-1 p-6 md:p-8">
              <div className="flex items-start justify-between gap-4 mb-3">
                <h3 className="text-2xl font-bold text-[#282828]">{s.title}</h3>
                {!isPast && (
                  <span className="flex-shrink-0 px-3 py-1 bg-orange-100 text-orange-700 text-xs font-semibold rounded-full">
                    Upcoming
                  </span>
                )}
              </div>

              {eventDate && (
                <div className="flex items-center gap-2 text-orange-600 mb-2">
                  <Calendar className="w-4 h-4" />
                  <span className="text-sm font-medium">
                    {eventDate.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                  </span>
                </div>
              )}
              {s.eventLocation && (
                <div className="flex items-center gap-2 text-gray-500 mb-4">
                  <MapPin className="w-4 h-4" />
                  <span className="text-sm">{s.eventLocation}</span>
                </div>
              )}
              {s.description && (
                <p className="text-gray-600 leading-relaxed mb-5">{s.description}</p>
              )}
              {s.buttonText && s.buttonLink && (
                <Link
                  href={s.buttonLink}
                  className="inline-block px-6 py-2.5 bg-[#282828] text-white rounded-lg hover:bg-gray-800 transition-colors text-sm font-medium"
                >
                  {s.buttonText}
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function GallerySection({ s }: { s: CommunitySection }) {
  const images = s.imageUrls || (s.imageUrl ? [s.imageUrl] : [])
  if (images.length === 0) return null

  return (
    <section className="py-12 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold text-[#282828] mb-2">{s.title}</h2>
          {s.subtitle && <p className="text-gray-500">{s.subtitle}</p>}
        </div>
        <div className={`grid gap-3 ${
          images.length === 1 ? 'grid-cols-1 max-w-2xl mx-auto' :
          images.length === 2 ? 'grid-cols-2' :
          images.length === 3 ? 'grid-cols-3' :
          'grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
        }`}>
          {images.map((url, i) => (
            <div key={i} className={`relative overflow-hidden rounded-xl ${
              images.length >= 4 && i === 0 ? 'col-span-2 row-span-2 aspect-square' : 'aspect-square'
            }`}>
              <Image src={url} alt={`${s.title} ${i + 1}`} fill className="object-cover hover:scale-105 transition-transform duration-500" />
            </div>
          ))}
        </div>
        {s.description && (
          <p className="text-center text-gray-500 mt-6 max-w-2xl mx-auto">{s.description}</p>
        )}
      </div>
    </section>
  )
}

function TextSection({ s }: { s: CommunitySection }) {
  return (
    <section className="py-14 px-4 bg-gray-50">
      <div className="max-w-3xl mx-auto text-center">
        <h2 className="text-3xl md:text-4xl font-bold text-[#282828] mb-4">{s.title}</h2>
        {s.subtitle && <p className="text-lg text-gray-500 mb-6">{s.subtitle}</p>}
        {s.description && (
          <p className="text-gray-600 leading-relaxed text-lg whitespace-pre-line">{s.description}</p>
        )}
        {s.buttonText && s.buttonLink && (
          <div className="mt-8">
            <Link href={s.buttonLink} className="inline-block px-8 py-3 bg-[#282828] text-white rounded-full hover:bg-gray-800 transition-colors font-medium">
              {s.buttonText}
            </Link>
          </div>
        )}
      </div>
    </section>
  )
}

function HighlightSection({ s }: { s: CommunitySection }) {
  return (
    <section className="py-12 px-4">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-col md:flex-row items-center gap-8 bg-gradient-to-br from-[#282828] to-slate-700 rounded-2xl overflow-hidden text-white p-8 md:p-12">
          {s.imageUrl && (
            <div className="relative w-full md:w-64 h-56 rounded-xl overflow-hidden flex-shrink-0">
              <Image src={s.imageUrl} alt={s.title} fill className="object-cover" />
            </div>
          )}
          <div className="flex-1 text-center md:text-left">
            <h2 className="text-3xl font-bold mb-3">{s.title}</h2>
            {s.subtitle && <p className="text-white/80 text-lg mb-4">{s.subtitle}</p>}
            {s.description && <p className="text-white/70 leading-relaxed mb-6">{s.description}</p>}
            {s.buttonText && s.buttonLink && (
              <Link href={s.buttonLink} className="inline-block px-6 py-3 bg-white text-[#282828] font-semibold rounded-lg hover:bg-gray-100 transition-colors">
                {s.buttonText}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
