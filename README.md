<<<<<<< HEAD
# Student Management REST API

A backend REST API for managing student records built with **Node.js**, **Express.js**, and **MySQL** (`mysql2`).

## Features

- **Register Students** (`POST /api/students`) with input validation and unique `roll_number` / `email` checks
- **Retrieve Students** (`GET /api/students` & `GET /api/students/:id`) with pagination, sorting, search, and filters (`department`, `status`, `enrollment_year`)
- **Update Students** (`PUT /api/students/:id` for full update, `PATCH /api/students/:id` for partial update)
- **Delete Students** (`DELETE /api/students/:id`)
- **Database Connectivity Verification** on server startup and via `GET /api/health`
- **Postman Collection** ready to import in `postman/Student_Management_API.postman_collection.json`

## Project Structure

```text
├── database/
│   ├── init.js                 # Creates database, tables, and optional sample seed data
│   └── schema.sql              # MySQL DDL for student_management_db.students
├── postman/
│   └── Student_Management_API.postman_collection.json
├── src/
│   ├── config/
│   │   └── db.js               # MySQL connection pool & connectivity verification
│   ├── controllers/
│   │   └── studentController.js
│   ├── middleware/
│   │   └── errorHandler.js     # Centralized 404, validation, MySQL & 500 error handling
│   ├── models/
│   │   └── studentModel.js     # Parameterized MySQL queries
│   ├── routes/
│   │   └── studentRoutes.js
│   ├── utils/
│   │   └── errors.js
│   ├── validators/
│   │   └── studentValidator.js
│   ├── app.js                  # Express app configuration
│   └── server.js               # HTTP server entrypoint
├── tests/
│   └── students.test.js        # Automated API tests using node:test
├── .env.example
└── package.json
```

## Prerequisites

- **Node.js** v18+ (tested with Node v24)
- **MySQL Server** 8.0+ (local or cloud instance)
- **Postman** (for manual API testing)

## Setup & Installation

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and update your MySQL credentials:
   ```env
   PORT=5000
   NODE_ENV=development
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_mysql_password
   DB_NAME=student_management_db
   DB_CONNECTION_LIMIT=10
   ```

3. **Create the MySQL database and `students` table:**
   ```bash
   npm run db:init
   ```
   To also insert 3 sample students:
   ```bash
   node database/init.js --seed
   ```
   Alternatively, run `database/schema.sql` directly in MySQL Workbench or the `mysql` CLI.

4. **Start the server:**
   ```bash
   npm start
   # or with auto-reload during development:
   npm run dev
   ```

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | API service metadata & endpoint directory |
| `GET` | `/api/health` | Verifies live MySQL database connectivity |
| `POST` | `/api/students` | Register a new student |
| `GET` | `/api/students` | Retrieve students (`page`, `limit`, `department`, `status`, `enrollment_year`, `search`, `sort_by`, `sort_order`) |
| `GET` | `/api/students/:id` | Retrieve a single student by ID |
| `PUT` | `/api/students/:id` | Full update of an existing student |
| `PATCH` | `/api/students/:id` | Partial update of an existing student |
| `DELETE` | `/api/students/:id` | Delete a student by ID |

### Sample Request Body (`POST /api/students`)

```json
{
  "roll_number": "STU-2026-101",
  "first_name": "Ananya",
  "last_name": "Gupta",
  "email": "ananya.gupta@example.edu",
  "phone": "+91-9876501234",
  "date_of_birth": "2004-08-19",
  "department": "Computer Science",
  "enrollment_year": 2025,
  "gpa": 9.25,
  "status": "active"
}
```

## Testing

### Automated Tests
Run the built-in test suite:
```bash
npm test
```

### Postman Testing
1. Open **Postman** and click **Import**.
2. Select `postman/Student_Management_API.postman_collection.json`.
3. Ensure your server is running (`npm start`) and MySQL is active.
4. Run request **1. Health & Database Connectivity** (`GET http://localhost:5000/api/health`) to confirm `"connected": true`.
5. Run requests **2** through **8** in order (request **2** automatically saves `studentId` for the retrieve, update, and delete requests).
=======
"# -Student_Management_REST_API" 
>>>>>>> 3ede8cc5d366fa685952c1b60357f03e5cd694dc
