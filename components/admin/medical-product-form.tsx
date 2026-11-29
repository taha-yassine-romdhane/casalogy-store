"use client"

import { useState, useRef, useCallback, useEffect } from 'react'
import {
  X,
  Upload,
  Check,
  Trash2,
  Info,
  Package,
  Palette,
  Ruler,
  Shirt,
  Star,
  Eye,
  ChevronUp,
  ChevronDown,
  Bold,
  Italic,
  List,
  Link as LinkIcon,
  Image as ImageIcon,
  Smile,
  AlertCircle,
  AlertTriangle,
  Loader2,
} from 'lucide-react'
import { FABRIC_TYPES, GENDER_OPTIONS } from '@/lib/medical-constants'
import { Button, Field, Modal, inputClassName, labelClassName, useToast } from '@/components/admin/ui'
import { cn } from '@/lib/utils'

// Common emojis for product descriptions
const PRODUCT_EMOJIS = [
  // Medical/Health
  '🏥', '⚕️', '🩺', '💊', '🧬', '🔬', '🧪', '💉', '🚑', '🏨',
  // Clothing/Fashion
  '👔', '👗', '👕', '🧥', '👖', '🧦', '👟', '👠', '💼', '🎽',
  // Quality/Features
  '✨', '⭐', '🌟', '💎', '🔥', '💯', '✅', '🎯', '🚀', '⚡',
  // Comfort/Care
  '😊', '😌', '🤗', '💪', '👍', '👌', '💝', '🎉', '🏆', '🥇',
  // Nature/Clean
  '🌿', '🍃', '💧', '🌊', '☀️', '🌙', '❄️', '🔆', '💨', '🌸',
  // Arrows/Symbols
  '➡️', '⬅️', '⬆️', '⬇️', '↗️', '↘️', '🔄', '💫', '📍', '🎪',
]

const FORM_ID = 'medical-product-form'

interface Category {
  id: string
  name: string
  slug: string
}

interface Color {
  id: string
  name: string
  hexCode: string
  pantoneCode?: string | null
}

interface Size {
  id: string
  name: string
  category: string
}

/** Payload sent to POST /api/admin/products and PUT /api/admin/products/[id]. */
export interface ProductFormPayload {
  name: string
  sku: string
  description: string
  shortDescription: string
  price: number
  comparePrice: number | null
  /** What one piece costs the shop; used for profit reports. Never shown to customers. */
  costPrice: number | null
  /** ISO date. Before it, the product is visible but cannot be ordered. */
  dropAt: string | null
  isPreOrder: boolean
  categoryId: string
  fabricType: string | null
  gender: string
  pocketCount: number | null
  isActive: boolean
  isFeatured: boolean
  metaTitle: string
  metaDescription: string
  colors: Array<{
    colorName: string
    colorCode: string
    pantoneCode: string | null
    sortOrder: number
    images: Array<{ url: string; isMain: boolean; order: number }>
  }>
  variants: Array<{
    colorId: string
    colorName: string
    sizeId: string
    sizeName: string
    quantity: number
    /** Quantity when the form was opened, so the API can keep orders placed meanwhile. */
    loadedQuantity?: number
    sku: string
  }>
}

interface MedicalProductFormProps {
  categories: Category[]
  availableColors: Color[]
  availableSizes: Size[]
  onSubmit: (data: ProductFormPayload) => Promise<void> | void
  onClose: () => void
  isEdit?: boolean
  initialData?: any
}

interface ColorImage {
  id: string
  url: string
  isMain: boolean
  order: number
}

interface SelectedColor {
  id: string
  name: string
  hex: string
  pantone?: string | null
  images: ColorImage[]
}

interface SizeInventory {
  sizeId: string
  sizeName: string
  quantity: number
  loadedQuantity?: number
  sku: string
}

interface ValidationError {
  field: string
  message: string
}

interface ApiError {
  error: string
  field?: string
  code?: string
  details?: string
}

const GENDER_TO_SIZE_CATEGORY: Record<string, string> = {
  unisex: 'UNISEX',
  women: 'WOMEN',
  men: 'MEN',
}

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', '4XL', '5XL']

/** ISO date -> value for <input type="datetime-local"> in the admin's own timezone. */
function toDateTimeLocal(value?: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function sizesForCategory(availableSizes: Size[], category: string): Size[] {
  if (category === 'UNISEX') {
    return availableSizes.filter((size) => size.category === 'UNISEX')
  }
  // For MEN/WOMEN, show gender-specific sizes plus UNISEX, deduplicated by name
  const sizesMap = new Map<string, Size>()
  availableSizes.filter((size) => size.category === category).forEach((size) => sizesMap.set(size.name, size))
  availableSizes
    .filter((size) => size.category === 'UNISEX')
    .forEach((size) => {
      if (!sizesMap.has(size.name)) sizesMap.set(size.name, size)
    })
  return Array.from(sizesMap.values()).sort((a, b) => {
    const ai = SIZE_ORDER.indexOf(a.name)
    const bi = SIZE_ORDER.indexOf(b.name)
    return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi)
  })
}

const sectionClassName = 'rounded-xl border border-slate-200 bg-white p-4 sm:p-5'
const sectionTitleClassName = 'flex items-center gap-2 text-base font-semibold text-slate-900'
const toolbarButtonClassName = 'rounded-md p-2 text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-900'
const smallButtonClassName =
  'inline-flex items-center justify-center rounded-md px-2 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40'

