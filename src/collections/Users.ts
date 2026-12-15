import type { Access, CollectionConfig } from 'payload'
const self: Access = ({ req: { user } }) =>
  user?.collection === 'users' ? { id: { equals: user.id } } : false
export const Users: CollectionConfig = {
  slug: 'users',
  auth: { tokenExpiration: 604800, useSessions: true },
  admin: { useAsTitle: 'name' },
  access: {
    admin: () => false,
    create: ({ req }) => !req.user && req.context.signup === true && req.payloadAPI === 'local',
    read: self,
    update: self,
    delete: () => false,
    unlock: () => false,
  },
  fields: [
    { name: 'name', type: 'text', required: true, maxLength: 80 },
    { name: 'studio', type: 'text', maxLength: 100 },
  ],
}
