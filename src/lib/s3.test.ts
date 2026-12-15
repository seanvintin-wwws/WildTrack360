import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { put, get, del, send } = vi.hoisted(() => ({ put: vi.fn(), get: vi.fn(), del: vi.fn(), send: vi.fn() }))
vi.mock('@vercel/blob', () => ({ put, get, del }))
vi.mock('@aws-sdk/client-s3', () => {
  class Command { constructor(public input: unknown) {} }
  return {
    S3Client: class { send = send },
    PutObjectCommand: class extends Command {},
    GetObjectCommand: class extends Command {},
    DeleteObjectCommand: class extends Command {},
  }
})

import {
  deleteObjectFromS3, extractOrgIdFromKey, getObjectFromS3, getStorageBackend, isStorageConfigured, uploadToS3,
} from './s3'

const KEY = 'orgs/org_1/animals/a1/photo.jpg'

describe('file storage', () => {
  beforeEach(() => {
    for (const name of ['S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'S3_BUCKET_NAME', 'BLOB_STORE_ID', 'BLOB_READ_WRITE_TOKEN']) {
      vi.stubEnv(name, '')
    }
    vi.clearAllMocks()
  })
  afterEach(() => vi.unstubAllEnvs())

  it('says so when nothing is connected, instead of failing obscurely', async () => {
    expect(isStorageConfigured()).toBe(false)
    await expect(uploadToS3(Buffer.from('x'), KEY, 'image/jpeg')).rejects.toMatchObject({ name: 'StorageNotConfiguredError' })
  })

  it('uses the Blob store when one is connected, privately and under the exact key', async () => {
    vi.stubEnv('BLOB_STORE_ID', 'store_1')
    expect(await uploadToS3(Buffer.from('x'), KEY, 'image/jpeg')).toBe(KEY)
    expect(put).toHaveBeenCalledWith(KEY, expect.any(Buffer), { access: 'private', contentType: 'image/jpeg', addRandomSuffix: false })
    expect(send).not.toHaveBeenCalled()
  })

  it('keeps using S3 when S3 keys are set', async () => {
    vi.stubEnv('BLOB_STORE_ID', 'store_1')
    vi.stubEnv('S3_ACCESS_KEY_ID', 'id')
    vi.stubEnv('S3_SECRET_ACCESS_KEY', 'secret')
    expect(getStorageBackend()).toBe('s3')
    await uploadToS3(Buffer.from('x'), KEY, 'image/jpeg')
    expect(send).toHaveBeenCalledOnce()
    expect(put).not.toHaveBeenCalled()
  })

  it('reads a stored photo back byte for byte', async () => {
    vi.stubEnv('BLOB_STORE_ID', 'store_1')
    const bytes = new Uint8Array([255, 216, 0, 7])
    get.mockResolvedValue({ statusCode: 200, stream: new Response(bytes).body, blob: { contentType: 'image/jpeg' } })
    const { body, contentType } = await getObjectFromS3(KEY)
    expect([...body]).toEqual([...bytes])
    expect(contentType).toBe('image/jpeg')
  })

  it('reports a missing photo the way the photo route expects', async () => {
    vi.stubEnv('BLOB_STORE_ID', 'store_1')
    get.mockResolvedValue(null)
    await expect(getObjectFromS3(KEY)).rejects.toMatchObject({ name: 'NoSuchKey' })
  })

  it('deletes from the Blob store', async () => {
    vi.stubEnv('BLOB_STORE_ID', 'store_1')
    await deleteObjectFromS3(KEY)
    expect(del).toHaveBeenCalledWith(KEY)
  })

  it('finds the organisation in a key', () => {
    expect(extractOrgIdFromKey(KEY)).toBe('org_1')
    expect(extractOrgIdFromKey('pindrop/org_2/s/1.jpg')).toBe('org_2')
    expect(extractOrgIdFromKey('elsewhere/org_1/x.jpg')).toBeNull()
  })
})
