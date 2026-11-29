import type { MetadataRoute } from 'next'

/** Lets phones and computers install the store like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Casalogy - Medical wear made in Tunisia',
    short_name: 'Casalogy',
    description: 'Scrubs, lab coats and accessories for medical students and healthcare professionals in Tunisia.',
    start_url: '/?source=app',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#fbfbf8',
    theme_color: '#1f2927',
    lang: 'en',
    categories: ['shopping', 'medical'],
    icons: [
      { src: '/favicon/android-chrome-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/favicon/android-chrome-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/favicon/maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'New arrivals', url: '/new-arrivals' },
      { name: 'Shop all products', url: '/shop' },
      { name: 'My orders', url: '/orders' },
    ],
  }
}
