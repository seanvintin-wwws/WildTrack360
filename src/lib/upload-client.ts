/**
 * Browser-side helpers for sending photos and documents to the server.
 *
 * Vercel refuses any request over 4.5 MB before it reaches our code, and a
 * phone photo is often bigger than that. Photos are therefore shrunk in the
 * browser first, which also makes them quicker to send on a weak signal.
 */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024
const MAX_PHOTO_EDGE = 2000
const SMALL_ENOUGH_BYTES = 1024 * 1024
const WEB_SAFE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

export const PHOTO_TOO_LARGE_MESSAGE =
  'This photo is too large to send. Please choose a smaller one.'
export const PHOTO_UNREADABLE_MESSAGE =
  "This photo can't be opened here. Please choose a JPEG or PNG photo."

/** Largest size that fits inside maxEdge, keeping the shape. Never enlarges. */
export function fitWithin(width: number, height: number, maxEdge: number) {
  const scale = Math.min(1, maxEdge / Math.max(width, height))
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

type Decoded = { source: CanvasImageSource; width: number; height: number; close: () => void }

async function decode(file: File): Promise<Decoded> {
  // An <img> applies the phone's rotation setting in every current browser.
  const url = URL.createObjectURL(file)
  const image = new Image()
  image.src = url
  try {
    await image.decode()
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
  return {
    source: image,
    width: image.naturalWidth,
    height: image.naturalHeight,
    close: () => URL.revokeObjectURL(url),
  }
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
  context.drawImage(decoded.source, 0, 0, width, height)
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
}

/**
 * Returns a file that is safe to upload: the original if it is already small,
 * otherwise a smaller JPEG copy. Throws a message fit to show to the user.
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
    if (webSafe && file.size <= MAX_UPLOAD_BYTES) return file
    throw new Error(webSafe ? PHOTO_TOO_LARGE_MESSAGE : PHOTO_UNREADABLE_MESSAGE)
  }

  try {
    for (const [maxEdge, quality] of [[MAX_PHOTO_EDGE, 0.85], [1400, 0.75]] as const) {
      const blob = await toJpeg(decoded, maxEdge, quality)
      if (!blob || blob.size > MAX_UPLOAD_BYTES) continue
      if (webSafe && blob.size >= file.size && file.size <= MAX_UPLOAD_BYTES) return file
      const name = `${file.name.replace(/\.[^.]*$/, '') || 'photo'}.jpg`
      return new File([blob], name, { type: 'image/jpeg', lastModified: file.lastModified })
    }
  } finally {
    decoded.close()
  }

  if (webSafe && file.size <= MAX_UPLOAD_BYTES) return file
  throw new Error(PHOTO_TOO_LARGE_MESSAGE)
}

/**
 * Reads the reason an upload failed. The host answers an oversized request
 * with a plain page, so this must not assume the reply is JSON.
 */
export async function readUploadError(response: Response, fallback: string): Promise<string> {
  if (response.status === 413) return 'This file is too large to send. Please choose one under 4 MB.'
  try {
    const body = (await response.json()) as { error?: unknown }
    if (typeof body?.error === 'string' && body.error) return body.error
  } catch {
    // Not JSON; use the fallback.
  }
  return fallback
}
