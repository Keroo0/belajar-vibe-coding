import { Elysia } from 'elysia'
import { healthRoutes } from './routes/health'

export const app = new Elysia().use(healthRoutes)
