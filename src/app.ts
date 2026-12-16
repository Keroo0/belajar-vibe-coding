import { Elysia } from 'elysia'
import { healthRoutes } from './routes/health'
import { swaggerRoutes } from './routes/swagger'
import { userRoutes } from './routes/user-route'

export const app = new Elysia()
	.onError(({ code, set }) => {
		if (code === 'PARSE') {
			set.status = 422
			return { error: 'Body tidak valid' }
		}
	})
	.use(healthRoutes)
	.use(userRoutes)
	.use(swaggerRoutes)
