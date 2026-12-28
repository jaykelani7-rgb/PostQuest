import { canSubmit } from '../league/server/submissions'
import type { CollectionConfig } from 'payload'
import { isPayloadAdmin } from '../access/isPayloadAdmin'
import { expireTags } from './expireTags'

export const Teams: CollectionConfig = {
  slug: 'teams',
  admin: {
    useAsTitle: 'name',
    group: 'Build League',
    defaultColumns: ['name', 'slug', 'createdAt'],
    description: 'Team decks. Anyone with a team link can add their card to it.',
  },
  // Anyone can start a team deck and read it; only CMS editors can rename or remove one.
  access: {
    create: canSubmit,
    read: () => true,
    update: isPayloadAdmin,
    delete: isPayloadAdmin,
  },
  hooks: {
    afterChange: [
      ({ doc, previousDoc, req, operation }) => {
        expireTags(
          req,
          operation === 'update' && 'card-teams',
          `team:${doc.slug}`,
          previousDoc?.slug && `team:${previousDoc.slug}`,
        )
        return doc
      },
    ],
    afterDelete: [
      ({ doc, req }) => {
        expireTags(req, 'card-teams', `team:${doc.slug}`, `team-cards:${doc.id}`)
        return doc
      },
    ],
  },
  fields: [
    { name: 'name', type: 'text', required: true, minLength: 2, maxLength: 48 },
    { name: 'slug', type: 'slug', useAsSlug: 'name' },
    {
      name: 'cards',
      type: 'join',
      collection: 'cards',
      on: 'team',
      admin: { defaultColumns: ['quest', 'tier', 'handle', 'createdAt'] },
    },
  ],
  timestamps: true,
}
