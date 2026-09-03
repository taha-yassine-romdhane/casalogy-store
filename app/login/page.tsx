"use client"

import Link from "next/link"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Mail, Lock, Eye, EyeOff, ShieldCheck, Package, Tag } from "lucide-react"

interface LoginResponse {
  success: boolean
  user?: {
    id: string
    email: string
    firstName: string
    lastName: string
    role: 'CLIENT' | 'ADMIN'
    isStudent: boolean
    studentVerified: boolean
  }
  error?: string
}

export default function LoginPage() {
  const router = useRouter()
  const [showPassword, setShowPassword] = useState(false)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [rememberMe, setRememberMe] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, rememberMe }),
      })

      const data: LoginResponse = await response.json()

      if (response.ok && data.success && data.user) {
        setTimeout(() => {
          if (data.user?.role === 'ADMIN') {
            window.location.href = '/admin/dashboard'
          } else {
            window.location.href = '/'
          }
        }, 100)
      } else {
        setError(data.error || 'Incorrect email or password. Please try again.')
      }
    } catch {
      setError('Connection error. Please check your network and try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-[calc(100vh-72px)] bg-gray-50 flex flex-col lg:flex-row">

      {/* ── Left panel — branding (desktop only) ─────────────────────────── */}
      <div className="hidden lg:flex flex-col justify-center items-center bg-[#282828] w-[420px] xl:w-[480px] flex-shrink-0 p-12">
        <div className="max-w-xs w-full">
          <Link href="/" className="block mb-10">
            <span className="text-3xl font-black text-white tracking-wide">CASALOGY</span>
          </Link>

          <h2 className="text-2xl font-bold text-white mb-3 leading-snug">
            Your medical wear, your way.
          </h2>
          <p className="text-white/60 text-sm leading-relaxed mb-10">
            Sign in to access your orders, save favourites, and enjoy exclusive member perks.
          </p>

          <div className="space-y-5">
            {[
              { icon: Tag,         text: '15% student discount after verification' },
              { icon: Package,     text: 'Track all your orders in one place'       },
              { icon: ShieldCheck, text: 'Saved details for faster checkout'        },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-4">
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-4 h-4 text-white/80" />
                </div>
                <p className="text-white/70 text-sm">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Right panel — form ────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col justify-center items-center px-5 py-10 sm:py-16">
        <div className="w-full max-w-md">

          {/* Mobile brand header */}
          <div className="lg:hidden text-center mb-8">
            <Link href="/" className="inline-block mb-4">
              <span className="text-2xl font-black text-[#282828] tracking-wide">CASALOGY</span>
            </Link>
            <h1 className="text-2xl font-bold text-[#282828] mb-1">Welcome back</h1>
            <p className="text-gray-500 text-sm">Sign in to your account to continue</p>
          </div>

          {/* Desktop heading */}
          <div className="hidden lg:block mb-8">
            <h1 className="text-2xl font-bold text-[#282828] mb-1">Sign in</h1>
            <p className="text-gray-500 text-sm">Enter your details below</p>
          </div>

          {/* Error */}
          {error && (
            <div className="mb-6 px-4 py-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
              <span className="text-red-500 text-lg leading-none mt-0.5">⚠</span>
              <p className="text-red-700 text-sm">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email */}
            <div>
              <label htmlFor="email" className="block text-sm font-semibold text-gray-700 mb-2">
                Email address
              </label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-400 pointer-events-none" />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-11 pr-4 py-3.5 border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#282828]/20 focus:border-[#282828] text-gray-900 text-sm placeholder:text-gray-400 transition-all"
                  placeholder="yourname@example.com"
                  required
                  disabled={isLoading}
                  autoComplete="email"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="password" className="text-sm font-semibold text-gray-700">
                  Password
                </label>
                <Link href="/forgot-password" className="text-xs text-gray-500 hover:text-[#282828] transition-colors">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-400 pointer-events-none" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-11 pr-12 py-3.5 border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#282828]/20 focus:border-[#282828] text-gray-900 text-sm placeholder:text-gray-400 transition-all"
                  placeholder="Your password"
                  required
                  disabled={isLoading}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                  disabled={isLoading}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                </button>
              </div>
            </div>

            {/* Remember me */}
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <div className="relative">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="sr-only peer"
                  disabled={isLoading}
                />
                <div className="w-4.5 h-4.5 border-2 border-gray-300 rounded peer-checked:bg-[#282828] peer-checked:border-[#282828] transition-colors flex items-center justify-center">
                  {rememberMe && <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>}
                </div>
              </div>
              <span className="text-sm text-gray-600">Keep me signed in</span>
            </label>

            {/* Submit */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 bg-[#282828] text-white font-semibold text-sm rounded-xl hover:bg-gray-800 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed mt-2"
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"/></svg>
                  Signing in…
                </span>
              ) : 'Sign In'}
            </button>
          </form>

          {/* Divider */}
          <div className="my-6 flex items-center gap-3">
            <div className="flex-1 h-px bg-gray-200" />
            <span className="text-xs text-gray-400">New to Casalogy?</span>
            <div className="flex-1 h-px bg-gray-200" />
          </div>

          {/* Sign up CTA */}
          <Link
            href="/signup"
            className="w-full py-3.5 border-2 border-gray-200 text-[#282828] font-semibold text-sm rounded-xl hover:border-[#282828] hover:bg-gray-50 active:scale-[0.98] transition-all flex items-center justify-center"
          >
            Create a free account
          </Link>

          {/* Student note */}
          <div className="mt-5 px-4 py-3 bg-blue-50 rounded-xl flex items-center gap-3">
            <span className="text-xl">🎓</span>
            <p className="text-xs text-blue-700 leading-snug">
              <span className="font-semibold">Medical students</span> — get 15% off after verifying your student ID.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
