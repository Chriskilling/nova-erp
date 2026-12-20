import { maxQty, skuKey, type Product } from './model'
export const batchLimit = 1000
export const codeValid = (sku: string) => /^[A-Z0-9][A-Z0-9._-]{0,31}$/.test(skuKey(sku))
export const priceInFen = (input: string) => {
  if (!/^\d+(?:\.\d{1,2})?$/.test(input)) return 0
  const [whole, fraction = ''] = input.split('.')
  const n = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return Number.isSafeInteger(n) ? n : 0
}
export function validProduct(p: Product, initial = true) {
  return (
    typeof p.name === 'string' &&
    !!p.name.trim() &&
    p.name.length <= 60 &&
    typeof p.sku === 'string' &&
    codeValid(p.sku) &&
    Number.isSafeInteger(p.priceFen) &&
    p.priceFen > 0 &&
    Number.isSafeInteger(p.threshold) &&
    p.threshold >= 0 &&
    Number.isSafeInteger(p.stock) &&
    p.stock >= 0 &&
    (!initial || p.stock <= maxQty) &&
    [0, 1, 2, 3, 4].includes(p.category) &&
    typeof p.active === 'boolean'
  )
}
