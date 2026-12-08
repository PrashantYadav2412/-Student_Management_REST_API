import { Router } from 'express';
import { createStudentController } from '../controllers/studentController.js';

/**
 * Registers REST endpoints for student CRUD operations.
 */
export function createStudentRouter(pool) {
  const router = Router();
  const controller = createStudentController(pool);

  router.post('/', controller.registerStudent);
  router.get('/', controller.getAllStudents);
  router.get('/:id', controller.getStudentById);
  router.put('/:id', controller.replaceStudent);
  router.patch('/:id', controller.updateStudent);
  router.delete('/:id', controller.deleteStudent);

  return router;
}
