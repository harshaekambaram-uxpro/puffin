import type { Access, CollectionConfig } from 'payload'
import { projectSchema } from '../lib/typeface'
const owned: Access = ({ req: { user } }) =>
  user?.collection === 'users' ? { owner: { equals: user.id } } : false
const serverOnly = { create: () => false, update: () => false }
export const Typefaces: CollectionConfig = {
  slug: 'typefaces',
  admin: { useAsTitle: 'name' },
  access: {
    create: ({ req }) => req.user?.collection === 'users',
    read: owned,
    update: owned,
    delete: owned,
  },
  hooks: {
    beforeValidate: [
      ({ req, data, originalDoc }) => {
        if (data && req.user?.collection === 'users') {
          data.owner = req.user.id
          data.key = originalDoc?.key ?? `${req.user.id}:${data.design?.id}`
          data.name = data.design?.name ?? originalDoc?.name
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'owner',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      access: serverOnly,
    },
    { name: 'key', type: 'text', required: true, unique: true, access: serverOnly },
    { name: 'name', type: 'text', required: true, access: serverOnly },
    {
      name: 'design',
      type: 'json',
      required: true,
      validate: (value, { data }) => {
        const result = projectSchema.safeParse(value)
        if (!result.success) return 'Invalid typeface data.'
        if (
          typeof (data as { key?: string })?.key === 'string' &&
          !(data as { key: string }).key.endsWith(':' + result.data.id)
        )
          return 'Project identity cannot change.'
        return true
      },
    },
  ],
}
