function required(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`${name} belum diatur. Salin .env.example menjadi .env lalu sesuaikan nilainya.`)
  }
  return value
}

const port = Number(required('DB_PORT'))
if (!Number.isInteger(port)) {
  throw new Error('DB_PORT harus berupa angka.')
}

export const dbConfig = {
  host: required('DB_HOST'),
  port,
  user: required('DB_USER'),
  password: required('DB_PASSWORD'),
  database: required('DB_NAME'),
}

export const allowPublicKeyRetrieval = process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true'
