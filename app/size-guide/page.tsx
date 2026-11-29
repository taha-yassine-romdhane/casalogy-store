"use client"

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Check, Info, Ruler } from 'lucide-react'
import { cn } from '@/lib/utils'
import { WhatsAppButton } from '@/components/ui/whatsapp-button'

type Dimension = 'chest' | 'waist' | 'hips' | 'inseam' | 'length' | 'shoulders'
type SizeChart = Record<string, Partial<Record<Dimension, string>>>
type GarmentKey = 'scrub-tops' | 'scrub-pants' | 'lab-coats'
type Unit = 'cm' | 'in'

/* All values are body measurements in centimetres. */
const scrubTopsChart: SizeChart = {
  XS: { chest: '81-86', shoulders: '38', length: '61' },
  S: { chest: '86-91', shoulders: '40', length: '63' },
  M: { chest: '91-97', shoulders: '42', length: '65' },
  L: { chest: '97-102', shoulders: '44', length: '67' },
  XL: { chest: '102-107', shoulders: '46', length: '69' },
  XXL: { chest: '107-112', shoulders: '48', length: '71' },
  XXXL: { chest: '112-117', shoulders: '50', length: '73' },
}

const scrubPantsChart: SizeChart = {
  XS: { waist: '66-71', hips: '86-91', inseam: '76' },
  S: { waist: '71-76', hips: '91-97', inseam: '79' },
  M: { waist: '76-81', hips: '97-102', inseam: '81' },
  L: { waist: '81-86', hips: '102-107', inseam: '84' },
  XL: { waist: '86-91', hips: '107-112', inseam: '86' },
  XXL: { waist: '91-97', hips: '112-117', inseam: '89' },
  XXXL: { waist: '97-102', hips: '117-122', inseam: '91' },
}

const labCoatsChart: SizeChart = {
  XS: { chest: '86-91', length: '91', shoulders: '40' },
  S: { chest: '91-97', length: '94', shoulders: '42' },
  M: { chest: '97-102', length: '97', shoulders: '44' },
  L: { chest: '102-107', length: '99', shoulders: '46' },
  XL: { chest: '107-112', length: '102', shoulders: '48' },
  XXL: { chest: '112-117', length: '104', shoulders: '50' },
  XXXL: { chest: '117-122', length: '107', shoulders: '52' },
}

const GARMENTS: Record<
  GarmentKey,
  { label: string; chart: SizeChart; columns: Dimension[]; inputs: { key: Dimension; required: boolean }[] }
> = {
  'scrub-tops': {
    label: 'Scrub tops',
    chart: scrubTopsChart,
    columns: ['chest', 'shoulders', 'length'],
    inputs: [{ key: 'chest', required: true }],
  },
  'scrub-pants': {
    label: 'Scrub pants',
    chart: scrubPantsChart,
    columns: ['waist', 'hips', 'inseam'],
    inputs: [
      { key: 'waist', required: true },
      { key: 'hips', required: false },
    ],
  },
  'lab-coats': {
    label: 'Lab coats',
    chart: labCoatsChart,
    columns: ['chest', 'shoulders', 'length'],
    inputs: [{ key: 'chest', required: true }],
  },
}

const DIMENSION_LABEL: Record<Dimension, string> = {
  chest: 'Chest',
  waist: 'Waist',
  hips: 'Hips',
  inseam: 'Inseam',
  length: 'Length',
  shoulders: 'Shoulders',
}

const HOW_TO_MEASURE = [
  { name: 'Chest', text: 'Measure around the fullest part of your chest, keeping the tape level.', tip: 'Stand straight, arms relaxed, breathe normally.' },
  { name: 'Waist', text: 'Measure around your natural waistline, the narrowest part of your torso.', tip: 'Usually just above the belly button.' },
  { name: 'Hips', text: 'Measure around the fullest part of your hips.', tip: 'Keep your feet together.' },
  { name: 'Inseam', text: 'Measure from the crotch down the inside of your leg to where the hem should sit.', tip: 'A pair of trousers that fits well is a good reference.' },
]

const TIPS = [
  'Use a soft measuring tape, snug but not tight.',
  'Measure over light clothing or underwear.',
  'Between two sizes? Take the larger one for a relaxed fit.',
  'Ask someone to help: it is more accurate.',
]

