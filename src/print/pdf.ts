import { PDFDocument, rgb } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { width, height, type Sheet } from './layout'
const color = (hex: string) =>
  rgb(...([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]))
// fontkit 1.1.1 writes short loca offsets in two-byte units. Noto SC has
// odd glyph lengths. Align only this export's subset, never the installed font.
interface TrueTypeSubset extends fontkit.Subset {
  _addGlyph: (id: number) => number
  glyf: Uint8Array[]
  offset: number
}
const alignedKit = {
  create(bytes: Uint8Array) {
    const face = fontkit.create(bytes)
    const create = face.createSubset.bind(face)
    face.createSubset = () => {
      const subset = create() as TrueTypeSubset
      const add = subset._addGlyph.bind(subset)
      subset._addGlyph = (id) => {
        const i = add(id)
        const glyph = subset.glyf[i]
        if (glyph.length % 2) {
          const factory = glyph.constructor
          if (!('alloc' in factory) || typeof factory.alloc !== 'function')
            throw Error('Unsupported fontkit buffer')
          const aligned: Uint8Array = factory.alloc(glyph.length + 1)
          aligned.set(glyph)
          subset.glyf[i] = aligned
          subset.offset++
        }
        return i
      }
      return subset
    }
    return face
  },
}
export async function createPdf(sheets: Sheet[], bytes: Uint8Array) {
  const doc = await PDFDocument.create()
  doc.registerFontkit(alignedKit)
  const font = await doc.embedFont(bytes, { subset: true })
  for (const sheet of sheets) {
    const page = doc.addPage([width, height])
    for (const m of sheet.marks) {
      if (m.kind === 'box')
        page.drawRectangle({
          x: m.x,
          y: height - m.y - m.h,
          width: m.w,
          height: m.h,
          color: color(m.color),
        })
      else if (m.text) {
        const span = font.widthOfTextAtSize(m.text, m.size)
        const scale = span > m.limit ? m.limit / span : 1
        page.drawText(m.text, {
          font,
          x: m.x - (m.right ? span * scale : 0),
          y: height - m.y,
          size: m.size * scale,
          color: color(m.color),
        })
      }
    }
  }
  return doc.save()
}