export function MedicalProductForm({
  categories,
  availableColors,
  availableSizes,
  onSubmit,
  onClose,
  isEdit = false,
  initialData,
}: MedicalProductFormProps) {
  const toast = useToast()

  const [selectedColors, setSelectedColors] = useState<SelectedColor[]>([])
  const [selectedGender, setSelectedGender] = useState<string>(
    initialData?.gender ? String(initialData.gender).toLowerCase() : 'unisex',
  )
  const [sizeInventory, setSizeInventory] = useState<Record<string, SizeInventory[]>>({})
  /** The sizes THIS product is sold in. Only these become variants. */
  const [selectedSizeIds, setSelectedSizeIds] = useState<string[]>([])
  // Tracked only to show the margin while typing
  const [priceInput, setPriceInput] = useState<string>(initialData?.price != null ? String(initialData.price) : '')
  const [costInput, setCostInput] = useState<string>(initialData?.costPrice != null ? String(initialData.costPrice) : '')
  const [dragOverColorId, setDragOverColorId] = useState<string | null>(null)
  const [description, setDescription] = useState<string>(initialData?.description || '')
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [descriptionImages, setDescriptionImages] = useState<Array<{ id: string; url: string }>>([])
  const [uploadingDescriptionImage, setUploadingDescriptionImage] = useState(false)
  /** Number of in-flight uploads per color id. */
  const [uploadingByColor, setUploadingByColor] = useState<Record<string, number>>({})

  // Error handling state
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([])
  const [apiError, setApiError] = useState<ApiError | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const descriptionRef = useRef<HTMLTextAreaElement>(null)
  const descriptionImageInputRef = useRef<HTMLInputElement>(null)
  const emojiPickerRef = useRef<HTMLDivElement>(null)
  const errorSummaryRef = useRef<HTMLDivElement>(null)
  const formRef = useRef<HTMLFormElement>(null)

  // Track if initial data has been loaded (to prevent useEffect overwriting inventory)
  const [isInitialized, setIsInitialized] = useState(false)

  const isUploading = uploadingDescriptionImage || Object.values(uploadingByColor).some((n) => n > 0)

  // Initialize form data when editing
  useEffect(() => {
    if (!isEdit || !initialData || isInitialized) return

    if (initialData.colors && initialData.colors.length > 0) {
      const colors: SelectedColor[] = initialData.colors.map((dbColor: any) => {
        const images: ColorImage[] = dbColor.images
          ? dbColor.images.map((dbImage: any, index: number) => ({
              id: dbImage.id,
              url: dbImage.url,
              isMain: Boolean(dbImage.isMain),
              order: dbImage.sortOrder ?? index,
            }))
          : []

        // Prefer the global colour id so the palette shows this colour as selected.
        const globalMatch =
          availableColors.find((c) => c.id === dbColor.colorId) ??
          availableColors.find((c) => c.hexCode.toLowerCase() === String(dbColor.colorCode).toLowerCase())

        return {
          id: globalMatch?.id ?? dbColor.id,
          name: dbColor.colorName,
          hex: dbColor.colorCode,
          pantone: dbColor.pantoneCode,
          images,
        }
      })

      setSelectedColors(colors)

      // Initialize size inventory from variants. The product's sizes are the
      // ones it already has variants for.
      const inventory: Record<string, SizeInventory[]> = {}
      const productSizeIds = new Set<string>()
      colors.forEach((color, index) => {
        const dbColor = initialData.colors[index]
        inventory[color.id] = (dbColor?.variants ?? [])
          .filter((variant: any) => variant.size)
          .map((variant: any) => {
            productSizeIds.add(variant.size.id)
            return {
              sizeId: variant.size.id,
              sizeName: variant.size.name,
              quantity: variant.quantity ?? 0,
              loadedQuantity: variant.quantity ?? 0,
              sku: variant.sku || '',
            }
          })
      })

      // A colour saved without variants gets the product's sizes at zero stock
      const productSizes = availableSizes.filter((size) => productSizeIds.has(size.id))
      colors.forEach((color) => {
        if (inventory[color.id].length === 0) {
          inventory[color.id] = productSizes.map((size) => ({ sizeId: size.id, sizeName: size.name, quantity: 0, sku: '' }))
        }
      })

      setSelectedSizeIds(Array.from(productSizeIds))
      setSizeInventory(inventory)
    }

    setIsInitialized(true)
  }, [isEdit, initialData, availableSizes, availableColors, isInitialized])

  // Close emoji picker when clicking outside
  useEffect(() => {
    if (!showEmojiPicker) return
    const handleClickOutside = (event: MouseEvent) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(event.target as Node)) {
        setShowEmojiPicker(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [showEmojiPicker])

  // Get appropriate sizes based on gender selection
  const getSizesForGender = useCallback(() => {
    const category = GENDER_TO_SIZE_CATEGORY[selectedGender.toLowerCase()] || 'UNISEX'
    return sizesForCategory(availableSizes, category)
  }, [availableSizes, selectedGender])

  // Update size inventories when gender changes (but NOT during initial load)
  const [previousGender, setPreviousGender] = useState<string | null>(null)

  useEffect(() => {
    if (!isInitialized && isEdit) return
    if (previousGender === null) {
      setPreviousGender(selectedGender)
      return
    }
    if (previousGender === selectedGender) return

    // Gender actually changed by user: keep the chosen sizes that also exist
    // for the new fit (matched by name, e.g. "M"), with their quantities.
    const newSizes = getSizesForGender()
    const chosenNames = new Set(availableSizes.filter((size) => selectedSizeIds.includes(size.id)).map((size) => size.name))
    const keptSizes = newSizes.filter((size) => chosenNames.has(size.name))
    setSelectedSizeIds(keptSizes.map((size) => size.id))

    if (selectedColors.length > 0) {
      const newInventory: Record<string, SizeInventory[]> = {}
      selectedColors.forEach((color) => {
        newInventory[color.id] = keptSizes.map((size) => {
          const rows = sizeInventory[color.id] || []
          const sameSize = rows.find((s) => s.sizeId === size.id)
          const sameName = sameSize ?? rows.find((s) => s.sizeName === size.name)
          return {
            sizeId: size.id,
            sizeName: size.name,
            quantity: sameName?.quantity ?? 0,
            loadedQuantity: sameSize?.loadedQuantity,
            sku: sameSize?.sku || '',
          }
        })
      })
      setSizeInventory(newInventory)
    }

    setPreviousGender(selectedGender)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedGender, isInitialized, isEdit])

  const isColorSelected = (color: Color) =>
    selectedColors.some((c) => c.id === color.id || c.hex.toLowerCase() === color.hexCode.toLowerCase())

  const removeColor = (colorId: string) => {
    setSelectedColors((prev) => prev.filter((c) => c.id !== colorId))
    setSizeInventory((prev) => {
      const next = { ...prev }
      delete next[colorId]
      return next
    })
    clearFieldError('colors')
  }

  const addColor = (color: Color) => {
    const newColor: SelectedColor = {
      id: color.id,
      name: color.name,
      hex: color.hexCode,
      pantone: color.pantoneCode,
      images: [],
    }
    setSelectedColors((prev) => [...prev, newColor])
    const sizes = getSizesForGender().filter((size) => selectedSizeIds.includes(size.id))
    setSizeInventory((prev) => ({
      ...prev,
      [color.id]: sizes.map((size) => ({ sizeId: size.id, sizeName: size.name, quantity: 0, sku: '' })),
    }))
    clearFieldError('colors')
  }

  /** Set which sizes this product is sold in; every colour gets exactly these sizes. */
  const applyProductSizes = (sizeIds: string[]) => {
    const sizes = getSizesForGender().filter((size) => sizeIds.includes(size.id))
    setSelectedSizeIds(sizes.map((size) => size.id))
    setSizeInventory((prev) => {
      const next: Record<string, SizeInventory[]> = {}
      selectedColors.forEach((color) => {
        next[color.id] = sizes.map(
          (size) =>
            prev[color.id]?.find((row) => row.sizeId === size.id) ?? {
              sizeId: size.id,
              sizeName: size.name,
              quantity: 0,
              sku: '',
            },
        )
      })
      return next
    })
    clearFieldError('sizes')
  }

  const toggleSize = (sizeId: string) =>
    applyProductSizes(
      selectedSizeIds.includes(sizeId) ? selectedSizeIds.filter((id) => id !== sizeId) : [...selectedSizeIds, sizeId],
    )

  // Toggle color selection from the palette
  const toggleColor = (color: Color) => {
    const existing = selectedColors.find(
      (c) => c.id === color.id || c.hex.toLowerCase() === color.hexCode.toLowerCase(),
    )
    if (existing) removeColor(existing.id)
    else addColor(color)
  }

  // Upload image to server. Throws with a readable message on failure.
  const uploadImageToServer = async (file: File): Promise<string> => {
    const formData = new FormData()
    formData.append('file', file)
    const response = await fetch('/api/admin/upload', { method: 'POST', body: formData })
    const data = await response.json().catch(() => ({}))
    if (!response.ok || !data?.url) {
      throw new Error(data?.error || `Upload failed (${response.status})`)
    }
    return data.url as string
  }

  // Handle image upload for specific color
  const handleImageUpload = async (colorId: string, files: FileList | null) => {
    if (!files || files.length === 0) return
    const all = Array.from(files)
    const imageFiles = all.filter((file) => file.type.startsWith('image/'))
    if (imageFiles.length < all.length) {
      toast.warning('Some files were skipped', 'Only image files can be uploaded.')
    }
    if (imageFiles.length === 0) return

    setUploadingByColor((prev) => ({ ...prev, [colorId]: (prev[colorId] || 0) + imageFiles.length }))

    let failed = 0
    for (const file of imageFiles) {
      try {
        const uploadedUrl = await uploadImageToServer(file)
        setSelectedColors((prev) =>
          prev.map((color) => {
            if (color.id !== colorId) return color
            const currentMaxOrder = Math.max(0, ...color.images.map((img) => img.order))
            const newImage: ColorImage = {
              id: `${Date.now()}-${Math.random()}`,
              url: uploadedUrl,
              isMain: color.images.length === 0,
              order: currentMaxOrder + 1,
            }
            return { ...color, images: [...color.images, newImage] }
          }),
        )
        clearFieldError('colors')
      } catch (error) {
        failed += 1
        toast.error(`Could not upload "${file.name}"`, error instanceof Error ? error.message : undefined)
      } finally {
        setUploadingByColor((prev) => ({ ...prev, [colorId]: Math.max(0, (prev[colorId] || 1) - 1) }))
      }
    }

    if (failed === 0) {
      toast.success(imageFiles.length === 1 ? 'Image uploaded' : `${imageFiles.length} images uploaded`)
    }
  }

  // Handle drag and drop
  const handleImageDrop = async (e: React.DragEvent, colorId: string) => {
    e.preventDefault()
    setDragOverColorId(null)
    await handleImageUpload(colorId, e.dataTransfer.files)
  }

  // Remove image
  const removeImage = (colorId: string, imageId: string) => {
    setSelectedColors((prev) =>
      prev.map((color) => {
        if (color.id !== colorId) return color
        const updatedImages = color.images.filter((img) => img.id !== imageId).map((img) => ({ ...img }))
        if (updatedImages.length > 0 && !updatedImages.some((img) => img.isMain)) {
          updatedImages[0].isMain = true
        }
        return { ...color, images: updatedImages }
      }),
    )
  }

  // Set main image
  const setMainImage = (colorId: string, imageId: string) => {
    setSelectedColors((prev) =>
      prev.map((color) =>
        color.id === colorId
          ? { ...color, images: color.images.map((img) => ({ ...img, isMain: img.id === imageId })) }
          : color,
      ),
    )
  }

  // Move image up/down in order
  const moveImage = (colorId: string, imageId: string, direction: -1 | 1) => {
    setSelectedColors((prev) =>
      prev.map((color) => {
        if (color.id !== colorId) return color
        const images = [...color.images].sort((a, b) => a.order - b.order).map((img) => ({ ...img }))
        const currentIndex = images.findIndex((img) => img.id === imageId)
        const targetIndex = currentIndex + direction
        if (currentIndex === -1 || targetIndex < 0 || targetIndex >= images.length) return color
        const temp = images[currentIndex].order
        images[currentIndex].order = images[targetIndex].order
        images[targetIndex].order = temp
        return { ...color, images }
      }),
    )
  }

  // Update inventory for a specific color and size
  const updateInventory = (colorId: string, sizeIndex: number, quantity: number) => {
    setSizeInventory((prev) => ({
      ...prev,
      [colorId]: (prev[colorId] || []).map((item, index) => (index === sizeIndex ? { ...item, quantity } : item)),
    }))
  }

  // Description editor functions
  const insertTextAtCursor = useCallback((text: string) => {
    const textarea = descriptionRef.current
    if (!textarea) {
      setDescription((prev) => prev + text)
      return
    }
    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const currentValue = textarea.value
    const newValue = currentValue.substring(0, start) + text + currentValue.substring(end)
    setDescription(newValue)
    setTimeout(() => {
      textarea.focus()
      textarea.setSelectionRange(start + text.length, start + text.length)
    }, 0)
  }, [])

  const insertEmoji = useCallback(
    (emoji: string) => {
      insertTextAtCursor(emoji + ' ')
      setShowEmojiPicker(false)
    },
    [insertTextAtCursor],
  )

  const formatText = useCallback((format: 'bold' | 'italic' | 'list' | 'link') => {
    const textarea = descriptionRef.current
    if (!textarea) return
    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const selectedText = textarea.value.substring(start, end)

    let formattedText = ''
    switch (format) {
      case 'bold':
        formattedText = `**${selectedText || 'bold text'}**`
        break
      case 'italic':
        formattedText = `*${selectedText || 'italic text'}*`
        break
      case 'list':
        formattedText = selectedText
          ? selectedText.split('\n').map((line) => `• ${line}`).join('\n')
          : '• List item 1\n• List item 2\n• List item 3'
        break
      case 'link':
        formattedText = `[${selectedText || 'link text'}](https://example.com)`
        break
    }

    const newValue = textarea.value.substring(0, start) + formattedText + textarea.value.substring(end)
    setDescription(newValue)
    setTimeout(() => {
      textarea.focus()
      textarea.setSelectionRange(start + formattedText.length, start + formattedText.length)
    }, 0)
  }, [])

  // Description images are uploaded to the server so the saved description references a permanent URL.
  const handleDescriptionImageUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    const imageFiles = Array.from(files).filter((file) => file.type.startsWith('image/'))
    if (imageFiles.length === 0) {
      toast.warning('Only image files can be added to the description.')
      return
    }
    setUploadingDescriptionImage(true)
    try {
      for (const file of imageFiles) {
        try {
          const url = await uploadImageToServer(file)
          const id = `desc-img-${Date.now()}-${Math.random()}`
          setDescriptionImages((prev) => [...prev, { id, url }])
          insertTextAtCursor(`\n![Product Image](${url})\n`)
        } catch (error) {
          toast.error(`Could not upload "${file.name}"`, error instanceof Error ? error.message : undefined)
        }
      }
    } finally {
      setUploadingDescriptionImage(false)
      if (descriptionImageInputRef.current) descriptionImageInputRef.current.value = ''
    }
  }

  const removeDescriptionImage = (imageId: string) => {
    const imageToRemove = descriptionImages.find((img) => img.id === imageId)
    if (imageToRemove) {
      const imageMarkdown = `![Product Image](${imageToRemove.url})`
      setDescription((prev) => prev.replace(imageMarkdown, '').replace(/\n\n\n/g, '\n\n'))
    }
    setDescriptionImages((prev) => prev.filter((img) => img.id !== imageId))
  }

  // Enhanced preview parser
  const parseDescriptionPreview = (text: string) => {
    if (!text) return null

    return text.split('\n').map((line, lineIndex) => {
      const imageRegex = /!\[([^\]]*)\]\(([^)]+)\)/g
      let lastIndex = 0
      const elements: React.ReactNode[] = []
      let match: RegExpExecArray | null

      while ((match = imageRegex.exec(line)) !== null) {
        if (match.index > lastIndex) {
          elements.push(...parseTextFormatting(line.substring(lastIndex, match.index), `${lineIndex}-text-${lastIndex}`))
        }
        elements.push(
          <img
            key={`${lineIndex}-img-${match.index}`}
            src={match[2]}
            alt={match[1] || 'Description image'}
            className="mx-1 inline-block h-auto max-h-20 max-w-full rounded border border-slate-200"
          />,
        )
        lastIndex = imageRegex.lastIndex
      }

      if (lastIndex < line.length) {
        elements.push(...parseTextFormatting(line.substring(lastIndex), `${lineIndex}-text-${lastIndex}`))
      }

      return (
        <div key={lineIndex} className="leading-relaxed">
          {elements.length > 0 ? elements : parseTextFormatting(line, `${lineIndex}-full`)}
        </div>
      )
    })
  }

  const parseTextFormatting = (text: string, keyPrefix: string): React.ReactNode[] => {
    const elements: React.ReactNode[] = []
    let currentText = text

    currentText = currentText.replace(/\*\*(.*?)\*\*/g, (_m, content) => `<BOLD>${content}</BOLD>`)
    currentText = currentText.replace(/(?<!\*)\*(?!\*)(.*?)(?<!\*)\*(?!\*)/g, (_m, content) => `<ITALIC>${content}</ITALIC>`)
    currentText = currentText.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, linkText, url) => `<LINK url="${url}">${linkText}</LINK>`)

    const parts = currentText.split(/(<\/?(?:BOLD|ITALIC|LINK)[^>]*>)/g)
    let isInBold = false
    let isInItalic = false

    parts.forEach((part, index) => {
      if (part === '<BOLD>') isInBold = true
      else if (part === '</BOLD>') isInBold = false
      else if (part === '<ITALIC>') isInItalic = true
      else if (part === '</ITALIC>') isInItalic = false
      else if (part.startsWith('<LINK url="')) {
        const urlMatch = part.match(/url="([^"]+)">(.+)<\/LINK>/)
        if (urlMatch) {
          elements.push(
            <a
              key={`${keyPrefix}-link-${index}`}
              href={urlMatch[1]}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 underline hover:text-blue-800"
            >
              {urlMatch[2]}
            </a>,
          )
        }
      } else if (part && !part.startsWith('<')) {
        if (isInBold) elements.push(<strong key={`${keyPrefix}-bold-${index}`}>{part}</strong>)
        else if (isInItalic) elements.push(<em key={`${keyPrefix}-italic-${index}`}>{part}</em>)
        else elements.push(<span key={`${keyPrefix}-text-${index}`}>{part}</span>)
      }
    })

    return elements.length > 0 ? elements : [<span key={keyPrefix}>{text}</span>]
  }

  // Validate form data before submission
  const validateForm = (formData: FormData): ValidationError[] => {
    const errors: ValidationError[] = []

    const name = (formData.get('name') as string) || ''
    if (name.trim() === '') errors.push({ field: 'name', message: 'Product name is required' })

    const price = (formData.get('price') as string) || ''
    if (!price || isNaN(parseFloat(price)) || parseFloat(price) <= 0) {
      errors.push({ field: 'price', message: 'Enter a price greater than 0' })
    }

    const categoryId = (formData.get('categoryId') as string) || ''
    if (!categoryId) errors.push({ field: 'categoryId', message: 'Category is required' })

    const comparePrice = (formData.get('comparePrice') as string) || ''
    if (comparePrice.trim() !== '') {
      if (isNaN(parseFloat(comparePrice))) {
        errors.push({ field: 'comparePrice', message: 'Compare price must be a valid number' })
      } else if (parseFloat(comparePrice) <= parseFloat(price)) {
        errors.push({ field: 'comparePrice', message: 'Compare price should be higher than the selling price' })
      }
    }

    const pocketCount = (formData.get('pocketCount') as string) || ''
    if (pocketCount.trim() !== '' && (!Number.isInteger(Number(pocketCount)) || Number(pocketCount) < 0)) {
      errors.push({ field: 'pocketCount', message: 'Pocket count must be a whole number' })
    }

    if (selectedColors.length === 0) {
      errors.push({ field: 'colors', message: 'Select at least one colour' })
    } else {
      const colorsWithoutImages = selectedColors.filter((c) => c.images.length === 0)
      if (colorsWithoutImages.length > 0) {
        errors.push({
          field: 'colors',
          message: `Add at least one image for: ${colorsWithoutImages.map((c) => c.name).join(', ')}`,
        })
      }
      const colorCodes = selectedColors.map((c) => c.hex.toLowerCase())
      if (colorCodes.length !== new Set(colorCodes).size) {
        errors.push({ field: 'colors', message: 'Duplicate colours detected. Each colour must be unique.' })
      }
    }

    if (selectedSizeIds.length === 0) {
      errors.push({ field: 'sizes', message: 'Choose at least one size for this product' })
    }

    const costPrice = (formData.get('costPrice') as string) || ''
    if (costPrice.trim() !== '' && (isNaN(parseFloat(costPrice)) || parseFloat(costPrice) < 0)) {
      errors.push({ field: 'costPrice', message: 'Cost must be a valid number, 0 or more' })
    }

    const negative = Object.values(sizeInventory).some((sizes) => sizes.some((s) => s.quantity < 0))
    if (negative) errors.push({ field: 'inventory', message: 'Stock quantities cannot be negative' })

    return errors
  }

  const clearFieldError = (field: string) => {
    setValidationErrors((prev) => (prev.some((e) => e.field === field) ? prev.filter((e) => e.field !== field) : prev))
  }

  const getFieldError = (field: string): string | undefined => validationErrors.find((e) => e.field === field)?.message

  const focusFirstError = (errors: ValidationError[]) => {
    const first = errors[0]
    if (!first) return
    const element = formRef.current?.querySelector<HTMLElement>(`[name="${first.field}"]`)
    if (element) {
      element.focus()
      element.scrollIntoView({ behavior: 'smooth', block: 'center' })
    } else {
      errorSummaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  // Margin shown under the cost field while typing
  const marginHint = (() => {
    const price = parseFloat(priceInput)
    const cost = parseFloat(costInput)
    if (!(price > 0) || !(cost >= 0)) return null
    const margin = price - cost
    return `Margin: ${margin.toFixed(2)} TND per piece (${((margin / price) * 100).toFixed(0)}% of the price)`
  })()

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (isSubmitting) return
    if (isUploading) {
      toast.warning('Please wait for image uploads to finish.')
      return
    }

    setValidationErrors([])
    setApiError(null)

    const formData = new FormData(e.currentTarget)
    const errors = validateForm(formData)
    if (errors.length > 0) {
      setValidationErrors(errors)
      toast.error('Please fix the highlighted fields', `${errors.length} issue${errors.length > 1 ? 's' : ''} found`)
      setTimeout(() => focusFirstError(errors), 0)
      return
    }

    const colorsData: ProductFormPayload['colors'] = selectedColors.map((color, index) => ({
      colorName: color.name,
      colorCode: color.hex,
      pantoneCode: color.pantone || null,
      sortOrder: index,
      images: [...color.images]
        .sort((a, b) => a.order - b.order)
        .map((img, imgIndex) => ({ url: img.url, isMain: img.isMain, order: imgIndex })),
    }))

    // Variants for ALL size/colour combinations (the API generates the unique variant SKUs)
    const variantsData: ProductFormPayload['variants'] = []
    selectedColors.forEach((color) => {
      ;(sizeInventory[color.id] || []).forEach((sizeData) => {
        variantsData.push({
          colorId: color.id,
          colorName: color.name,
          sizeId: sizeData.sizeId,
          sizeName: sizeData.sizeName,
          quantity: sizeData.quantity || 0,
          loadedQuantity: sizeData.loadedQuantity,
          sku: sizeData.sku || '',
        })
      })
    })

    const str = (key: string) => ((formData.get(key) as string) || '').trim()
    const comparePriceRaw = str('comparePrice')
    const costPriceRaw = str('costPrice')
    const dropAtRaw = str('dropAt')
    const pocketCountRaw = str('pocketCount')

    const data: ProductFormPayload = {
      name: str('name'),
      sku: str('sku'),
      description,
      shortDescription: str('shortDescription'),
      price: parseFloat(str('price')),
      comparePrice: comparePriceRaw ? parseFloat(comparePriceRaw) : null,
      costPrice: costPriceRaw ? parseFloat(costPriceRaw) : null,
      dropAt: dropAtRaw ? new Date(dropAtRaw).toISOString() : null,
      isPreOrder: formData.get('isPreOrder') === 'on',
      categoryId: str('categoryId'),
      fabricType: str('fabricType') || null,
      gender: selectedGender,
      pocketCount: pocketCountRaw ? parseInt(pocketCountRaw, 10) : null,
      isActive: formData.get('isActive') === 'on',
      isFeatured: formData.get('isFeatured') === 'on',
      metaTitle: str('metaTitle'),
      metaDescription: str('metaDescription'),
      colors: colorsData,
      variants: variantsData,
    }

    setIsSubmitting(true)
    try {
      await onSubmit(data)
    } catch (error: any) {
      console.error('Form submission error:', error)
      let errorInfo: ApiError = {
        error: 'An unexpected error occurred',
        details: 'Please try again or contact support if the problem persists.',
      }
      if (error?.response) {
        const errorData = error.response.error
          ? error.response
          : typeof error.response.json === 'function'
            ? await error.response.json().catch(() => ({}))
            : error.response
        errorInfo = {
          error: errorData.error || error.message || 'An error occurred while saving the product',
          field: errorData.field,
          code: errorData.code,
          details: errorData.details,
        }
      } else if (error?.message) {
        errorInfo = { error: error.message, details: 'Please check your connection and try again.' }
      }
      setApiError(errorInfo)
      toast.error(isEdit ? 'Could not update product' : 'Could not create product', errorInfo.error)
      setTimeout(() => errorSummaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0)
    } finally {
      setIsSubmitting(false)
    }
  }

  const fieldInputClass = (field: string) =>
    cn(inputClassName, getFieldError(field) && 'border-red-400 bg-red-50/40 focus:border-red-500 focus:ring-red-100')

  const hasErrorSummary = validationErrors.length > 0 || apiError !== null

  return (
    <Modal
      open
      onClose={onClose}
      size="2xl"
      locked={isSubmitting}
      title={isEdit ? 'Edit product' : 'Add product'}
      description={
        isEdit
          ? `Update details, colours, images and stock for ${initialData?.name ?? 'this product'}.`
          : 'Fill in the product details, pick colours, upload images and set stock per size.'
      }
      bodyClassName="bg-slate-50"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} loading={isSubmitting} disabled={isSubmitting || isUploading}>
            {isSubmitting
              ? isEdit
                ? 'Saving…'
                : 'Creating…'
              : isUploading
                ? 'Uploading images…'
                : isEdit
                  ? 'Save changes'
                  : 'Create product'}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5">
        {/* Error summary */}
        {hasErrorSummary && (
          <div ref={errorSummaryRef} role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-600" />
              <div className="min-w-0 flex-1">
                {validationErrors.length > 0 && (
                  <>
                    <p className="text-sm font-semibold text-red-800">
                      Please fix the following {validationErrors.length === 1 ? 'issue' : `${validationErrors.length} issues`}:
                    </p>
                    <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-sm text-red-700">
                      {validationErrors.map((error, index) => (
                        <li key={`${error.field}-${index}`}>{error.message}</li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={() => focusFirstError(validationErrors)}
                      className="mt-2 text-xs font-medium text-red-700 underline hover:text-red-900"
                    >
                      Go to first issue
                    </button>
                  </>
                )}
                {apiError && (
                  <div className={validationErrors.length > 0 ? 'mt-3' : ''}>
                    <p className="text-sm font-semibold text-red-800">{apiError.error}</p>
                    {apiError.field && (
                      <p className="mt-0.5 text-xs text-red-700">
                        Field: <span className="font-medium capitalize">{apiError.field}</span>
                      </p>
                    )}
                    {apiError.details && <p className="mt-1 text-xs text-red-700">{apiError.details}</p>}
                    {apiError.code === 'DUPLICATE' && (
                      <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800 ring-1 ring-amber-200">
                        Try a different value for the {apiError.field || 'field'}. If this is the SKU, leave it empty to
                        auto-generate a unique one.
                      </p>
                    )}
                    {apiError.code === 'INVALID_REFERENCE' && (
                      <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800 ring-1 ring-amber-200">
                        Make sure the selected category exists and all sizes are valid. Refreshing the page reloads the
                        available options.
                      </p>
                    )}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setValidationErrors([])
                  setApiError(null)
                }}
                className="-m-1 rounded-md p-1 text-red-400 hover:bg-red-100 hover:text-red-700"
                aria-label="Dismiss errors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Basic Information */}
        <section className={sectionClassName}>
          <h4 className={sectionTitleClassName}>
            <Package className="h-5 w-5 text-slate-500" />
            Basic information
          </h4>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Field label="Product name" htmlFor="product-name" required error={getFieldError('name')}>
              <input
                id="product-name"
                type="text"
                name="name"
                required
                defaultValue={initialData?.name}
                onChange={() => clearFieldError('name')}
                className={fieldInputClass('name')}
                placeholder="e.g. Professional Scrub Top"
              />
            </Field>

            <Field
              label="Base SKU"
              htmlFor="product-sku"
              hint="Leave empty to auto-generate. Variant SKUs are derived from it."
              error={getFieldError('sku')}
            >
              <input
                id="product-sku"
                type="text"
                name="sku"
                defaultValue={initialData?.sku}
                onChange={() => clearFieldError('sku')}
                className={fieldInputClass('sku')}
                placeholder="e.g. SCR-001"
              />
            </Field>

            <Field label="Short description" htmlFor="product-short" className="lg:col-span-2">
              <input
                id="product-short"
                type="text"
                name="shortDescription"
                defaultValue={initialData?.shortDescription}
                className={inputClassName}
                placeholder="Brief description for product cards and lists"
              />
            </Field>

            <div className="lg:col-span-2">
              <label htmlFor="product-description" className={labelClassName}>
                Full description
              </label>

              {/* Editor toolbar */}
              <div className="rounded-t-lg border border-slate-300 bg-slate-50 p-1.5">
                <div className="flex flex-wrap items-center gap-0.5">
                  <button type="button" onClick={() => formatText('bold')} className={toolbarButtonClassName} aria-label="Bold" title="Bold">
                    <Bold className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => formatText('italic')} className={toolbarButtonClassName} aria-label="Italic" title="Italic">
                    <Italic className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => formatText('list')} className={toolbarButtonClassName} aria-label="Bullet list" title="Bullet list">
                    <List className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => formatText('link')} className={toolbarButtonClassName} aria-label="Add link" title="Add link">
                    <LinkIcon className="h-4 w-4" />
                  </button>

                  <div className="mx-1 h-6 w-px bg-slate-300" />

                  <button
                    type="button"
                    onClick={() => descriptionImageInputRef.current?.click()}
                    disabled={uploadingDescriptionImage}
                    className={cn(toolbarButtonClassName, 'disabled:opacity-50')}
                    aria-label="Add image"
                    title="Add image"
                  >
                    {uploadingDescriptionImage ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
                  </button>
                  <input
                    ref={descriptionImageInputRef}
                    type="file"
                    multiple
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleDescriptionImageUpload(e.target.files)}
                  />

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                      className={toolbarButtonClassName}
                      aria-label="Add emoji"
                      title="Add emoji"
                    >
                      <Smile className="h-4 w-4" />
                    </button>

                    {showEmojiPicker && (
                      <div
                        ref={emojiPickerRef}
                        className="absolute left-0 top-full z-20 mt-1 w-80 max-w-[85vw] rounded-lg border border-slate-200 bg-white p-3 shadow-xl"
                      >
                        <p className="mb-2 text-xs font-medium text-slate-600">Medical and healthcare emojis</p>
                        <div className="grid grid-cols-8 gap-1">
                          {PRODUCT_EMOJIS.map((emoji, index) => (
                            <button
                              key={index}
                              type="button"
                              onClick={() => insertEmoji(emoji)}
                              className="flex h-8 w-8 items-center justify-center rounded-md text-lg transition-colors hover:bg-slate-100"
                              title={`Add ${emoji}`}
                              style={{ fontFamily: 'Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif', lineHeight: 1 }}
                            >
                              <span className="pointer-events-none select-none">{emoji}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <textarea
                id="product-description"
                ref={descriptionRef}
                name="description"
                rows={7}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={cn(inputClassName, 'resize-y rounded-t-none border-t-0 font-mono text-[13px] leading-relaxed')}
                placeholder={
                  'Detailed product description…\n\nExample:\n✨ **Premium Medical Scrubs** ✨\n• Super soft fabric blend\n• 6 functional pockets\n• Machine washable'
                }
              />

              {descriptionImages.length > 0 && (
                <div className="mt-3">
                  <p className="mb-2 text-xs font-medium text-slate-600">Description images ({descriptionImages.length})</p>
                  <div className="flex flex-wrap gap-2">
                    {descriptionImages.map((image) => (
                      <div key={image.id} className="group relative">
                        <img src={image.url} alt="Description" className="h-16 w-16 rounded-md border border-slate-200 object-cover" />
                        <button
                          type="button"
                          onClick={() => removeDescriptionImage(image.id)}
                          className="absolute -right-1.5 -top-1.5 rounded-full bg-red-600 p-1 text-white shadow transition-opacity group-hover:opacity-100 sm:opacity-0"
                          aria-label="Remove description image"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Live preview */}
              <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                    <Eye className="h-3.5 w-3.5" />
                    Live preview
                  </p>
                  <span className="text-xs text-slate-400">{description.length} characters</span>
                </div>
                <div className="max-h-40 overflow-y-auto rounded-md border border-slate-200 bg-white p-3 text-sm text-slate-700">
                  {description ? (
                    <div className="space-y-1.5">{parseDescriptionPreview(description)}</div>
                  ) : (
                    <span className="italic text-slate-400">
                      Your description preview will appear here. Use **text** for bold, *text* for italic, and start
                      lines with • for bullets.
                    </span>
                  )}
                </div>
              </div>
            </div>

            <Field label="Price (TND)" htmlFor="product-price" required error={getFieldError('price')}>
              <input
                id="product-price"
                type="number"
                name="price"
                required
                step="0.01"
                min="0"
                inputMode="decimal"
                defaultValue={initialData?.price ?? ''}
                onChange={(e) => {
                  setPriceInput(e.target.value)
                  clearFieldError('price')
                }}
                className={fieldInputClass('price')}
                placeholder="0.00"
              />
            </Field>

            <Field
              label="Compare-at price (TND)"
              htmlFor="product-compare"
              hint="Original price before discount, shown struck through."
              error={getFieldError('comparePrice')}
            >
              <input
                id="product-compare"
                type="number"
                name="comparePrice"
                step="0.01"
                min="0"
                inputMode="decimal"
                defaultValue={initialData?.comparePrice ?? ''}
                onChange={() => clearFieldError('comparePrice')}
                className={fieldInputClass('comparePrice')}
                placeholder="0.00"
              />
            </Field>

            <Field
              label="Cost per piece (TND)"
              htmlFor="product-cost"
              hint={marginHint ?? 'What one piece costs you. Used for profit reports; customers never see it.'}
              error={getFieldError('costPrice')}
            >
              <input
                id="product-cost"
                type="number"
                name="costPrice"
                step="0.01"
                min="0"
                inputMode="decimal"
                defaultValue={initialData?.costPrice ?? ''}
                onChange={(e) => {
                  setCostInput(e.target.value)
                  clearFieldError('costPrice')
                }}
                className={fieldInputClass('costPrice')}
                placeholder="0.00"
              />
            </Field>

            <Field
              label="Drop date"
              htmlFor="product-drop"
              hint="Optional. Until then the product shows a countdown and cannot be ordered."
            >
              <input
                id="product-drop"
                type="datetime-local"
                name="dropAt"
                defaultValue={toDateTimeLocal(initialData?.dropAt)}
                className={inputClassName}
              />
            </Field>

            <Field label="Category" htmlFor="product-category" required error={getFieldError('categoryId')}>
              <select
                id="product-category"
                name="categoryId"
                required
                defaultValue={initialData?.categoryId || ''}
                onChange={() => clearFieldError('categoryId')}
                className={fieldInputClass('categoryId')}
              >
                <option value="">Select a category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              label="Gender / fit"
              htmlFor="product-gender"
              required
              hint="Determines which sizes you can choose from below."
            >
              <select
                id="product-gender"
                name="gender"
                value={selectedGender}
                onChange={(e) => setSelectedGender(e.target.value)}
                className={inputClassName}
              >
                {GENDER_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </section>

        {/* Sizes this product is sold in */}
        <section className={sectionClassName}>
          <h4 className={sectionTitleClassName}>
            <Ruler className="h-5 w-5 text-slate-500" />
            Sizes for this product
          </h4>
          <p className="mt-1 text-sm text-slate-500">
            Tick only the sizes this product exists in. Stock is then entered per colour for these sizes.
          </p>
          {getSizesForGender().length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              No sizes are defined for this gender/fit. Add sizes from the Sizes page first.
            </p>
          ) : (
            <>
              <div className="mt-3 flex flex-wrap gap-2">
                {getSizesForGender().map((size) => {
                  const checked = selectedSizeIds.includes(size.id)
                  return (
                    <button
                      key={size.id}
                      type="button"
                      aria-pressed={checked}
                      onClick={() => toggleSize(size.id)}
                      className={cn(
                        'rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors',
                        checked
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400',
                      )}
                    >
                      {size.name}
                    </button>
                  )
                })}
              </div>
              <div className="mt-3 flex gap-4 text-xs">
                <button
                  type="button"
                  className="font-medium text-slate-700 underline"
                  onClick={() => applyProductSizes(getSizesForGender().map((size) => size.id))}
                >
                  Select all
                </button>
                <button type="button" className="font-medium text-slate-700 underline" onClick={() => applyProductSizes([])}>
                  Clear
                </button>
              </div>
            </>
          )}
          {getFieldError('sizes') && <p className="mt-2 text-xs text-red-600">{getFieldError('sizes')}</p>}
        </section>

        {/* Product details */}
        <section className={sectionClassName}>
          <h4 className={sectionTitleClassName}>
            <Shirt className="h-5 w-5 text-slate-500" />
            Product details
          </h4>
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Field label="Fabric type" htmlFor="product-fabric">
              <select id="product-fabric" name="fabricType" defaultValue={initialData?.fabricType || ''} className={inputClassName}>
                <option value="">Select fabric</option>
                {FABRIC_TYPES.map((fabric) => (
                  <option key={fabric.value} value={fabric.value}>
                    {fabric.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Number of pockets" htmlFor="product-pockets" error={getFieldError('pocketCount')}>
              <input
                id="product-pockets"
                type="number"
                name="pocketCount"
                min="0"
                max="20"
                step="1"
                inputMode="numeric"
                defaultValue={initialData?.pocketCount ?? ''}
                onChange={() => clearFieldError('pocketCount')}
                className={fieldInputClass('pocketCount')}
                placeholder="0"
              />
            </Field>
          </div>
        </section>

        {/* Colour selection */}
        <section className={cn(sectionClassName, getFieldError('colors') && 'border-red-300')}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className={sectionTitleClassName}>
              <Palette className="h-5 w-5 text-slate-500" />
              Colours
              <span className="ml-0.5 text-red-500">*</span>
            </h4>
            <span className="text-sm text-slate-500">
              {selectedColors.length} selected
            </span>
          </div>
          {getFieldError('colors') && (
            <p className="mt-2 flex items-start gap-1.5 text-xs text-red-600">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
              {getFieldError('colors')}
            </p>
          )}

          {availableColors.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              No colours available yet. Add colours from the Colours page first.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2">
              {availableColors.map((color) => {
                const isSelected = isColorSelected(color)
                return (
                  <button
                    key={color.id}
                    type="button"
                    onClick={() => toggleColor(color)}
                    aria-pressed={isSelected}
                    className={cn(
                      'group relative rounded-lg border-2 p-2 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400',
                      isSelected ? 'border-slate-900 bg-slate-50' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50',
                    )}
                    title={`${color.name}${color.pantoneCode ? ` - Pantone ${color.pantoneCode}` : ''}`}
                  >
                    <div className="relative mx-auto h-9 w-9">
                      <div className="h-9 w-9 rounded-full border border-slate-200 shadow-sm" style={{ backgroundColor: color.hexCode }} />
                      {isSelected && (
                        <div className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 p-0.5">
                          <Check className="h-3 w-3 text-white" />
                        </div>
                      )}
                    </div>
                    <span className="mt-1 block truncate text-center text-[11px] text-slate-600">{color.name}</span>
                  </button>
                )
              })}
            </div>
          )}
        </section>

        {/* Per-colour images and stock */}
        {selectedColors.map((color) => {
          const sortedImages = [...color.images].sort((a, b) => a.order - b.order)
          const uploading = uploadingByColor[color.id] || 0
          const inventory = sizeInventory[color.id] || []
          const colorTotal = inventory.reduce((sum, s) => sum + (s.quantity || 0), 0)

          return (
            <section key={color.id} className={sectionClassName}>
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="h-8 w-8 flex-shrink-0 rounded-full border border-slate-300" style={{ backgroundColor: color.hex }} />
                  <div className="min-w-0">
                    <h5 className="truncate text-base font-semibold text-slate-900">{color.name}</h5>
                    <p className="text-xs text-slate-500">
                      {color.hex}
                      {color.pantone ? ` · Pantone ${color.pantone}` : ''}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  icon={Trash2}
                  onClick={() => removeColor(color.id)}
                  className="text-red-600 hover:bg-red-50 hover:text-red-700"
                  aria-label={`Remove colour ${color.name}`}
                >
                  <span className="hidden sm:inline">Remove</span>
                </Button>
              </div>

              {/* Image upload */}
              <div className="mt-4">
                <p className={labelClassName}>
                  Images
                  <span className="ml-1 font-normal text-slate-400">({color.images.length})</span>
                </p>
                <label
                  className={cn(
                    'flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-5 text-center transition-colors',
                    dragOverColorId === color.id ? 'border-slate-500 bg-slate-100' : 'border-slate-300 hover:border-slate-400 hover:bg-slate-50',
                  )}
                  onDrop={(e) => handleImageDrop(e, color.id)}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setDragOverColorId(color.id)
                  }}
                  onDragLeave={() => setDragOverColorId(null)}
                >
                  {uploading > 0 ? (
                    <Loader2 className="mb-1.5 h-6 w-6 animate-spin text-slate-500" />
                  ) : (
                    <Upload className="mb-1.5 h-6 w-6 text-slate-400" />
                  )}
                  <span className="text-sm text-slate-600">
                    {uploading > 0 ? (
                      `Uploading ${uploading} image${uploading > 1 ? 's' : ''}…`
                    ) : (
                      <>
                        Drag and drop images here, or <span className="font-medium text-slate-900 underline">browse</span>
                      </>
                    )}
                  </span>
                  <span className="mt-1 text-xs text-slate-400">JPG, PNG, GIF or WebP, up to 5 MB each</span>
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleImageUpload(color.id, e.target.files)
                      e.target.value = ''
                    }}
                  />
                </label>

                {sortedImages.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {sortedImages.map((image, index) => (
                      <div key={image.id} className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                        <div className="relative">
                          <img
                            src={image.url}
                            alt={`${color.name} ${index + 1}`}
                            className={cn(
                              'h-28 w-full rounded-md border-2 object-cover',
                              image.isMain ? 'border-amber-400' : 'border-slate-200',
                            )}
                          />
                          {image.isMain && (
                            <span className="absolute left-1 top-1 inline-flex items-center gap-1 rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-medium text-white">
                              <Star className="h-3 w-3 fill-current" />
                              Main
                            </span>
                          )}
                          <span className="absolute right-1 top-1 rounded bg-slate-900/70 px-1.5 py-0.5 text-[10px] text-white">
                            #{index + 1}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setMainImage(color.id, image.id)}
                            disabled={image.isMain}
                            className={cn(
                              smallButtonClassName,
                              'flex-1',
                              image.isMain ? 'bg-amber-100 text-amber-800' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-amber-50',
                            )}
                            title={image.isMain ? 'Main image' : 'Set as main image'}
                          >
                            <Star className={cn('mr-1 h-3 w-3', image.isMain && 'fill-current')} />
                            {image.isMain ? 'Main' : 'Set main'}
                          </button>
                          <button
                            type="button"
                            onClick={() => moveImage(color.id, image.id, -1)}
                            disabled={index === 0}
                            className={cn(smallButtonClassName, 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100')}
                            aria-label="Move image up"
                            title="Move earlier"
                          >
                            <ChevronUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveImage(color.id, image.id, 1)}
                            disabled={index === sortedImages.length - 1}
                            className={cn(smallButtonClassName, 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100')}
                            aria-label="Move image down"
                            title="Move later"
                          >
                            <ChevronDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeImage(color.id, image.id)}
                            className={cn(smallButtonClassName, 'bg-white text-red-600 ring-1 ring-slate-200 hover:bg-red-50')}
                            aria-label="Delete image"
                            title="Delete image"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {sortedImages.length > 1 && (
                  <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-500">
                    <Info className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
                    The main image (star) is shown in listings; use the arrows to set the gallery order.
                  </p>
                )}
              </div>

              {/* Size inventory */}
              <div className="mt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className={cn(labelClassName, 'mb-0 flex items-center gap-1.5')}>
                    <Ruler className="h-4 w-4 text-slate-500" />
                    Stock per size
                  </p>
                  <span className="text-xs text-slate-500">
                    Total: <span className="font-medium text-slate-700">{colorTotal}</span> units
                  </span>
                </div>
                {inventory.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-500">
                    No sizes chosen yet. Tick this product&apos;s sizes in &quot;Sizes for this product&quot; above.
                  </p>
                ) : (
                  <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
                    {inventory.map((sizeData, index) => {
                      const inputId = `stock-${color.id}-${sizeData.sizeId}`
                      return (
                        <div key={sizeData.sizeId} className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                          <label htmlFor={inputId} className="mb-1 block text-center text-xs font-semibold text-slate-700">
                            {sizeData.sizeName}
                          </label>
                          <input
                            id={inputId}
                            type="number"
                            min="0"
                            step="1"
                            inputMode="numeric"
                            value={sizeData.quantity}
                            onChange={(e) => {
                              const value = parseInt(e.target.value, 10)
                              updateInventory(color.id, index, Number.isNaN(value) ? 0 : Math.max(0, value))
                              clearFieldError('inventory')
                            }}
                            onFocus={(e) => e.target.select()}
                            className={cn(
                              inputClassName,
                              'px-2 py-1.5 text-center',
                              sizeData.quantity === 0 && 'text-slate-400',
                            )}
                            placeholder="0"
                          />
                        </div>
                      )
                    })}
                  </div>
                )}
                {getFieldError('inventory') && <p className="mt-1 text-xs text-red-600">{getFieldError('inventory')}</p>}
              </div>
            </section>
          )
        })}

        {/* SEO and settings */}
        <section className={sectionClassName}>
          <h4 className={sectionTitleClassName}>
            <Info className="h-5 w-5 text-slate-500" />
            SEO and visibility
          </h4>
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Field label="Meta title" htmlFor="product-meta-title">
              <input id="product-meta-title" type="text" name="metaTitle" defaultValue={initialData?.metaTitle} className={inputClassName} placeholder="SEO page title" />
            </Field>
            <Field label="Meta description" htmlFor="product-meta-desc">
              <input id="product-meta-desc" type="text" name="metaDescription" defaultValue={initialData?.metaDescription} className={inputClassName} placeholder="SEO page description" />
            </Field>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-6">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                name="isActive"
                defaultChecked={initialData?.isActive !== false}
                className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
              />
              Active (visible in the store)
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                name="isFeatured"
                defaultChecked={Boolean(initialData?.isFeatured)}
                className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
              />
              Featured product
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                name="isPreOrder"
                defaultChecked={Boolean(initialData?.isPreOrder)}
                className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
              />
              Pre-order (can be ordered without stock)
            </label>
          </div>
        </section>
      </form>
    </Modal>
  )
}
