"use client"

import { useState, useEffect, useRef } from 'react'
import { Filter, Grid3X3, List, X, Check, SlidersHorizontal, ChevronDown } from 'lucide-react'

const SORT_OPTIONS = [
  { value: 'featured',   label: 'Featured' },
  { value: 'price-low',  label: 'Price: Low to High' },
  { value: 'price-high', label: 'Price: High to Low' },
  { value: 'rating',     label: 'Highest Rated' },
  { value: 'newest',     label: 'Newest' },
]

export interface FilterControlsProps {
  colors: Array<{ name: string; code: string }>
  sizes: string[]
  filterColor: string
  filterSize: string
  sortBy: string
  viewMode: 'grid' | 'list'
  totalCount: number
  filteredCount: number
  onColorChange: (v: string) => void
  onSizeChange: (v: string) => void
  onSortChange: (v: string) => void
  onViewModeChange: (v: 'grid' | 'list') => void
}

export function FilterControls({
  colors,
  sizes,
  filterColor,
  filterSize,
  sortBy,
  viewMode,
  totalCount,
  filteredCount,
  onColorChange,
  onSizeChange,
  onSortChange,
  onViewModeChange,
}: FilterControlsProps) {
  const [sheetOpen, setSheetOpen] = useState(false)
  // draft state — applied only when user taps "Show results"
  const [draftColor, setDraftColor] = useState(filterColor)
  const [draftSize, setDraftSize] = useState(filterSize)
  const [draftSort, setDraftSort] = useState(sortBy)
  const sheetRef = useRef<HTMLDivElement>(null)

  const activeCount = (filterColor ? 1 : 0) + (filterSize ? 1 : 0)

  // Sync draft whenever sheet opens
  const openSheet = () => {
    setDraftColor(filterColor)
    setDraftSize(filterSize)
    setDraftSort(sortBy)
    setSheetOpen(true)
  }

  const closeSheet = () => setSheetOpen(false)

  const applyFilters = () => {
    onColorChange(draftColor)
    onSizeChange(draftSize)
    onSortChange(draftSort)
    closeSheet()
  }

  const clearAll = () => {
    setDraftColor('')
    setDraftSize('')
    setDraftSort('featured')
  }

  const clearApplied = () => {
    onColorChange('')
    onSizeChange('')
    onSortChange('featured')
  }

  // Lock body scroll when sheet is open
  useEffect(() => {
    if (sheetOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => { document.body.style.overflow = '' }
  }, [sheetOpen])

  // ESC to close
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') closeSheet() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const sortLabel = SORT_OPTIONS.find(o => o.value === sortBy)?.label ?? 'Sort'
  const draftActiveCount = (draftColor ? 1 : 0) + (draftSize ? 1 : 0)

  return (
    <>
      {/* ── MOBILE BAR (< sm) ─────────────────────────────────────────── */}
      <div className="sm:hidden bg-white border-b border-gray-200 sticky top-0 z-30 shadow-sm">
        <div className="flex items-center gap-2 px-4 py-3">
          {/* Filter button */}
          <button
            onClick={openSheet}
            className={`flex items-center gap-2 flex-1 px-4 py-2.5 rounded-xl border font-medium text-sm transition-all ${
              activeCount > 0
                ? 'bg-[#282828] text-white border-[#282828]'
                : 'bg-white text-[#282828] border-gray-300'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters
            {activeCount > 0 && (
              <span className="ml-auto flex items-center justify-center w-5 h-5 rounded-full bg-white text-[#282828] text-[11px] font-bold">
                {activeCount}
              </span>
            )}
          </button>

          {/* Sort compact select */}
          <div className="relative flex-1">
            <select
              value={sortBy}
              onChange={e => onSortChange(e.target.value)}
              className="w-full appearance-none pl-3 pr-8 py-2.5 rounded-xl border border-gray-300 text-sm font-medium text-[#282828] bg-white focus:outline-none focus:border-[#282828]"
            >
              {SORT_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
          </div>

          {/* View toggle */}
          <div className="flex border border-gray-300 rounded-xl overflow-hidden flex-shrink-0">
            <button
              onClick={() => onViewModeChange('grid')}
              className={`p-2.5 transition-colors ${viewMode === 'grid' ? 'bg-[#282828] text-white' : 'bg-white text-gray-500'}`}
              aria-label="Grid view"
            >
              <Grid3X3 className="w-4 h-4" />
            </button>
            <button
              onClick={() => onViewModeChange('list')}
              className={`p-2.5 transition-colors ${viewMode === 'list' ? 'bg-[#282828] text-white' : 'bg-white text-gray-500'}`}
              aria-label="List view"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Active filter chips */}
        {(filterColor || filterSize) && (
          <div className="flex items-center gap-2 px-4 pb-3 overflow-x-auto [scrollbar-width:none]">
            {filterColor && (
              <button
                onClick={() => onColorChange('')}
                className="flex items-center gap-1.5 px-3 py-1 bg-[#282828] text-white rounded-full text-xs font-medium flex-shrink-0"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/40"
                  style={{ backgroundColor: colors.find(c => c.name === filterColor)?.code ?? '#888' }}
                />
                {filterColor}
                <X className="w-3 h-3 ml-0.5" />
              </button>
            )}
            {filterSize && (
              <button
                onClick={() => onSizeChange('')}
                className="flex items-center gap-1 px-3 py-1 bg-[#282828] text-white rounded-full text-xs font-medium flex-shrink-0"
              >
                {filterSize}
                <X className="w-3 h-3 ml-0.5" />
              </button>
            )}
            <button onClick={clearApplied} className="text-xs text-gray-500 underline flex-shrink-0 ml-1">
              Clear all
            </button>
          </div>
        )}

        {/* Count */}
        <div className="px-4 pb-3 text-xs text-gray-500">
          Showing {filteredCount} of {totalCount} products
        </div>
      </div>

      {/* ── DESKTOP BAR (≥ sm) ───────────────────────────────────────── */}
      <section className="hidden sm:block py-5 bg-white border-b border-gray-200">
        <div className="max-w-[1920px] mx-auto px-4 lg:px-8">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2 flex-shrink-0 text-gray-500">
              <Filter className="w-4 h-4" />
              <span className="text-sm font-medium">Filters</span>
            </div>

            {/* Color select */}
            {colors.length > 0 && (
              <select
                value={filterColor}
                onChange={e => onColorChange(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#282828] transition-colors"
              >
                <option value="">All Colours</option>
                {colors.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            )}

            {/* Size select */}
            {sizes.length > 0 && (
              <select
                value={filterSize}
                onChange={e => onSizeChange(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#282828] transition-colors"
              >
                <option value="">All Sizes</option>
                {sizes.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            )}

            {/* Clear on desktop */}
            {(filterColor || filterSize) && (
              <button
                onClick={clearApplied}
                className="flex items-center gap-1 text-sm text-gray-500 hover:text-[#282828] transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                Clear
              </button>
            )}

            <div className="ml-auto flex items-center gap-4">
              {/* Sort */}
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-gray-500">Sort:</span>
                <select
                  value={sortBy}
                  onChange={e => onSortChange(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#282828] transition-colors"
                >
                  {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>

              {/* View toggle */}
              <div className="flex border border-gray-300 rounded-lg overflow-hidden">
                <button
                  onClick={() => onViewModeChange('grid')}
                  className={`p-2 transition-colors ${viewMode === 'grid' ? 'bg-[#282828] text-white' : 'bg-white text-gray-500 hover:bg-gray-50'}`}
                  aria-label="Grid view"
                >
                  <Grid3X3 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onViewModeChange('list')}
                  className={`p-2 transition-colors ${viewMode === 'list' ? 'bg-[#282828] text-white' : 'bg-white text-gray-500 hover:bg-gray-50'}`}
                  aria-label="List view"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <p className="text-sm text-gray-500 mt-3">
            Showing {filteredCount} of {totalCount} products
          </p>
        </div>
      </section>

      {/* ── MOBILE BOTTOM SHEET ──────────────────────────────────────── */}
      {/* Backdrop */}
      <div
        onClick={closeSheet}
        className={`sm:hidden fixed inset-0 bg-black/50 backdrop-blur-sm z-40 transition-opacity duration-300 ${
          sheetOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Sheet */}
      <div
        ref={sheetRef}
        className={`sm:hidden fixed bottom-0 left-0 right-0 z-50 bg-white rounded-t-3xl shadow-2xl
          transition-transform duration-300 ease-out max-h-[90vh] flex flex-col
          ${sheetOpen ? 'translate-y-0' : 'translate-y-full'}`}
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-1 flex-shrink-0">
          <div className="w-10 h-1 bg-gray-300 rounded-full" />
        </div>

        {/* Sheet header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 flex-shrink-0">
          <h2 className="text-base font-bold text-[#282828]">Filters & Sort</h2>
          <div className="flex items-center gap-3">
            {(draftColor || draftSize || draftSort !== 'featured') && (
              <button onClick={clearAll} className="text-sm text-gray-500 hover:text-[#282828] transition-colors">
                Clear all
              </button>
            )}
            <button onClick={closeSheet} className="p-1.5 rounded-full hover:bg-gray-100 transition-colors">
              <X className="w-5 h-5 text-gray-600" />
            </button>
          </div>
        </div>

        {/* Sheet body — scrollable */}
        <div className="overflow-y-auto flex-1 px-5 py-4 space-y-7">

          {/* ── Sort By ── */}
          <div>
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Sort By</h3>
            <div className="space-y-1">
              {SORT_OPTIONS.map(o => (
                <button
                  key={o.value}
                  onClick={() => setDraftSort(o.value)}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                    draftSort === o.value
                      ? 'bg-[#282828] text-white'
                      : 'bg-gray-50 text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  {o.label}
                  {draftSort === o.value && <Check className="w-4 h-4" />}
                </button>
              ))}
            </div>
          </div>

          {/* ── Colour ── */}
          {colors.length > 0 && (
            <div>
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Colour</h3>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setDraftColor('')}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-medium transition-all ${
                    draftColor === ''
                      ? 'bg-[#282828] text-white border-[#282828]'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-gray-400'
                  }`}
                >
                  All
                </button>
                {colors.map(c => (
                  <button
                    key={c.name}
                    onClick={() => setDraftColor(draftColor === c.name ? '' : c.name)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-medium transition-all ${
                      draftColor === c.name
                        ? 'bg-[#282828] text-white border-[#282828]'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-gray-400'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full flex-shrink-0 ${draftColor === c.name ? 'border-2 border-white' : 'border border-gray-300'}`}
                      style={{ backgroundColor: c.code }}
                    />
                    {c.name}
                    {draftColor === c.name && <Check className="w-3.5 h-3.5 ml-1" />}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ── Size ── */}
          {sizes.length > 0 && (
            <div>
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Size</h3>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setDraftSize('')}
                  className={`px-4 py-2 rounded-xl border text-sm font-medium transition-all ${
                    draftSize === ''
                      ? 'bg-[#282828] text-white border-[#282828]'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-gray-400'
                  }`}
                >
                  All
                </button>
                {sizes.map(s => (
                  <button
                    key={s}
                    onClick={() => setDraftSize(draftSize === s ? '' : s)}
                    className={`px-4 py-2 rounded-xl border text-sm font-medium transition-all ${
                      draftSize === s
                        ? 'bg-[#282828] text-white border-[#282828]'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-gray-400'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sheet footer CTA */}
        <div className="flex-shrink-0 px-5 py-4 border-t border-gray-100 bg-white">
          <button
            onClick={applyFilters}
            className="w-full py-4 bg-[#282828] text-white font-bold rounded-2xl text-sm hover:bg-gray-800 transition-colors active:scale-[0.98]"
          >
            Show {filteredCount} result{filteredCount !== 1 ? 's' : ''}
          </button>
        </div>
      </div>
    </>
  )
}
