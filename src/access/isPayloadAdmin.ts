import type { Access, FieldAccess } from 'payload'

/** CMS editors signed in to Payload Admin. Public visitors are never authenticated. */
export const isPayloadAdmin: Access = ({ req }) => req.user?.collection === 'admins'

export const serverOnly: FieldAccess = () => false
