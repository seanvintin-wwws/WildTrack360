import { NextResponse } from 'next/server'
import { auth } from '@/lib/clerk-server'
import { randomUUID } from 'node:crypto'
import { createDirectUploadUrl, StorageNotConfiguredError } from '@/lib/s3'
import { getUserRole, hasPermission } from '@/lib/rbac'
import { logAudit } from '@/lib/audit'
import { route } from '@/lib/openapi/route'
import { uploadDocumentLinkContract } from '../../openapi'

const MAX_FILE_SIZE = 100 * 1024 * 1024 // 100MB

export const POST = route(uploadDocumentLinkContract, async ({ body }) => {
  const { userId, orgId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!orgId) return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })

  const role = await getUserRole(userId, orgId)
  if (!hasPermission(role, 'compliance:draft_permanent_care')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  if (body.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: 'File too large. Maximum size is 100MB.' }, { status: 400 })
  }

  const sanitizedName = body.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')
  // The key is chosen here, never by the browser, so a link can only ever
  // write a new file inside the caller's own organisation.
  const key = `orgs/${orgId}/documents/${randomUUID()}-${sanitizedName}`

  try {
    const uploadUrl = await createDirectUploadUrl(key, 'application/pdf', body.size)
    if (uploadUrl) {
      logAudit({ userId, orgId, action: 'CREATE', entity: 'Document', entityId: null, metadata: { s3Key: key, fileName: body.fileName, direct: true } })
    }
    return { data: { key, fileName: body.fileName, uploadUrl }, status: 201 as const }
  } catch (error) {
    console.error('Document link error:', error)
    if (error instanceof StorageNotConfiguredError) {
      return NextResponse.json({ error: 'File storage has not been set up yet. Please tell your administrator.' }, { status: 503 })
    }
    return NextResponse.json({ error: 'Upload failed. Please try again.' }, { status: 500 })
  }
})
