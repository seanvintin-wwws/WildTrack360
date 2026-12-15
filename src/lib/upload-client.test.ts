import { afterEach, describe, expect, it, vi } from 'vitest'
import { fitWithin, isHeicFile, preparePhotoForUpload, readUploadError, uploadPdf } from './upload-client'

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
  it('copes with a plain-text page from the host', async () => {
    const res = new Response('Request Entity Too Large', { status: 413 })
    expect(await readUploadError(res, 'Upload failed')).toBe('Upload failed')
  })
  it('uses the server message, or the fallback when there is none', async () => {
    expect(await readUploadError(Response.json({ error: 'No file provided' }, { status: 400 }), 'x')).toBe('No file provided')
    expect(await readUploadError(new Response('<html>', { status: 500 }), 'Upload failed')).toBe('Upload failed')
  })
})

describe('isHeicFile', () => {
  const withBrand = (brand: string) => new File([new Uint8Array(4), `ftyp${brand}`, 'rest'], 'IMG_1', { type: '' })
  it('spots an iPhone photo even when the computer does not know its type', async () => {
    expect(await isHeicFile(withBrand('heic'))).toBe(true)
    expect(await isHeicFile(withBrand('mif1'))).toBe(true)
  })
  it('is not fooled by video or JPEG', async () => {
    expect(await isHeicFile(withBrand('isom'))).toBe(false)
    expect(await isHeicFile(new File([new Uint8Array([255, 216, 255, 224, 0, 16])], 'a.jpg'))).toBe(false)
  })
})

describe('uploadPdf', () => {
  afterEach(() => vi.unstubAllGlobals())
  const pdf = (bytes: number) => new File(['%PDF-1.7', new Uint8Array(bytes)], 'report.pdf', { type: 'application/pdf' })

  it('sends a small PDF the ordinary way', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ key: 'k1' }, { status: 201 }))
    vi.stubGlobal('fetch', fetchMock)
    expect(await uploadPdf(pdf(1000))).toBe('k1')
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual(['/api/upload/document'])
  })
  it('sends a 20 MB PDF straight to storage', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ key: 'k2', uploadUrl: 'https://storage.example/put' }, { status: 201 }))
      .mockResolvedValueOnce(new Response('{}'))
    vi.stubGlobal('fetch', fetchMock)
    expect(await uploadPdf(pdf(20 * 1024 * 1024))).toBe('k2')
    expect(fetchMock.mock.calls[1][0]).toBe('https://storage.example/put')
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ method: 'PUT' })
  })
  it('falls back to the ordinary way when storage has no direct links', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ key: 'unused', uploadUrl: null }, { status: 201 }))
      .mockResolvedValueOnce(Response.json({ key: 'k3' }, { status: 201 }))
    vi.stubGlobal('fetch', fetchMock)
    expect(await uploadPdf(pdf(5 * 1024 * 1024))).toBe('k3')
  })
  it('refuses something that is not a PDF', async () => {
    await expect(uploadPdf(new File(['hello'], 'x.pdf'))).rejects.toThrow(/not a PDF/)
  })
})
