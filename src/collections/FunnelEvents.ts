import { canSubmit } from '../league/server/submissions'
import type { CollectionConfig } from 'payload'
import { isPayloadAdmin } from '../access/isPayloadAdmin'
import { funnelSteps } from '../league/domain/funnel'
import { questOptions } from '../league/domain/quests'
import { tiers } from '../league/domain/rarity'

/** Append-only, anonymous step counts. Public visitors can add a step but never read one. */
export const FunnelEvents: CollectionConfig = {
  slug: 'funnel-events',
  labels: { singular: 'Funnel step', plural: 'Funnel steps' },
  admin: {
    useAsTitle: 'step',
    group: 'Insights',
    defaultColumns: ['step', 'quest', 'tier', 'createdAt'],
    description: 'Anonymous steps such as “Opened a pack”. Never contains what people write.',
  },
  access: {
    create: canSubmit,
    read: isPayloadAdmin,
    update: () => false,
    delete: isPayloadAdmin,
  },
  defaultSort: '-createdAt',
  fields: [
    {
      name: 'step',
      type: 'select',
      required: true,
      index: true,
      options: funnelSteps.map((step) => ({ ...step })),
    },
    { name: 'quest', type: 'select', options: questOptions },
    { name: 'tier', type: 'select', options: [...tiers] },
    {
      name: 'visitor',
      type: 'text',
      required: true,
      index: true,
      maxLength: 40,
      admin: { description: 'Random per-browser ID. Not linked to a person.' },
    },
    { name: 'team', type: 'relationship', relationTo: 'teams' },
  ],
  timestamps: true,
}
