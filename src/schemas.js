const { z } = require('zod');

const email = z.string().trim().toLowerCase().email().max(200);
const password = z.string().min(8).max(72).regex(/[A-Za-z]/, 'needs a letter').regex(/\d/, 'needs a number');
const name = z.string().trim().min(2).max(100);
const int = z.number().int().max(1_000_000_000);
const contact = { phone: z.string().trim().min(7).max(20).optional(), address: z.string().trim().max(300).optional() };

module.exports = {
  id: z.object({ id: z.coerce.number().int().positive().max(2147483647) }),
  page: z.object({
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).default(0),
  }),
  register: z.object({ name, email, password, ...contact }).strict(),
  login: z.object({ email, password: z.string().min(1).max(72) }).strict(),
  staff: z.object({ email, password }).strict(),
  customer: z.object({ name, email, ...contact }).strict(),
  customerUpdate: z.object({ name: name.optional(), ...contact }).strict()
    .refine((v) => Object.keys(v).length > 0, 'Provide at least one field'),
  product: z.object({
    sku: z.string().trim().min(2).max(40),
    name,
    priceCents: int.positive(),
    stock: int.min(0).default(0),
  }).strict(),
  productUpdate: z.object({ name: name.optional(), priceCents: int.positive().optional(), active: z.boolean().optional() })
    .strict().refine((v) => Object.keys(v).length > 0, 'Provide at least one field'),
  stock: z.object({ change: int.min(-1_000_000).refine((n) => n !== 0, 'cannot be zero'), reason: z.string().trim().min(3).max(200) }).strict(),
  order: z.object({
    customerId: int.positive().optional(),
    items: z.array(z.object({ productId: int.positive(), quantity: int.positive().max(1000) }).strict()).min(1).max(50)
      .refine((items) => new Set(items.map((i) => i.productId)).size === items.length, 'Each product may appear only once'),
  }).strict(),
  status: z.object({ status: z.enum(['paid', 'shipped', 'delivered', 'cancelled']) }).strict(),
};
