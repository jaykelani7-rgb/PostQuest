import type { GlobalConfig } from 'payload'
import { isPayloadAdmin } from '../access/isPayloadAdmin'
import { expireTags } from '../collections/expireTags'
import { questOptions } from '../league/domain/quests'

export const Season: GlobalConfig = {
  slug: 'season',
  label: 'Season schedule',
  admin: {
    group: 'Build League',
    description:
      'When each pack opens during your hackathon. Leave a date empty to keep that pack open.',
  },
  access: {
    read: () => true,
    update: isPayloadAdmin,
  },
  hooks: {
    afterChange: [
      ({ doc, req }) => {
        expireTags(req, 'season')
        return doc
      },
    ],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      maxLength: 48,
      defaultValue: 'Series 07 · Hackathon edition',
    },
    {
      name: 'packs',
      type: 'array',
      labels: { singular: 'Pack', plural: 'Packs' },
      validate: (rows: unknown) => {
        const quests = ((rows as { quest?: string }[] | null) ?? []).map((row) => row.quest)
        return new Set(quests).size === quests.length || 'Each pack can appear only once.'
      },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'quest', type: 'select', required: true, options: questOptions },
            { name: 'moment', type: 'text', required: true, maxLength: 32 },
          ],
        },
        {
          name: 'opensAt',
          type: 'date',
          admin: {
            date: { pickerAppearance: 'dayAndTime' },
            description: 'Optional. The pack stays sealed until this time.',
          },
        },
        {
          name: 'cue',
          type: 'text',
          maxLength: 90,
          admin: { description: 'An if-then reminder, such as “When our first test passes”.' },
        },
      ],
    },
  ],
}
