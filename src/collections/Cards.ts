import { saveSource } from '../league/server/sources'
import { saveTest, type Setup } from '../league/server/playtests'
import { APIError } from 'payload'
import { canSubmit, isSealed, linkCode } from '../league/server/submissions'
import type { CollectionConfig } from 'payload'
import { isPayloadAdmin, serverOnly } from '../access/isPayloadAdmin'
import { ideaFor, questOptions } from '../league/domain/quests'
import { evaluate, tiers, traits } from '../league/domain/rarity'
import { expireTags, relationId } from './expireTags'

export const Cards: CollectionConfig = {
  slug: 'cards',
  admin: {
    useAsTitle: 'story',
    group: 'Build League',
    defaultColumns: ['story', 'quest', 'tier', 'handle', 'team', 'createdAt'],
    description: 'Cards people chose to publish at a public link.',
  },
  // Publishing a card is anonymous and deliberate; editing or removing one is for CMS editors.
  access: {
    create: canSubmit,
    read: () => true,
    update: isPayloadAdmin,
    delete: isPayloadAdmin,
  },
  defaultSort: '-createdAt',
  hooks: {
    // Rarity is always recomputed from the text with the same rules the browser uses.
    beforeChange: [
      async ({ data, originalDoc, operation, req }) => {
        if (operation === 'create' && req.context.leagueSubmission) {
          const season = await req.payload.findGlobal({
            slug: 'season',
            req,
            depth: 0,
            overrideAccess: false,
          })
          if (isSealed(season.packs, data.quest))
            throw new APIError('This pack is still sealed.', 400)
        }
        const merged = { ...originalDoc, ...data }
        const idea = ideaFor(merged.quest)
        if (idea) {
          const result = evaluate(idea, {
            story: merged.story ?? '',
            detail: merged.detail ?? '',
            question: merged.question ?? '',
          })
          data.tier = result.tier
          data.traits = result.earned
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, req, operation }) => {
        if (operation === 'create' && req.context.leagueSubmission && req.context.testSetup)
          await saveTest(req, doc, req.context.testSetup as Setup)
        if (operation === 'create' && req.context.leagueSubmission && req.context.source)
          await saveSource(req, doc, req.context.source)
        const team = relationId(doc.team)
        const previousTeam = relationId(previousDoc?.team)
        expireTags(
          req,
          `card:${doc.slug}`,
          previousDoc?.slug && `card:${previousDoc.slug}`,
          team !== undefined && `team-cards:${team}`,
          previousTeam !== undefined && `team-cards:${previousTeam}`,
        )
        return doc
      },
    ],
    afterDelete: [
      ({ doc, req }) => {
        const team = relationId(doc.team)
        expireTags(req, `card:${doc.slug}`, team !== undefined && `team-cards:${team}`)
        return doc
      },
    ],
  },
  fields: [
    {
      name: 'slug',
      type: 'slug',
      defaultValue: linkCode,
      admin: { readOnly: true, description: 'Link code for /card/…, generated automatically.' },
    },
    { name: 'quest', type: 'select', required: true, index: true, options: questOptions },
    { name: 'story', type: 'textarea', required: true, minLength: 1, maxLength: 240 },
    { name: 'detail', type: 'textarea', maxLength: 180 },
    { name: 'question', type: 'text', maxLength: 110 },
    { name: 'handle', type: 'text', maxLength: 28 },
    { name: 'art', type: 'upload', relationTo: 'card-art' },
    {
      name: 'team',
      type: 'relationship',
      relationTo: 'teams',
      index: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'tier',
      type: 'select',
      index: true,
      options: [...tiers],
      access: { create: serverOnly, update: serverOnly },
      admin: { position: 'sidebar', readOnly: true, description: 'Calculated from the writing.' },
    },
    {
      name: 'traits',
      type: 'select',
      hasMany: true,
      options: traits.map((trait) => ({ label: trait.name, value: trait.id })),
      access: { create: serverOnly, update: serverOnly },
      admin: { position: 'sidebar', readOnly: true },
    },
  ],
  timestamps: true,
}
