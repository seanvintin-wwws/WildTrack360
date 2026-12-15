/**
 * Browser-side helpers for sending photos and documents to the server.
 *
 * Vercel refuses any request over 4.5 MB before it reaches our code, and a
 * phone photo is often bigger than that. Photos are therefore shrunk in the
 * browser first, which also makes them quicker to send on a weak signal.
 * Nobody is ever asked to find a smaller photo.
 */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024
const SMALL_ENOUGH_BYTES = 1024 * 1024
const WEB_SAFE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

/**
 * Tried in order until the photo fits. The first is enough for a sharp A4
 * print and is what nearly every photo gets. The last always fits.
 */
const QUALITY_STEPS = [
  { maxEdge: 3000, quality: 0.9 },
  { maxEdge: 2560, quality: 0.78 },
  { maxEdge: 2048, quality: 0.75 },
  { maxEdge: 1600, quality: 0.7 },
  { maxEdge: 1200, quality: 0.6 },
] as const

/** For the file picker: any photo, including iPhone HEIC files on a computer. */
export const PHOTO_ACCEPT = 'image/*,.heic,.heif'

export const PHOTO_UNREADABLE_MESSAGE =
  "This file doesn't open as a photo. It may be damaged, or not a photo."

/** Largest size that fits inside maxEdge, keeping the shape. Never enlarges. */
export function fitWithin(width: number, height: number, maxEdge: number) {
  const scale = Math.min(1, maxEdge / Math.max(width, height))
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

type Decoded = { source: CanvasImageSource; width: number; height: number; close: () => void }

/** HEIC files carry their format at byte 4. The file type is often blank on Windows. */
export async function isHeicFile(file: File): Promise<boolean> {
  const header = new TextDecoder('latin1').decode(await file.slice(4, 12).arrayBuffer())
  return /^ftyp(?:hei[cxms]|hev[cxms]|mif1|msf1)$/.test(header)
}

async function decode(file: File): Promise<Decoded> {
  // An <img> applies the phone's rotation setting in every current browser,
  // and Safari can open HEIC this way without any help.
  const url = URL.createObjectURL(file)
  const image = new Image()
  image.src = url
  try {
    await image.decode()
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      close: () => URL.revokeObjectURL(url),
    }
  } catch (error) {
    URL.revokeObjectURL(url)
    if (!(await isHeicFile(file))) throw error
  }

  // Other browsers need a converter. It is large, so load it only when needed.
  const { heicTo } = await import('heic-to/csp')
  const bitmap = await heicTo({ blob: file, type: 'bitmap' })
  return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() }
}

async function toJpeg(decoded: Decoded, maxEdge: number, quality: number): Promise<Blob | null> {
  const { width, height } = fitWithin(decoded.width, decoded.height, maxEdge)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return null
  // JPEG has no transparency; without this, clear areas of a PNG turn black.
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, width, height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(decoded.source, 0, 0, width, height)
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
}

/**
 * Returns a copy of the photo that is small enough to send, whatever its size
 * or format to begin with. Small photos come back untouched. It only fails if
 * the file can't be opened as a photo at all.
 */
export async function preparePhotoForUpload(file: File): Promise<File> {
  const webSafe = WEB_SAFE_TYPES.includes(file.type)
  if (webSafe && file.size <= SMALL_ENOUGH_BYTES) return file
  // Redrawing an animated GIF would keep only its first frame.
  if (file.type === 'image/gif' && file.size <= MAX_UPLOAD_BYTES) return file

  let decoded: Decoded
  try {
    decoded = await decode(file)
  } catch {
    throw new Error(PHOTO_UNREADABLE_MESSAGE)
  }

  try {
    for (const { maxEdge, quality } of QUALITY_STEPS) {
      const blob = await toJpeg(decoded, maxEdge, quality)
      if (!blob || blob.size > MAX_UPLOAD_BYTES) continue
      // Already well compressed: keep the original rather than lose detail.
      if (webSafe && blob.size >= file.size) return file
      const name = `${file.name.replace(/\.[^.]*$/, '') || 'photo'}.jpg`
      return new File([blob], name, { type: 'image/jpeg', lastModified: file.lastModified })
    }
  } finally {
    decoded.close()
  }
  throw new Error(PHOTO_UNREADABLE_MESSAGE)
}

/** A data URL for showing a chosen photo before it is sent. */
export function readPreview(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

async function looksLikePdf(file: File): Promise<boolean> {
  return new TextDecoder('latin1').decode(await file.slice(0, 5).arrayBuffer()) === '%PDF-'
}

/**
 * Sends a PDF and returns its storage key. A scanned report can't be shrunk
 * without risking its text, so a large one goes straight to storage instead.
 */
export async function uploadPdf(file: File): Promise<string> {
  if (!(await looksLikePdf(file))) throw new Error('This file is not a PDF. Please choose a PDF file.')

  if (file.size > MAX_UPLOAD_BYTES) {
    const response = await fetch('/api/upload/document/link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName: file.name, size: file.size }),
    })
    if (!response.ok) throw new Error(await readUploadError(response, 'Upload failed. Please try again.'))
    const { key, uploadUrl } = (await response.json()) as { key: string; uploadUrl: string | null }
    if (uploadUrl) {
      const sent = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/pdf' },
        body: file.slice(0, file.size, 'application/pdf'),
      })
      if (!sent.ok) throw new Error('Upload failed. Please try again.')
      return key
    }
  }

  const form = new FormData()
  form.append('file', file)
  const response = await fetch('/api/upload/document', { method: 'POST', body: form })
  if (!response.ok) throw new Error(await readUploadError(response, 'Upload failed. Please try again.'))
  return ((await response.json()) as { key: string }).key
}

/**
 * Reads the reason an upload failed. The host answers an oversized request
 * with a plain page, so this must not assume the reply is JSON.
 */
export async function readUploadError(response: Response, fallback: string): Promise<string> {
  if (response.status === 413) return fallback
  try {
    const body = (await response.json()) as { error?: unknown }
    if (typeof body?.error === 'string' && body.error) return body.error
  } catch {
    // Not JSON; use the fallback.
  }
  return fallback
}
