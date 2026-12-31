// Which face the app wears. The standalone app ("own") has its own name and icon and carries no
// Northridge cards. Build with VITE_BRAND=own for that; anything else is the Northridge version.
export const OWN = import.meta.env.VITE_BRAND === 'own'
export const BRAND = OWN
  ? { name: 'Homeschool Companion', top: 'Homeschool', bottom: 'Companion', logoAlt: 'Homeschool Companion', cards: false }
  : { name: 'Northridge Homeschool Companion', top: 'Northridge', bottom: 'Homeschool Companion', logoAlt: 'Northridge Learning', cards: true }
// VITE_TESTING=1 marks a test copy: a label on the first screen, and search engines are told to stay out.
export const TESTING = !!import.meta.env.VITE_TESTING
export const SUPPORT = String(import.meta.env.VITE_SUPPORT_EMAIL || '')
