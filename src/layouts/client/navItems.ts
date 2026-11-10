import { BookHeart, ChefHat, Compass, Home, UserRound, type LucideIcon } from 'lucide-react'

export interface NavItem {
  to: string
  labelKey: 'nav.home' | 'nav.explore' | 'nav.myCooking' | 'nav.favorites' | 'nav.profile'
  icon: LucideIcon
  end?: boolean
}

export const clientNavItems: NavItem[] = [
  { to: '/', labelKey: 'nav.home', icon: Home, end: true },
  { to: '/explore', labelKey: 'nav.explore', icon: Compass },
  { to: '/my-cooking', labelKey: 'nav.myCooking', icon: ChefHat },
  { to: '/favorites', labelKey: 'nav.favorites', icon: BookHeart },
  { to: '/profile', labelKey: 'nav.profile', icon: UserRound },
]

/** Route `handle` metadata read by the client layout. */
export interface ClientRouteHandle {
  /** Hide the mobile tab bar (pages with their own sticky bottom action). */
  hideTabBar?: boolean
  /** Remove the desktop top bar and page padding (full-bleed pages). */
  bare?: boolean
}
