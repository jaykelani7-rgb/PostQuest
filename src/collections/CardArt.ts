import { cardArtDir } from '../lib/storage'
import { expireTags } from './expireTags'
import { canSubmit } from '../league/server/submissions'
import { APIError, type CollectionConfig } from 'payload'
import { isPayloadAdmin } from '../access/isPayloadAdmin'

const maxBytes = 1_500_000

/** Screenshots people attach to the cards they publish. Every file is public with its card. */
export const CardArt: CollectionConfig = {
  slug: 'card-art',
  labels: { singular: 'Card art', plural: 'Card art' },
  admin: {
    useAsTitle: 'alt',
    group: 'Build League',
    description: 'Build screenshots attached to published cards.',
  },
  access: {
    create: canSubmit,
    read: () => true,
    update: isPayloadAdmin,
    delete: isPayloadAdmin,
  },
  upload: {
    staticDir: cardArtDir,
    mimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
    modifyResponseHeaders: ({ headers }) => {
      headers.set('Cache-Control', 'public, max-age=0, must-revalidate')
      return headers
    },
  },
  hooks: {
    afterChange: [
      ({ req, doc, operation }) => {
        if (operation === 'update') expireTags(req, 'card-art')
        return doc
      },
    ],
    afterDelete: [
      ({ req, doc }) => {
        expireTags(req, 'card-art')
        return doc
      },
    ],
    beforeValidate: [
      ({ data, operation, req }) => {
        if (operation === 'create' && req.file && req.file.size > maxBytes) {
          throw new APIError('Card art must be smaller than 1.5 MB.', 400)
        }
        return data
      },
    ],
  },
  fields: [{ name: 'alt', type: 'text', required: true, maxLength: 140 }],
}
