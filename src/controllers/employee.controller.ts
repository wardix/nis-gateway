import { createRoute, OpenAPIHono, z } from '@hono/zod-openapi'
import { EmployeeRepository } from '../repositories/employee.repository'
import { EmployeeService } from '../services/employee.service'

export const employeeController = new OpenAPIHono()

const employeeRepository = new EmployeeRepository()
const employeeService = new EmployeeService(employeeRepository)

// Schemas
const employeeResultSchema = z
  .object({
    employee_id: z.string().openapi({ example: '0201234' }),
    name: z.string().openapi({ example: 'John Doe' }),
    email: z.string().nullable().openapi({ example: 'johndoe@example.com' }),
  })
  .openapi('EmployeeResult')

const employeeSyncStateItemSchema = z
  .object({
    employee_id: z.string().openapi({ example: '0201234' }),
    phone_number: z.string().nullable().openapi({ example: '628123456789' }),
    nickname: z.string().nullable().openapi({ example: 'John' }),
    report_to_id: z.string().nullable().openapi({ example: '0200001' }),
    description: z.string().nullable().openapi({ example: 'Network Engineer' }),
  })
  .openapi('EmployeeSyncStateItem')

const employeeSyncStateResponseSchema = z
  .object({
    branch_id: z.string().openapi({ example: '020' }),
    results: z.array(employeeSyncStateItemSchema),
  })
  .openapi('EmployeeSyncStateResponse')

const employeeStructSyncItemSchema = z.object({
  employee_id: z.string().min(1).openapi({ example: '0201234' }),
  report_to_id: z.string().openapi({ example: '0200001' }),
  description: z.string().openapi({ example: 'Network Engineer' }),
})

const employeePhoneSyncItemSchema = z.object({
  employee_id: z.string().min(1).openapi({ example: '0201234' }),
  phone_number: z.string().min(1).openapi({ example: '628123456789' }),
})

const employeeNicknameSyncItemSchema = z.object({
  employee_id: z.string().min(1).openapi({ example: '0201234' }),
  nickname: z.string().min(1).openapi({ example: 'John' }),
})

const employeeSyncRequestSchema = z
  .object({
    structs: z.array(employeeStructSyncItemSchema).optional().default([]),
    phones: z.array(employeePhoneSyncItemSchema).optional().default([]),
    nicknames: z.array(employeeNicknameSyncItemSchema).optional().default([]),
  })
  .openapi('EmployeeSyncRequest')

const employeeSyncResponseSchema = z
  .object({
    success: z.boolean().openapi({ example: true }),
    updated_structs: z.number().int().openapi({ example: 1 }),
    updated_phones: z.number().int().openapi({ example: 1 }),
    updated_nicknames: z.number().int().openapi({ example: 1 }),
  })
  .openapi('EmployeeSyncResponse')

const getEmployeeByEmailRoute = createRoute({
  method: 'get',
  path: '/',
  summary: 'Get Employee by Email',
  description: 'Mendapatkan data karyawan berdasarkan alamat email.',
  security: [{ JWTAuth: [] }],
  request: {
    query: z.object({
      email: z
        .string()
        .email({ message: 'Format email tidak valid' })
        .openapi({ example: 'johndoe@example.com' }),
    }),
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: employeeResultSchema,
        },
      },
      description: 'Data karyawan berhasil ditemukan',
    },
    400: { description: 'Bad Request - Email tidak valid' },
    401: { description: 'Unauthorized' },
    404: { description: 'Not Found - Karyawan tidak ditemukan' },
  },
})

const getEmployeeSyncStateRoute = createRoute({
  method: 'get',
  path: '/sync-state',
  summary: 'Get Employee Sync State',
  description:
    'Mendapatkan state karyawan aktif NIS (nomor HP, nickname, dan struktur atasan) untuk sinkronisasi.',
  security: [{ JWTAuth: [] }],
  request: {
    query: z.object({
      branch_id: z.string().min(1).optional().default('020').openapi({
        example: '020',
      }),
    }),
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: employeeSyncStateResponseSchema,
        },
      },
      description: 'State sinkronisasi karyawan berhasil diambil',
    },
    401: { description: 'Unauthorized' },
  },
})

const syncEmployeesRoute = createRoute({
  method: 'post',
  path: '/sync',
  summary: 'Sync Employee Data',
  description:
    'Menyinkronkan struktur atasan (employee_map), nomor HP, dan nickname karyawan NIS secara batch.',
  security: [{ JWTAuth: [] }],
  request: {
    body: {
      content: {
        'application/json': {
          schema: employeeSyncRequestSchema,
        },
      },
    },
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: employeeSyncResponseSchema,
        },
      },
      description: 'Sinkronisasi data karyawan berhasil',
    },
    400: { description: 'Bad Request - Payload tidak valid' },
    401: { description: 'Unauthorized' },
  },
})

// Implementation
employeeController.openapi(getEmployeeByEmailRoute, async (c) => {
  const { email } = c.req.valid('query')

  try {
    const result = await employeeService.getEmployeeByEmail(email)
    return c.json(result, 200)
  } catch (error: any) {
    if (error.status === 404) {
      throw error
    }
    console.error('Employee retrieval error:', error)
    return c.json({ error: 'Internal Server Error' }, 500)
  }
})

employeeController.openapi(getEmployeeSyncStateRoute, async (c) => {
  const { branch_id } = c.req.valid('query')

  try {
    const results = await employeeService.getEmployeeSyncState(branch_id)
    return c.json({ branch_id, results }, 200)
  } catch (error) {
    console.error('Employee sync state retrieval error:', error)
    return c.json({ error: 'Internal Server Error' }, 500)
  }
})

employeeController.openapi(syncEmployeesRoute, async (c) => {
  const payload = c.req.valid('json')

  try {
    const summary = await employeeService.syncEmployees(payload)
    return c.json({ success: true, ...summary }, 200)
  } catch (error) {
    console.error('Employee sync error:', error)
    return c.json({ error: 'Internal Server Error' }, 500)
  }
})
