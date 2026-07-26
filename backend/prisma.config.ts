import 'dotenv/config'
import { defineConfig } from 'prisma/config'

const databaseUrl = `mysql://${encodeURIComponent(process.env.DATABASE_USER ?? '')}:${encodeURIComponent(process.env.DATABASE_PASSWORD ?? '')}@${process.env.DATABASE_HOST ?? 'localhost'}:${process.env.DATABASE_PORT ?? '3306'}/${process.env.DATABASE_NAME ?? 'jobhunter_ai'}`

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: databaseUrl,
  },
})
