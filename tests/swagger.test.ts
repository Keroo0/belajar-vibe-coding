import { expect, test } from 'bun:test'
import { app } from '../src/app'

const get = (path: string) => app.handle(new Request(`http://localhost${path}`))

test('Swagger UI memuat spesifikasi dan aset lokal', async () => {
  const response = await get('/swagger')
  expect(response.status).toBe(200)
  expect(response.headers.get('content-type')).toContain('text/html')
  const html = await response.text()
  expect(html).toContain('/swagger/json')

  for (const [path, type] of [
    ['/swagger/swagger-ui.css', 'text/css'],
    ['/swagger/swagger-ui-bundle.js', 'javascript'],
  ] as const) {
    expect(html).toContain(path)
    const asset = await get(path)
    expect(asset.status).toBe(200)
    expect(asset.headers.get('content-type')).toContain(type)
  }
})

test('OpenAPI mencakup semua operasi API dan memakai server yang sama', async () => {
  const response = await get('/swagger/json')
  expect(response.status).toBe(200)
  const spec = await response.json()
  expect(spec.servers[0].url).toBe('/')
  const documented = Object.entries(spec.paths).flatMap(([path, operations]) =>
    Object.keys(operations as object).map((method) => `${method.toUpperCase()} ${path}`),
  )
  const routes = app.routes
    .filter(({ path }) => !path.startsWith('/swagger'))
    .map(({ method, path }) => `${method} ${path.replace(/\/$/, '')}`)
  expect(documented.sort()).toEqual(routes.sort())
  expect(spec.components.securitySchemes.bearerAuth.scheme).toBe('bearer')
  expect(spec.paths['/api/users/current'].get.security).toEqual([{ bearerAuth: [] }])
  expect(spec.paths['/api/users/logout'].delete.security).toEqual([{ bearerAuth: [] }])
})