const CM_PER_INCH = 2.54
const toInches = (cm: number) => Math.round((cm / CM_PER_INCH) * 2) / 2

/** "81-86" -> [81, 86]; "38" -> [38, 38] */
function parseRange(value: string): [number, number] {
  const [min, max] = value.split('-').map(Number)
  return [min, max ?? min]
}

function formatValue(value: string | undefined, unit: Unit): string {
  if (!value) return '—'
  if (unit === 'cm') return value.replace('-', '–')
  const [min, max] = parseRange(value)
  return min === max ? String(toInches(min)) : `${toInches(min)}–${toInches(max)}`
}

type Match = { kind: 'size'; index: number } | { kind: 'below' } | { kind: 'above' }

/** Which size's range contains this measurement (in cm). A value on a boundary goes to the larger size. */
function matchSize(chart: SizeChart, dimension: Dimension, cm: number): Match | null {
  const ranges = Object.values(chart).map((row) => (row[dimension] ? parseRange(row[dimension]!) : null))
  if (ranges.some((range) => !range)) return null
  const first = ranges[0]!
  const last = ranges[ranges.length - 1]!
  if (cm < first[0]) return { kind: 'below' }
  if (cm > last[1]) return { kind: 'above' }
  for (let index = 0; index < ranges.length; index++) {
    const [min, max] = ranges[index]!
    const isLast = index === ranges.length - 1
    if (cm >= min && (cm < max || (isLast && cm <= max))) return { kind: 'size', index }
  }
  return null
}

