const route = (summary, body, secure = true) => ({
  summary,
  ...(secure && { security: [{ bearer: [] }] }),
  ...(body && { requestBody: { content: { 'application/json': { example: body } } } }),
  responses: { 200: { description: 'Success' }, 400: { description: 'Invalid input' }, 401: { description: 'Not authenticated' } },
});
const idParam = [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }];
const withId = (op) => ({ ...op, parameters: idParam });

module.exports = {
  openapi: '3.0.3',
  info: { title: 'Secure Order Processing API', version: '1.0.0', description: 'Log in, then click Authorize and paste the token.' },
  components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  paths: {
    '/api/auth/register': { post: route('Register a customer', { name: 'Ali Khan', email: 'ali@example.com', password: 'Passw0rd123' }, false) },
    '/api/auth/login': { post: route('Log in', { email: 'admin@example.com', password: 'ChangeMe123!' }, false) },
    '/api/auth/staff': { post: route('Admin: create staff user', { email: 'staff@example.com', password: 'Passw0rd123' }) },
    '/api/products': { get: route('List products', null, false), post: route('Admin: create product', { sku: 'KB-01', name: 'Keyboard', priceCents: 2500, stock: 10 }) },
    '/api/products/{id}': { get: withId(route('Get product', null, false)), patch: withId(route('Admin: update product', { priceCents: 2700 })) },
    '/api/products/{id}/stock': { post: withId(route('Staff: adjust stock', { change: 5, reason: 'restock' })) },
    '/api/products/{id}/movements': { get: withId(route('Staff: stock history')) },
    '/api/customers': { get: route('Staff: list customers'), post: route('Staff: create customer', { name: 'Sara Ahmed', email: 'sara@example.com' }) },
    '/api/customers/{id}': { get: withId(route('Get customer')), patch: withId(route('Update customer', { address: 'Faisalabad' })) },
    '/api/orders': { get: route('List orders'), post: route('Create order', { items: [{ productId: 1, quantity: 2 }] }) },
    '/api/orders/{id}': { get: withId(route('Get order')) },
    '/api/orders/{id}/status': { patch: withId(route('Change order status', { status: 'paid' })) },
    '/api/admin/audit-logs': { get: route('Admin: audit log') },
    '/api/admin/metrics': { get: route('Admin: request metrics') },
    '/health': { get: route('Health check', null, false) },
  },
};
