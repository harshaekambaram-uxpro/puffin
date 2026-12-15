import { z } from 'zod'
export const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,!?&@'
const percent = z.number().min(0).max(100)
const label = z.string().max(160)
export const projectSchema = z.strictObject({
  id: z.uuid(),
  name: label.trim().min(1),
  classification: z.enum(['Geometric Sans', 'Humanist Sans', 'Contemporary Serif', 'Display']),
  updatedAt: z.iso.datetime(),
  style: z.strictObject({
    weight: percent,
    width: percent,
    contrast: percent,
    roundness: percent,
    xHeight: percent,
    slant: z.number().min(-12).max(18),
  }),
  glyphs: z
    .array(
      z.strictObject({
        char: z.string().length(1),
        path: z
          .string()
          .max(500000)
          .regex(/^[MmZzLlHhVvCcSsQqTtAaEe0-9.,+\s-]*$/),
        status: z.enum(['generated', 'review', 'approved', 'locked']),
        revision: z.int().positive().max(1000000),
      }),
    )
    .length(chars.length)
    .refine((list) => list.map((g) => g.char).join('') === chars),
  metadata: z
    .strictObject({
      familyName: label,
      styleName: label,
      designer: label,
      version: label,
      copyright: z.string().max(500),
      license: z.string().max(4000),
    })
    .optional(),
  kerning: z.record(z.string().length(2), z.number().min(-1000).max(1000)).optional(),
  spacing: z
    .record(
      z.string().length(1),
      z.strictObject({
        left: z.number().min(-1000).max(1000),
        right: z.number().min(-1000).max(1000),
      }),
    )
    .optional(),
})
export type Project = z.infer<typeof projectSchema>
