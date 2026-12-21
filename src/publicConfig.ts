export const version = '2.2'
const env = import.meta.env
export const sandbox = (env.VITE_APP_MODE ?? 'sandbox') === 'sandbox'
function https(value?: string) {
  try {
    const url = new URL(value || '')
    if (url.protocol === 'https:') return url.href
  } catch {}
  return ''
}
export const repo = https(env.VITE_PUBLIC_GITHUB_URL) || 'https://github.com/Chriskilling/nova-erp'
const email = env.VITE_PUBLIC_CONTACT_EMAIL
export const contact =
  https(env.VITE_PUBLIC_CONTACT_URL) ||
  (email && /^[^\s@?]+@[^\s@?]+\.[a-z]+$/i.test(email)
    ? 'mailto:' + email
    : 'https://github.com/Chriskilling')
export const site = https(env.VITE_PUBLIC_SITE_URL)
export const prefs = 'nova.prefs.v1'
export function publicLang() {
  const lang = new URLSearchParams(location.hash.split('?')[1]).get('lang')
  return lang === 'en' || lang === 'zh' ? lang : undefined
}
