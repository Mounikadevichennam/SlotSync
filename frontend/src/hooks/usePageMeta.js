import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const SITE_URL = (import.meta.env.VITE_SITE_URL || '').replace(/\/+$/, '')

/**
 * Update document title, meta description, and canonical link tag per route.
 */
export function usePageMeta({ title, description, noIndex = false }) {
  const { pathname } = useLocation()

  useEffect(() => {
    document.title = title ? `${title} | SlotSync` : 'SlotSync — Smart College Mess Entry Management'

    if (description) {
      let meta = document.querySelector('meta[name="description"]')
      if (!meta) {
        meta = document.createElement('meta')
        meta.setAttribute('name', 'description')
        document.head.appendChild(meta)
      }
      meta.setAttribute('content', description)
    }

    let robots = document.querySelector('meta[name="robots"]')
    if (!robots) {
      robots = document.createElement('meta')
      robots.setAttribute('name', 'robots')
      document.head.appendChild(robots)
    }
    robots.setAttribute('content', noIndex ? 'noindex, nofollow' : 'index, follow')

    if (SITE_URL) {
      let canonical = document.querySelector('link[rel="canonical"]')
      if (!canonical) {
        canonical = document.createElement('link')
        canonical.setAttribute('rel', 'canonical')
        document.head.appendChild(canonical)
      }
      canonical.setAttribute('href', `${SITE_URL}${pathname}`)
    }
  }, [title, description, noIndex, pathname])
}
