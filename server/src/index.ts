import express from 'express'
import cors from 'cors'
import config from './config/index.js'
import { errorHandler } from './middleware/errorHandler.js'
import authRoutes from './routes/auth.js'
import permissionRoutes from './routes/permissions.js'
import roleRoutes from './routes/roles.js'
import userRoutes from './routes/users.js'
import auditLogRoutes from './routes/auditLogs.js'
import dataDictRoutes from './routes/dataDict.js'
import formRoutes from './routes/forms.js'
import pageRoutes from './routes/pages.js'
import dbConnectionRoutes from './routes/dbConnections.js'
import dataModelingRoutes from './routes/dataModeling.js'
import { getDynamicRouter, reloadDynamicRoutes } from './routes/DynamicCRUDRouter.js'

const app = express()

app.use(cors())
app.use(express.json())

app.use('/api/auth', authRoutes)
app.use('/api/permissions', permissionRoutes)
app.use('/api/roles', roleRoutes)
app.use('/api/users', userRoutes)
app.use('/api/audit-logs', auditLogRoutes)
app.use('/api/data-dict', dataDictRoutes)
app.use('/api/forms', formRoutes)
app.use('/api/pages', pageRoutes)
app.use('/api/db-connections', dbConnectionRoutes)
app.use('/api/data-modeling', dataModelingRoutes)

// Dynamic CRUD routes for data_* tables
// Uses a middleware wrapper that always delegates to the latest router instance,
// enabling hot-reload after model saves without server restart.
app.use('/api/data', (req, res, next) => {
  getDynamicRouter()(req, res, next)
})

app.use(errorHandler)

async function start() {
  await reloadDynamicRoutes()
  app.listen(config.port, () => {
    console.log(`Server running on http://localhost:${config.port}`)
  })
}

start()
