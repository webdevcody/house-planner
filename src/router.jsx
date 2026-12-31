import { createRouter } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen.ts'

export function getRouter() {
  const base = import.meta.env.BASE_URL
  // Static hosts serve the same shell at the directory and its explicit index URL.
  if (!import.meta.env.SSR && location.pathname === `${base}index.html`) {
    history.replaceState(history.state, '', base + location.search + location.hash)
  }
  return createRouter({ routeTree })
}
