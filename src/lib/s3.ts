import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3'
import { del, get, issueSignedToken, presignUrl, put } from '@vercel/blob'

/**
 * Private file storage for photos and documents.
 *
 * Two backends sit behind the same functions:
 *  - Amazon S3 (or anything S3-compatible), used when S3_ACCESS_KEY_ID and
 *    S3_SECRET_ACCESS_KEY are set.
 *  - Vercel Blob, used otherwise when a private Blob store is connected to the
 *    project (BLOB_STORE_ID, or BLOB_READ_WRITE_TOKEN outside Vercel).
 *
 * Objects are always private. The database holds the key, never a URL, and all
 * reads go through the authenticated proxy at /api/photos/serve.
 */
export type StorageBackend = 's3' | 'blob'

export function getStorageBackend(): StorageBackend | null {
  if (process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY) return 's3'
  if (process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN) return 'blob'
  return null
}

export function isStorageConfigured(): boolean {
  return getStorageBackend() !== null
}

export class StorageNotConfiguredError extends Error {
  constructor() {
    super('File storage is not configured: connect a Vercel Blob store or set the S3 credentials')
    this.name = 'StorageNotConfiguredError'
  }
}

/** Named like the S3 error so callers can treat both backends the same way. */
export class ObjectNotFoundError extends Error {
  constructor(key: string) {
    super(`Object not found: ${key}`)
    this.name = 'NoSuchKey'
  }
}

function requireBackend(): StorageBackend {
  const backend = getStorageBackend()
  if (!backend) throw new StorageNotConfiguredError()
  return backend
}

let cachedS3Client: S3Client | null = null

function getS3Client(): S3Client {
  cachedS3Client ??= new S3Client({
    region: process.env.S3_REGION || 'us-east-1',
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: !!process.env.S3_ENDPOINT,
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    },
  })
  return cachedS3Client
}

function getBucketName(): string {
  return process.env.S3_BUCKET_NAME || 'wildtrack360'
}

/**
 * Store a file as a **private** object (no public access).
 * Returns the storage key (NOT a public URL).
 */
export async function uploadToS3(
  buffer: Buffer,
  key: string,
  contentType: string
): Promise<string> {
  if (requireBackend() === 'blob') {
    // addRandomSuffix must stay off: the key we save has to match the object.
    await put(key, buffer, { access: 'private', contentType, addRandomSuffix: false })
    return key
  }

  await getS3Client().send(
    new PutObjectCommand({
      Bucket: getBucketName(),
      Key: key,
      Body: buffer,
      ContentType: contentType,
      // No ACL — objects are private by default
    })
  )

  return key
}

/**
 * Fetch a private object. Returns the body as a Buffer and its content type.
 * Used by the /api/photos proxy route after org-level auth.
 */
export async function getObjectFromS3(key: string): Promise<{
  body: Buffer
  contentType: string
}> {
  if (requireBackend() === 'blob') {
    const result = await get(key, { access: 'private' })
    if (!result || result.statusCode !== 200) throw new ObjectNotFoundError(key)
    return {
      body: Buffer.from(await new Response(result.stream).arrayBuffer()),
      contentType: result.blob.contentType || 'application/octet-stream',
    }
  }

  const response = await getS3Client().send(
    new GetObjectCommand({
      Bucket: getBucketName(),
      Key: key,
    })
  )

  const byteArray = await response.Body!.transformToByteArray()

  return {
    body: Buffer.from(byteArray),
    contentType: response.ContentType || 'application/octet-stream',
  }
}

/**
 * Like getObjectFromS3, but streamed. Vercel limits a response to 4.5 MB
 * unless it is streamed, so anything sent to a browser must use this.
 */
export async function getObjectStreamFromS3(key: string): Promise<{
  stream: ReadableStream<Uint8Array>
  contentType: string
  size: number | null
}> {
  if (requireBackend() === 'blob') {
    const result = await get(key, { access: 'private' })
    if (!result || result.statusCode !== 200) throw new ObjectNotFoundError(key)
    return {
      stream: result.stream,
      contentType: result.blob.contentType || 'application/octet-stream',
      size: result.blob.size ?? null,
    }
  }

  const response = await getS3Client().send(new GetObjectCommand({ Bucket: getBucketName(), Key: key }))
  return {
    stream: response.Body!.transformToWebStream() as ReadableStream<Uint8Array>,
    contentType: response.ContentType || 'application/octet-stream',
    size: response.ContentLength ?? null,
  }
}

/**
 * A short-lived link that lets a browser send one file straight to storage,
 * for files over the 4.5 MB limit on requests to our own server. It only works
 * for this exact key, type and maximum size. Returns null on S3 installs, which
 * have no such limit and use the ordinary upload route.
 */
export async function createDirectUploadUrl(
  key: string,
  contentType: string,
  maximumSizeInBytes: number
): Promise<string | null> {
  if (requireBackend() !== 'blob') return null
  const limits = {
    pathname: key,
    validUntil: Date.now() + 15 * 60 * 1000,
    allowedContentTypes: [contentType],
    maximumSizeInBytes,
  }
  const token = await issueSignedToken({ ...limits, operations: ['put'] })
  const { presignedUrl } = await presignUrl(token, {
    ...limits,
    operation: 'put',
    access: 'private',
    addRandomSuffix: false,
    allowOverwrite: false,
  })
  return presignedUrl
}

/**
 * Delete a private object. Deleting something already gone is not an error.
 */
export async function deleteObjectFromS3(key: string): Promise<void> {
  if (requireBackend() === 'blob') {
    await del(key)
    return
  }

  await getS3Client().send(
    new DeleteObjectCommand({
      Bucket: getBucketName(),
      Key: key,
    })
  )
}

/**
 * Extract the orgId from a storage key.
 * Keys follow either: orgs/{orgId}/... or pindrop/{orgId}/...
 */
export function extractOrgIdFromKey(key: string): string | null {
  const match = key.match(/^(?:orgs|pindrop)\/([^/]+)\//)
  return match ? match[1] : null
}
