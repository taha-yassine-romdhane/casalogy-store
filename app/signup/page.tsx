"use client"

import Link from "next/link"
import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  Mail, Lock, Eye, EyeOff, User, GraduationCap,
  FileImage, CheckCircle, Phone, MapPin, ChevronDown, ChevronUp
} from "lucide-react"

interface SignupResponse {
  success: boolean
  message?: string
  error?: string
  user?: unknown
}

export default function SignupPage() {
  const router = useRouter()
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [step, setStep] = useState<1 | 2>(1)
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    address: "",
    region: "",
    password: "",
    confirmPassword: "",
    isStudent: false,
    faculty: "",
    agreeToTerms: false,
  })
  const [idFront, setIdFront] = useState<File | null>(null)
  const [idBack, setIdBack] = useState<File | null>(null)

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target
    if (type === "checkbox") {
      setFormData(prev => ({ ...prev, [name]: (e.target as HTMLInputElement).checked }))
    } else {
      setFormData(prev => ({ ...prev, [name]: value }))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match.")
      return
    }
    setIsLoading(true)
    setError("")
    setSuccess("")

    try {
      const submitData = new FormData()
      Object.entries(formData).forEach(([key, value]) => {
        submitData.append(key, typeof value === 'boolean' ? String(value) : value)
      })
      if (formData.isStudent) {
        if (idFront) submitData.append('idFront', idFront)
        if (idBack) submitData.append('idBack', idBack)
      }

      const response = await fetch('/api/auth/signup', { method: 'POST', body: submitData })
      const data: SignupResponse = await response.json()

      if (response.ok && data.success) {
        setSuccess(data.message || 'Account created! Redirecting to sign in…')
        setTimeout(() => router.push('/login?message=Account created successfully! Please sign in.'), 2000)
      } else {
        setError(data.error || 'Failed to create account. Please try again.')
      }
    } catch {
      setError('Connection error. Please check your network.')
    } finally {
      setIsLoading(false)
    }
  }

  const TUNISIAN_REGIONS = [
    "Tunis","Ariana","Ben Arous","Manouba","Nabeul","Zaghouan","Bizerte",
    "Béja","Jendouba","Le Kef","Siliana","Kairouan","Kasserine","Sidi Bouzid",
    "Sousse","Monastir","Mahdia","Sfax","Gafsa","Tozeur","Kébili","Gabès","Médenine","Tataouine",
  ]

  const FACULTIES = [
    { value: "tunis",            label: "Faculty of Medicine – Tunis" },
    { value: "monastir",         label: "Faculty of Medicine – Monastir" },
    { value: "sousse",           label: "Faculty of Medicine – Sousse" },
    { value: "sfax",             label: "Faculty of Medicine – Sfax" },
    { value: "dental-monastir",  label: "Faculty of Dental Medicine – Monastir" },
    { value: "pharmacy-monastir",label: "Faculty of Pharmacy – Monastir" },
    { value: "nursing-tunis",    label: "ESSST – Tunis" },
    { value: "nursing-sousse",   label: "ESSST – Sousse" },
    { value: "nursing-sfax",     label: "ESSST – Sfax" },
    { value: "other",            label: "Other Medical Institution" },
  ]

  // Input class helper
  const inputCls = "w-full py-3.5 border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#282828]/20 focus:border-[#282828] text-gray-900 text-sm placeholder:text-gray-400 transition-all"

  return (
    <div className="min-h-[calc(100vh-72px)] bg-gray-50 flex flex-col items-center px-5 py-10 sm:py-14">
      <div className="w-full max-w-lg">

        {/* Header */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-block mb-4">
            <span className="text-2xl font-black text-[#282828] tracking-wide">CASALOGY</span>
          </Link>
          <h1 className="text-2xl font-bold text-[#282828] mb-1">Create your account</h1>
          <p className="text-gray-500 text-sm">Join thousands of healthcare professionals</p>
        </div>

        {/* Step indicator */}
        <div className="flex items-center gap-2 mb-8">
          {[1, 2].map((s) => (
            <div key={s} className={`flex items-center gap-2 flex-1 ${s < 2 ? 'flex-1' : ''}`}>
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 transition-colors ${step >= s ? 'bg-[#282828] text-white' : 'bg-gray-200 text-gray-500'}`}>
                {s}
              </div>
              <span className={`text-xs font-medium hidden sm:block ${step >= s ? 'text-[#282828]' : 'text-gray-400'}`}>
                {s === 1 ? 'Your details' : 'Contact & security'}
              </span>
              {s < 2 && <div className={`flex-1 h-px transition-colors ${step > s ? 'bg-[#282828]' : 'bg-gray-200'}`} />}
            </div>
          ))}
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8">

          {/* Errors / Success */}
          {error && (
            <div className="mb-5 px-4 py-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
              <span className="text-red-500 text-lg leading-none mt-0.5">⚠</span>
              <p className="text-red-700 text-sm">{error}</p>
            </div>
          )}
          {success && (
            <div className="mb-5 px-4 py-3 bg-green-50 border border-green-200 rounded-xl flex items-start gap-3">
              <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
              <p className="text-green-700 text-sm">{success}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">

            {/* ── Step 1: name + email + student toggle ── */}
            {step === 1 && (
              <>
                {/* Name */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">First name</label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                      <input name="firstName" type="text" value={formData.firstName} onChange={handleInputChange}
                        className={`${inputCls} pl-10`} placeholder="Ahmed" required />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Last name</label>
                    <input name="lastName" type="text" value={formData.lastName} onChange={handleInputChange}
                      className={`${inputCls} px-4`} placeholder="Ben Ali" required />
                  </div>
                </div>

                {/* Email */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Email address</label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                    <input name="email" type="email" value={formData.email} onChange={handleInputChange}
                      className={`${inputCls} pl-10`} placeholder="yourname@example.com" required autoComplete="email" />
                  </div>
                </div>

                {/* Student toggle */}
                <div className={`rounded-xl border-2 p-4 transition-colors cursor-pointer ${formData.isStudent ? 'border-[#282828] bg-gray-50' : 'border-gray-200'}`}
                  onClick={() => setFormData(p => ({ ...p, isStudent: !p.isStudent }))}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-blue-100 flex items-center justify-center flex-shrink-0">
                        <GraduationCap className="w-5 h-5 text-blue-600" />
                      </div>
                      <div>
                        <p className="font-semibold text-sm text-[#282828]">I'm a medical student</p>
                        <p className="text-xs text-gray-500 mt-0.5">Unlock 15% student discount</p>
                      </div>
                    </div>
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${formData.isStudent ? 'border-[#282828] bg-[#282828]' : 'border-gray-300'}`}>
                      {formData.isStudent && <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>}
                    </div>
                  </div>

                  {/* Student fields */}
                  {formData.isStudent && (
                    <div className="mt-4 pt-4 border-t border-gray-200 space-y-3" onClick={e => e.stopPropagation()}>
                      <select name="faculty" value={formData.faculty} onChange={handleInputChange}
                        className={`${inputCls} px-4`} required={formData.isStudent}>
                        <option value="">Select your medical faculty…</option>
                        {FACULTIES.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                      </select>

                      <div className="grid grid-cols-2 gap-3">
                        {[
                          { key: 'idFront', label: 'ID card — front', file: idFront, setter: setIdFront },
                          { key: 'idBack',  label: 'ID card — back',  file: idBack,  setter: setIdBack  },
                        ].map(({ key, label, file, setter }) => (
                          <label key={key} className="block cursor-pointer">
                            <input type="file" accept="image/*" className="hidden"
                              onChange={e => setter(e.target.files?.[0] || null)} />
                            <div className={`border-2 border-dashed rounded-xl p-3 text-center transition-colors ${file ? 'border-green-400 bg-green-50' : 'border-gray-200 hover:border-gray-400'}`}>
                              {file ? (
                                <div className="flex flex-col items-center gap-1">
                                  <CheckCircle className="w-5 h-5 text-green-500" />
                                  <span className="text-[10px] text-green-700 truncate w-full px-1">{file.name}</span>
                                </div>
                              ) : (
                                <div className="flex flex-col items-center gap-1">
                                  <FileImage className="w-5 h-5 text-gray-400" />
                                  <p className="text-[10px] text-gray-500">{label}</p>
                                </div>
                              )}
                            </div>
                          </label>
                        ))}
                      </div>
                      <p className="text-[11px] text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
                        You can skip this and verify later from your account settings.
                      </p>
                    </div>
                  )}
                </div>

                <button type="button" onClick={() => setStep(2)}
                  className="w-full py-3.5 bg-[#282828] text-white font-semibold text-sm rounded-xl hover:bg-gray-800 active:scale-[0.98] transition-all">
                  Continue →
                </button>
              </>
            )}

            {/* ── Step 2: contact + password + terms ── */}
            {step === 2 && (
              <>
                <button type="button" onClick={() => setStep(1)}
                  className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#282828] transition-colors mb-1 -mt-1">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
                  Back
                </button>

                {/* Phone */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Phone number</label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                    <input name="phone" type="tel" value={formData.phone} onChange={handleInputChange}
                      className={`${inputCls} pl-10`} placeholder="+216 20 000 000" required />
                  </div>
                </div>

                {/* Address */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Street address</label>
                  <div className="relative">
                    <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                    <input name="address" type="text" value={formData.address} onChange={handleInputChange}
                      className={`${inputCls} pl-10`} placeholder="123 Avenue Habib Bourguiba" required />
                  </div>
                </div>

                {/* Region */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Governorate</label>
                  <select name="region" value={formData.region} onChange={handleInputChange}
                    className={`${inputCls} px-4`} required>
                    <option value="">Select your governorate…</option>
                    {TUNISIAN_REGIONS.map(r => (
                      <option key={r} value={r.toLowerCase().replace(/\s+/g, '-').replace(/[éèê]/g,'e').replace(/[àâ]/g,'a')}>{r}</option>
                    ))}
                  </select>
                </div>

                {/* Password */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                    <input name="password" type={showPassword ? "text" : "password"} value={formData.password} onChange={handleInputChange}
                      className={`${inputCls} pl-10 pr-12`} placeholder="At least 8 characters" required minLength={8} autoComplete="new-password" />
                    <button type="button" tabIndex={-1} onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors">
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Confirm password */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Confirm password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                    <input name="confirmPassword" type={showConfirmPassword ? "text" : "password"} value={formData.confirmPassword} onChange={handleInputChange}
                      className={`${inputCls} pl-10 pr-12`} placeholder="Repeat your password" required autoComplete="new-password" />
                    <button type="button" tabIndex={-1} onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors">
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {formData.confirmPassword && formData.password !== formData.confirmPassword && (
                    <p className="text-xs text-red-500 mt-1.5">Passwords don't match</p>
                  )}
                </div>

                {/* Terms */}
                <label className="flex items-start gap-3 cursor-pointer select-none">
                  <div className="relative mt-0.5 flex-shrink-0">
                    <input type="checkbox" name="agreeToTerms" checked={formData.agreeToTerms} onChange={handleInputChange} className="sr-only peer" required />
                    <div className="w-4.5 h-4.5 border-2 border-gray-300 rounded peer-checked:bg-[#282828] peer-checked:border-[#282828] transition-colors flex items-center justify-center">
                      {formData.agreeToTerms && <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>}
                    </div>
                  </div>
                  <span className="text-sm text-gray-600 leading-snug">
                    I agree to the{" "}
                    <Link href="/terms" className="text-[#282828] font-medium hover:underline">Terms of Service</Link>
                    {" "}and{" "}
                    <Link href="/privacy" className="text-[#282828] font-medium hover:underline">Privacy Policy</Link>
                  </span>
                </label>

                <button type="submit" disabled={isLoading}
                  className="w-full py-3.5 bg-[#282828] text-white font-semibold text-sm rounded-xl hover:bg-gray-800 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                  {isLoading ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"/></svg>
                      Creating account…
                    </span>
                  ) : 'Create Account'}
                </button>
              </>
            )}
          </form>
        </div>

        {/* Sign in link */}
        <p className="text-center text-sm text-gray-500 mt-6">
          Already have an account?{" "}
          <Link href="/login" className="text-[#282828] font-semibold hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  )
}
