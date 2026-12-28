import { Forbidden } from 'payload'
import type { Access, CollectionConfig } from 'payload'

const isPayloadAdmin: Access = ({ req }) => req.user?.collection === 'admins'

export const Admins: CollectionConfig = {
  slug: 'admins',
  access: {
    create: () => false,
    delete: () => false,
    read: isPayloadAdmin,
    update: isPayloadAdmin,
  },
  admin: {
    useAsTitle: 'email',
  },
  auth: {
    cookies: { secure: process.env.NEXT_PUBLIC_SITE_URL?.startsWith('https://') ?? false },
  },
  hooks: {
    beforeOperation: [
      ({ operation, req }) => {
        // No SMTP adapter is configured. Do not write reset links into server logs.
        if (operation === 'forgotPassword') throw new Forbidden()
        if (operation === 'create' && !req.context.bootstrapAdmin) throw new Forbidden()
      },
    ],
  },
  fields: [
    // Email added by default
    // Add more fields as needed
  ],
  versions: false,
}
