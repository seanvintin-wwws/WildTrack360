import { describe, expect, it } from 'vitest'
import { fitWithin, preparePhotoForUpload, readUploadError } from './upload-client'

describe('fitWithin', () => {
  it('shrinks a phone photo and keeps its shape', () => {
    expect(fitWithin(4000, 3000, 2000)).toEqual({ width: 2000, height: 1500 })
    expect(fitWithin(3024, 4032, 2000)).toEqual({ width: 1500, height: 2000 })
  })
  it('never enlarges', () => {
    expect(fitWithin(800, 600, 2000)).toEqual({ width: 800, height: 600 })
  })
})

describe('preparePhotoForUpload', () => {
  it('leaves a small photo untouched', async () => {
    const file = new File([new Uint8Array(1000)], 'a.jpg', { type: 'image/jpeg' })
    expect(await preparePhotoForUpload(file)).toBe(file)
  })
})

describe('readUploadError', () => {
  it('copes with the plain-text page the host sends for oversized files', async () => {
    const res = new Response('Request Entity Too Large', { status: 413 })
    expect(await readUploadError(res, 'x')).toMatch(/too large/)
  })
  it('uses the server message, or the fallback when there is none', async () => {
    expect(await readUploadError(Response.json({ error: 'No file provided' }, { status: 400 }), 'x')).toBe('No file provided')
    expect(await readUploadError(new Response('<html>', { status: 500 }), 'Upload failed')).toBe('Upload failed')
  })
})