export default function SizeGuidePage() {
  const [garment, setGarment] = useState<GarmentKey>('scrub-tops')
  const [unit, setUnit] = useState<Unit>('cm')
  const [values, setValues] = useState<Partial<Record<Dimension, string>>>({})

  const config = GARMENTS[garment]
  const sizes = Object.keys(config.chart)

  const result = useMemo(() => {
    const matches: { key: Dimension; match: Match }[] = []
    for (const input of config.inputs) {
      const raw = parseFloat((values[input.key] || '').replace(',', '.'))
      if (!Number.isFinite(raw) || raw <= 0) continue
      const cm = unit === 'cm' ? raw : raw * CM_PER_INCH
      const match = matchSize(config.chart, input.key, cm)
      if (match) matches.push({ key: input.key, match })
    }
    const required = config.inputs.find((input) => input.required)!
    const main = matches.find((m) => m.key === required.key)
    if (!main) return { status: 'empty' as const }
    if (main.match.kind === 'below') return { status: 'below' as const }
    if (main.match.kind === 'above') return { status: 'above' as const }

    // When a second measurement points to a bigger size, go with the bigger one
    let index = main.match.index
    let sizedUpBy: Dimension | null = null
    for (const other of matches) {
      if (other.key !== required.key && other.match.kind === 'size' && other.match.index > index) {
        index = other.match.index
        sizedUpBy = other.key
      }
      if (other.key !== required.key && other.match.kind === 'above') return { status: 'above' as const }
    }
    return { status: 'found' as const, size: sizes[index], sizedUpBy }
  }, [config, values, unit, sizes])

  const recommended = result.status === 'found' ? result.size : null

  const switchUnit = (next: Unit) => {
    if (next === unit) return
    // Convert what the customer already typed so they do not have to retype it
    setValues((current) => {
      const converted: Partial<Record<Dimension, string>> = {}
      for (const [key, raw] of Object.entries(current)) {
        const number = parseFloat((raw || '').replace(',', '.'))
        if (!Number.isFinite(number)) continue
        converted[key as Dimension] = String(
          next === 'in' ? Math.round((number / CM_PER_INCH) * 10) / 10 : Math.round(number * CM_PER_INCH),
        )
      }
      return converted
    })
    setUnit(next)
  }

  const segmentClass = (active: boolean) =>
    cn(
      'flex h-11 flex-1 items-center justify-center whitespace-nowrap rounded-full px-4 text-sm transition-colors',
      active ? 'bg-ink text-white' : 'text-ink hover:bg-white',
    )

  return (
    <div className="bg-paper">
      {/* Hero */}
      <section className="border-b border-[#e3e5e2] bg-[#f6f7f5]">
        <div className="mx-auto max-w-[1100px] px-4 py-10 lg:px-8 lg:py-14">
          <p className="text-xs uppercase tracking-[0.14em] text-[#64736c]">Find your fit</p>
          <h1 className="mt-3 text-4xl font-normal leading-10 tracking-[-0.045em] text-ink lg:text-5xl lg:leading-none">Size guide</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted">
            Pick what you are shopping for, enter one measurement, and we will show your size. It takes less than a minute.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-[1100px] px-4 py-8 lg:px-8 lg:py-12">
        {/* Step 1: garment */}
        <p className="text-xs uppercase tracking-[0.16em] text-moss">
          <span className="mr-2 text-[#87908a]">01</span>What are you shopping for?
        </p>
        <div role="tablist" aria-label="Garment" className="scrollbar-hide mt-3 flex gap-1 overflow-x-auto rounded-full bg-mist p-1">
          {(Object.keys(GARMENTS) as GarmentKey[]).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={garment === key}
              onClick={() => {
                setGarment(key)
                setValues({})
              }}
              className={segmentClass(garment === key)}
            >
              {GARMENTS[key].label}
            </button>
          ))}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[380px_1fr] lg:items-start">
          {/* Step 2: size finder */}
          <section aria-labelledby="finder-title" className="rounded-[22px] border border-line bg-white p-5 shadow-[0_1px_2px_rgba(31,41,39,0.04)] sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 id="finder-title" className="text-xs font-normal uppercase tracking-[0.16em] text-moss">
                <span className="mr-2 text-[#87908a]">02</span>Your measurements
              </h2>
              <div role="group" aria-label="Unit" className="flex rounded-full bg-mist p-0.5 text-xs">
                {(['cm', 'in'] as Unit[]).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={unit === option}
                    onClick={() => switchUnit(option)}
                    className={cn('h-8 w-11 rounded-full transition-colors', unit === option ? 'bg-ink text-white' : 'text-ink')}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {config.inputs.map((input) => (
                <div key={input.key}>
                  <label htmlFor={`measure-${input.key}`} className="mb-2 block text-sm text-[#39423e]">
                    {DIMENSION_LABEL[input.key]}
                    {!input.required && <span className="text-subtle"> (optional)</span>}
                  </label>
                  <div className="relative">
                    <input
                      id={`measure-${input.key}`}
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={values[input.key] || ''}
                      onChange={(e) => setValues((current) => ({ ...current, [input.key]: e.target.value }))}
                      placeholder={unit === 'cm' ? 'e.g. 92' : 'e.g. 36'}
                      className="h-12 w-full rounded-xl border border-field bg-white pl-4 pr-12 text-base text-ink placeholder:text-[#a1a7a2] focus:border-ink focus:outline-none"
                    />
                    <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-subtle">{unit}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Result updates as you type */}
            <div className="mt-5 rounded-2xl bg-[#edf3ef] p-4" aria-live="polite">
              <p className="text-xs uppercase tracking-[0.14em] text-[#64716c]">Your size</p>
              {result.status === 'found' ? (
                <div className="mt-3 flex items-center gap-4">
                  <span className="flex h-14 min-w-14 items-center justify-center rounded-2xl bg-ink px-3 text-xl text-white">{result.size}</span>
                  <p className="text-sm leading-6 text-ink">
                    We recommend <strong className="font-medium">{result.size}</strong> in {config.label.toLowerCase()}.
                    {result.sizedUpBy && (
                      <span className="block text-xs text-muted">
                        Sized up to fit your {DIMENSION_LABEL[result.sizedUpBy].toLowerCase()} comfortably.
                      </span>
                    )}
                  </p>
                </div>
              ) : (
                <p className="mt-3 flex items-start gap-2 text-sm leading-6 text-muted">
                  <Info className="mt-1 h-4 w-4 flex-shrink-0" />
                  {result.status === 'empty' && `Enter your ${DIMENSION_LABEL[config.inputs[0].key].toLowerCase()} measurement to see your size.`}
                  {result.status === 'below' && 'That is smaller than our smallest size. Message us and we will help you find the best option.'}
                  {result.status === 'above' && 'That is larger than our largest size. Message us and we will help you find the best option.'}
                </p>
              )}
            </div>

            {result.status === 'found' ? (
              <Link href="/shop" className="mt-4 flex h-12 items-center justify-center rounded-full bg-ink text-sm text-white transition-colors hover:bg-char">
                Shop in size {result.size}
              </Link>
            ) : (
              (result.status === 'below' || result.status === 'above') && (
                <WhatsAppButton message="Hello! I need help choosing my size." className="mt-4 w-full">
                  Ask us about your size
                </WhatsAppButton>
              )
            )}
          </section>

          {/* Step 3: chart */}
          <section aria-labelledby="chart-title" className="min-w-0 rounded-[22px] border border-line bg-white p-5 shadow-[0_1px_2px_rgba(31,41,39,0.04)] sm:p-6">
            <h2 id="chart-title" className="text-xs font-normal uppercase tracking-[0.16em] text-moss">
              <span className="mr-2 text-[#87908a]">03</span>
              {config.label} size chart
            </h2>
            <p className="mt-2 text-xs text-subtle">Body measurements in {unit === 'cm' ? 'centimetres' : 'inches'}.</p>

            <div className="mt-4 overflow-x-auto rounded-2xl border border-[#dfe1dc]">
              <table className="w-full min-w-[340px] border-collapse text-sm">
                <thead>
                  <tr className="bg-[#f6f7f5] text-left">
                    <th scope="col" className="sticky left-0 bg-[#f6f7f5] px-4 py-3 text-xs font-normal uppercase tracking-[0.1em] text-subtle">
                      Size
                    </th>
                    {config.columns.map((column) => (
                      <th key={column} scope="col" className="px-4 py-3 text-right text-xs font-normal uppercase tracking-[0.1em] text-subtle">
                        {DIMENSION_LABEL[column]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sizes.map((size) => {
                    const isMatch = size === recommended
                    return (
                      <tr key={size} className={cn('border-t border-[#dfe1dc]', isMatch && 'bg-[#edf7f2]')}>
                        <th
                          scope="row"
                          className={cn('sticky left-0 px-4 py-3.5 text-left font-normal text-ink', isMatch ? 'bg-[#edf7f2]' : 'bg-white')}
                        >
                          <span className="flex items-center gap-2">
                            {size}
                            {isMatch && (
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pine" title="Your size">
                                <Check className="h-3 w-3 text-white" />
                              </span>
                            )}
                          </span>
                        </th>
                        {config.columns.map((column) => (
                          <td key={column} className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums text-ink">
                            {formatValue(config.chart[size][column], unit)}
                          </td>
                        ))}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* How to measure */}
        <section aria-labelledby="measure-title" className="mt-14 border-t border-[#dfe1dc] pt-12">
          <p className="text-xs uppercase tracking-[0.16em] text-moss">Before you start</p>
          <h2 id="measure-title" className="mt-3 text-3xl font-normal leading-10 tracking-[-0.04em] text-ink lg:text-4xl">
            How to measure yourself
          </h2>

          <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_TO_MEASURE.map((point, index) => (
              <li key={point.name} className="rounded-2xl border border-[#e0e2dd] bg-white p-5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e6f0ec] text-sm text-pine">{index + 1}</span>
                <h3 className="mt-4 text-base font-normal text-ink">{point.name}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{point.text}</p>
                <p className="mt-3 text-xs leading-5 text-moss">{point.tip}</p>
              </li>
            ))}
          </ol>

          <div className="mt-3 rounded-2xl bg-[#fff8df] p-5">
            <p className="flex items-center gap-2 text-sm text-[#75551b]">
              <Ruler className="h-4 w-4" /> Good to know
            </p>
            <ul className="mt-3 grid gap-2 text-sm leading-6 text-[#75551b] sm:grid-cols-2">
              {TIPS.map((tip) => (
                <li key={tip} className="flex gap-2">
                  <span aria-hidden="true">·</span> {tip}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Help */}
        <section className="mt-14 rounded-[24px] bg-ink px-6 py-10 text-white lg:p-10">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-sage">Still not sure?</p>
              <h2 className="mt-2 text-3xl font-normal tracking-[-0.03em]">We will help you choose.</h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-white/75">
                Send us your measurements and the product you like. Exchanges are easy if the fit is not right.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row md:flex-col lg:flex-row">
              <WhatsAppButton message="Hello! I need help choosing my size." className="border-transparent bg-white hover:bg-mint">
                Chat on WhatsApp
              </WhatsAppButton>
              <Link
                href="/contact"
                className="flex items-center justify-center rounded-full border border-white/50 px-5 py-3 text-sm text-white transition-colors hover:bg-white/10"
              >
                Contact us
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
