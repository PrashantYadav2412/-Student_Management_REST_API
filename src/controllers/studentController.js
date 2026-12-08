import {
  createStudent,
  deleteStudentById,
  findAllStudents,
  findStudentById,
  updateStudentById
} from '../models/studentModel.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import {
  parseListQuery,
  parseStudentId,
  validateStudentPayload
} from '../validators/studentValidator.js';

/**
 * Builds Express controller handlers bound to a MySQL connection pool.
 */
export function createStudentController(pool) {
  return {
    registerStudent: asyncHandler(async (req, res) => {
      const data = validateStudentPayload(req.body, { partial: false });
      const student = await createStudent(pool, data);

      res.status(201).json({
        success: true,
        message: 'Student registered successfully',
        data: student
      });
    }),

    getAllStudents: asyncHandler(async (req, res) => {
      const filters = parseListQuery(req.query);
      const { students, pagination } = await findAllStudents(pool, filters);

      res.status(200).json({
        success: true,
        message: 'Students retrieved successfully',
        data: students,
        pagination
      });
    }),

    getStudentById: asyncHandler(async (req, res) => {
      const id = parseStudentId(req.params.id);
      const student = await findStudentById(pool, id);

      if (!student) {
        throw new AppError(`Student with id ${id} was not found`, 404);
      }

      res.status(200).json({
        success: true,
        message: 'Student retrieved successfully',
        data: student
      });
    }),

    replaceStudent: asyncHandler(async (req, res) => {
      const id = parseStudentId(req.params.id);
      const data = validateStudentPayload(req.body, { partial: false });
      const student = await updateStudentById(pool, id, data, { replaceMissingOptional: true });

      if (!student) {
        throw new AppError(`Student with id ${id} was not found`, 404);
      }

      res.status(200).json({
        success: true,
        message: 'Student updated successfully',
        data: student
      });
    }),

    updateStudent: asyncHandler(async (req, res) => {
      const id = parseStudentId(req.params.id);
      const data = validateStudentPayload(req.body, { partial: true });
      const student = await updateStudentById(pool, id, data, { replaceMissingOptional: false });

      if (!student) {
        throw new AppError(`Student with id ${id} was not found`, 404);
      }

      res.status(200).json({
        success: true,
        message: 'Student updated successfully',
        data: student
      });
    }),

    deleteStudent: asyncHandler(async (req, res) => {
      const id = parseStudentId(req.params.id);
      const deletedStudent = await deleteStudentById(pool, id);

      if (!deletedStudent) {
        throw new AppError(`Student with id ${id} was not found`, 404);
      }

      res.status(200).json({
        success: true,
        message: 'Student deleted successfully',
        data: deletedStudent
      });
    })
  };
}
