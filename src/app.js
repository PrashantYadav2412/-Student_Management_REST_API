import cors from 'cors';
import express from 'express';
import { verifyDatabaseConnection } from './config/db.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createStudentRouter } from './routes/studentRoutes.js';

/**
 * Builds and configures the Express application with an injected MySQL pool.
 */
export function createApp(pool) {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/', (_req, res) => {
    res.status(200).json({
      success: true,
      service: 'Student Management REST API',
      version: '1.0.0',
      endpoints: {
        health: 'GET /api/health',
        registerStudent: 'POST /api/students',
        getAllStudents: 'GET /api/students',
        getStudentById: 'GET /api/students/:id',
        replaceStudent: 'PUT /api/students/:id',
        updateStudent: 'PATCH /api/students/:id',
        deleteStudent: 'DELETE /api/students/:id'
      }
    });
  });

  app.get('/api/health', async (_req, res) => {
    try {
      const dbStatus = await verifyDatabaseConnection(pool);
      res.status(200).json({
        success: true,
        status: 'ok',
        uptimeSeconds: Math.floor(process.uptime()),
        database: dbStatus
      });
    } catch (error) {
      res.status(503).json({
        success: false,
        status: 'degraded',
        database: {
          connected: false,
          error: error.code || error.message
        }
      });
    }
  });

  app.use('/api/students', createStudentRouter(pool));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
