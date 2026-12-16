import { Elysia } from 'elysia'
import openapi from '../../docs/openapi.yaml'

// Gunakan asal halaman agar Try it out tetap bekerja saat PORT berubah.
const spec = { ...openapi, servers: [{ url: '/', description: 'Server API saat ini' }] }
const css = Bun.file(require.resolve('swagger-ui-dist/swagger-ui.css'))
const bundle = Bun.file(require.resolve('swagger-ui-dist/swagger-ui-bundle.js'))

const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Swagger UI · belajar-vibe-coding</title>
  <link rel="stylesheet" href="/swagger/swagger-ui.css">
  <link rel="icon" href="data:,">
  <style>body { margin: 0; background: #fafafa; }</style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="/swagger/swagger-ui-bundle.js"></script>
  <script>
    SwaggerUIBundle({
      url: '/swagger/json',
      dom_id: '#swagger-ui',
      deepLinking: true,
      validatorUrl: null,
      persistAuthorization: false
    })
  </script>
</body>
</html>`

export const swaggerRoutes = new Elysia({ prefix: '/swagger' })
  .get('/', () => new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))
  .get('/json', () => spec)
  .get('/swagger-ui.css', () => css)
  .get('/swagger-ui-bundle.js', () => bundle)
