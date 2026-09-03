"use client"

import Link from "next/link"
import { useState, useEffect } from "react"

interface HeroData {
  title: string
  subtitle: string
  buttonText: string
  buttonLink: string
  mediaType: 'image' | 'video'
  mediaUrl: string
  mediaUrls?: string[]
}

export function HeroSection() {
  const [heroData, setHeroData] = useState<HeroData | null>(null)
  const [loading, setLoading] = useState(true)
  const [currentFeatureIndex, setCurrentFeatureIndex] = useState(0)

  useEffect(() => {
    fetchHeroData()
  }, [])

  // Animation for feature strips light bond
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentFeatureIndex((prev) => (prev + 1) % 2)
    }, 2000) // Move light bond every 2 seconds

    return () => clearInterval(interval)
  }, [])

  const fetchHeroData = async () => {
    try {
      const response = await fetch('/api/admin/homepage/hero')
      if (response.ok) {
        const data = await response.json()
        setHeroData(data)
      }
    } catch (error) {
      console.error('Error fetching hero data:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <section className="relative h-[600px] lg:h-[700px] bg-[#282828]">
        <div className="absolute inset-0 animate-pulse opacity-50" />
      </section>
    )
  }

  const data = heroData || {
    title: "Medical Wear\nDesigned for\nTunisia's Heroes",
    subtitle: "Premium scrubs and lab coats for medical students and healthcare professionals. Comfort meets professionalism.",
    buttonText: "SHOP NOW",
    buttonLink: "/products",
    mediaType: 'image' as const,
    mediaUrl: "/hero-bg.jpg",
    mediaUrls: []
  }

  const formatTitle = (title: string) => {
    const parts = title.split('\n')
    if (parts.length > 1) {
      return (
        <>
          {parts.map((part, index) => {
            const isHighlighted = part.toLowerCase().includes('tunisia') || part.toLowerCase().includes('heroes')
            return (
              <span key={index}>
                {isHighlighted ? (
                  <span className="text-blue-600">{part}</span>
                ) : (
                  part
                )}
                {index < parts.length - 1 && <br />}
              </span>
            )
          })}
        </>
      )
    }
    return title
  }

  return (
    <>
      {/* Mobile Only Hero Section */}
      <section className="md:hidden relative bg-[#282828] overflow-hidden">
        {/* Subtle grain pattern overlay */}
        <div className="absolute inset-0 opacity-5" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '24px 24px' }} />
        {/* Accent gradient */}
        <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-gradient-to-t from-black/30 to-transparent pointer-events-none" />

        <div className="relative z-10 px-5 pt-8 pb-6 text-center">
          <h1 className="text-3xl font-black mb-3 text-white leading-[1.15] tracking-tight">
            {formatTitle(data.title)}
          </h1>
          <p className="text-xs mb-6 text-gray-400 leading-relaxed max-w-xs mx-auto">
            {data.subtitle}
          </p>

          <Link
            href="/scrubs"
            className="inline-flex items-center justify-center px-8 py-3 bg-white text-[#282828] font-bold text-sm hover:bg-gray-100 active:scale-[0.98] transition-all rounded-full shadow-lg"
          >
            SHOP NOW
          </Link>
        </div>

        {/* Feature strip — mobile */}
        <div className="relative z-10 grid grid-cols-2 border-t border-white/10">
          <div className="px-4 py-3 text-center border-r border-white/10">
            <p className="text-white/90 text-xs font-semibold">Free Shipping</p>
            <p className="text-white/50 text-[11px]">Orders over 200 TND</p>
          </div>
          <div className="px-4 py-3 text-center">
            <p className="text-white/90 text-xs font-semibold">Made in Tunisia</p>
            <p className="text-white/50 text-[11px]">Local manufacturing</p>
          </div>
        </div>
      </section>

      {/* Desktop Only Hero Section */}
      <section className="hidden md:block relative">
        <div className="relative h-[420px] lg:h-[500px] bg-[#282828] overflow-hidden">
          {/* Content */}
          <div className="relative z-10 h-full hidden md:flex items-center justify-center">
            <div className="max-w-[1920px] mx-auto px-4 lg:px-8 w-full">
              <div className="max-w-4xl mx-auto text-center">
                <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-7xl font-bold mb-4 sm:mb-6 text-white leading-tight">
                  {formatTitle(data.title)}
                </h1>
                <p className="text-base sm:text-lg md:text-xl mb-6 sm:mb-8 max-w-2xl mx-auto text-gray-300 px-4">
                  {data.subtitle}
                </p>
                <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center px-4">
                  <Link
                    href="/scrubs"
                    className="inline-block px-6 sm:px-8 py-3 sm:py-4 bg-white text-[#282828] font-medium text-center hover:bg-gray-100 transition-colors text-sm sm:text-base"
                  >
                    SHOP NOW
                  </Link>
                  <Link
                    href="/size-guide"
                    className="inline-block px-6 sm:px-8 py-3 sm:py-4 bg-transparent text-white font-medium text-center border-2 border-white hover:bg-white hover:text-[#282828] transition-colors text-sm sm:text-base"
                  >
                    SIZE GUIDE
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Feature Strips - Hidden on mobile */}
        <div className="relative hidden md:grid md:grid-cols-2 bg-white overflow-hidden">
        {/* Animated light bond */}
        <div
          className="absolute top-0 h-1 w-1/2 bg-gradient-to-r from-transparent via-gray-600 to-transparent transition-transform duration-1000 ease-in-out"
          style={{
            transform: `translateX(${currentFeatureIndex * 100}%)`,
            boxShadow: '0 0 8px rgba(107, 114, 128, 0.6)'
          }}
        ></div>

        <div className="py-4 px-6 text-center border-b md:border-b-0 md:border-r border-gray-200">
          <h3 className="font-bold text-sm text-gray-900">Free Shipping</h3>
          <p className="text-gray-500 text-xs mt-0.5">On orders over 200 TND</p>
        </div>
        <div className="py-4 px-6 text-center">
          <h3 className="font-bold text-sm text-gray-900">Made in Tunisia</h3>
          <p className="text-gray-500 text-xs mt-0.5">Supporting local manufacturing</p>
        </div>
        </div>
      </section>
    </>
  )
}