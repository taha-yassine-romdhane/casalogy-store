"use client"

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { X, Star, UserPlus, Sparkles } from 'lucide-react'

export function WelcomePopup() {
  const [isVisible, setIsVisible] = useState(false)
  const [isClosing, setIsClosing] = useState(false)

  useEffect(() => {
    const hasVisited = localStorage.getItem('casalogy_visited')
    if (!hasVisited) {
      const timer = setTimeout(() => {
        setIsVisible(true)
        localStorage.setItem('casalogy_visited', 'true')
      }, 1500)
      return () => clearTimeout(timer)
    }
  }, [])

  const handleClose = () => {
    setIsClosing(true)
    setTimeout(() => {
      setIsVisible(false)
      setIsClosing(false)
    }, 300)
  }

  if (!isVisible) return null

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] transition-opacity duration-300 ${isClosing ? 'opacity-0' : 'opacity-100'}`}
        onClick={handleClose}
      />

      {/* Popup — bottom sheet on mobile, centered dialog on desktop */}
      <div
        className={`
          fixed z-[101]
          inset-x-3 bottom-3
          sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2
          bg-white rounded-2xl shadow-2xl overflow-hidden
          w-auto sm:w-[420px]
          transition-all duration-300 ease-out
          ${isClosing
            ? 'opacity-0 translate-y-6 sm:translate-y-0 sm:scale-95'
            : 'opacity-100 translate-y-0 sm:scale-100'}
        `}
      >
        {/* Close */}
        <button
          onClick={handleClose}
          className="absolute top-3.5 right-3.5 z-10 p-1.5 rounded-full bg-black/10 hover:bg-black/20 transition-colors"
        >
          <X className="w-4 h-4 text-white" />
        </button>

        {/* Header banner */}
        <div className="bg-[#282828] px-6 pt-8 pb-7 text-center relative overflow-hidden">
          <div className="relative z-10">
            <div className="flex justify-center mb-3">
              <div className="bg-white/15 rounded-full p-3">
                <Sparkles className="w-7 h-7 text-white" />
              </div>
            </div>
            <h2 className="text-2xl font-bold text-white mb-2 leading-snug">
              Welcome to Casalogy ✨
            </h2>
            <p className="text-white/75 text-sm leading-relaxed max-w-xs mx-auto">
              We've upgraded our experience — discover the new collection crafted for Tunisia's healthcare professionals.
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-5">
          <div className="space-y-4 mb-6">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0 text-lg">
                🆕
              </div>
              <div>
                <p className="font-semibold text-[#282828] text-sm">Fresh New Collection</p>
                <p className="text-gray-500 text-xs mt-0.5">New styles and personalisation options — designed to make you stand out.</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="mt-0.5 w-9 h-9 rounded-xl bg-amber-50 flex items-center justify-center flex-shrink-0">
                <Star className="w-4 h-4 text-amber-500 fill-current" />
              </div>
              <div>
                <p className="font-semibold text-[#282828] text-sm">Love the design? Leave a ⭐</p>
                <p className="text-gray-500 text-xs mt-0.5">Your ratings help other students find the best scrubs.</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="mt-0.5 w-9 h-9 rounded-xl bg-green-50 flex items-center justify-center flex-shrink-0">
                <UserPlus className="w-4 h-4 text-green-600" />
              </div>
              <div>
                <p className="font-semibold text-[#282828] text-sm">Create a Free Account</p>
                <p className="text-gray-500 text-xs mt-0.5">Track orders, save favourites, and get 15% off as a medical student.</p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <Link
              href="/signup"
              onClick={handleClose}
              className="w-full bg-[#282828] text-white py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 hover:bg-gray-800 active:scale-[0.98] transition-all"
            >
              <UserPlus className="w-4 h-4" />
              Create Free Account
            </Link>
            <button
              onClick={handleClose}
              className="w-full border border-gray-200 text-gray-600 py-3 rounded-xl font-medium text-sm hover:bg-gray-50 active:scale-[0.98] transition-all"
            >
              Browse Collection
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
