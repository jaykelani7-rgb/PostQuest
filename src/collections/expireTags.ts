import { revalidateTag } from 'next/cache'
import type { PayloadRequest } from 'payload'

/**
 * Expire cached frontend reads so the next request renders fresh data.
 * Outside a Next.js request (for example a CLI seed) there is no cache to expire.
 */
export function expireTags(req: PayloadRequest, ...tags: (string | false | null | undefined)[]) {
  for (const tag of new Set(tags.filter(Boolean) as string[])) {
    try {
      revalidateTag(tag, { expire: 0 })
    } catch {
      req.payload.logger.debug(`Skipped cache expiry for ${tag} outside a request`)
    }
  }
}

export function relationId(value: unknown): string | number | undefined {
  if (value && typeof value === 'object' && 'id' in value) return (value as { id: string | number }).id
  if (typeof value === 'string' || typeof value === 'number') return value
  return undefined
}
