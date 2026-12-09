import { createRoute, OpenAPIHono, z } from '@hono/zod-openapi'
import { env } from '../config/env'
import { SubscriberRepository } from '../repositories/subscriber.repository'
import { SubscriberService } from '../services/subscriber.service'

export const subscriberController = new OpenAPIHono()

const subscriberRepository = new SubscriberRepository()
const subscriberService = new SubscriberService(subscriberRepository)

// Schemas
const subscriberLookupResultSchema = z
  .object({
    subscriber_id: z.string().openapi({ example: 'S001' }),
    subscriber_name: z.string().openapi({ example: 'John Doe' }),
    domain: z.string().nullable().openapi({ example: 'example.com' }),
    service: z.string().nullable().openapi({ example: 'Broadband' }),
    installation_address: z
      .string()
      .nullable()
      .openapi({ example: 'Jl. Utama No. 1' }),
  })
  .openapi('SubscriberLookupResult')

const subscriberLookupResponseSchema = z
  .object({
    results: z.array(subscriberLookupResultSchema),
  })
  .openapi('SubscriberLookupResponse')

const subscriberPhoneItemSchema = z
  .object({
    phone: z.string().openapi({ example: '+6281360775507' }),
    name: z.string().nullable().openapi({ example: 'Josep' }),
    salutation: z.string().nullable().openapi({ example: 'Bapak' }),
    technical: z.boolean().openapi({ example: true }),
    billing: z.boolean().openapi({ example: false }),
    description: z.string().nullable().openapi({ example: null }),
  })
  .openapi('SubscriberPhoneItem')

const subscriberPhonesResponseSchema = z
  .object({
    subscriber_id: z.string().openapi({ example: '64255' }),
    subscriber_name: z.string().nullable().openapi({ example: 'hartaty132' }),
    customer_id: z.string().nullable().openapi({ example: '0200316567' }),
    company: z
      .string()
      .nullable()
      .openapi({ example: 'HARTATY EMI ERNEST LUMBAN GAOL' }),
    phones: z.array(subscriberPhoneItemSchema),
  })
  .openapi('SubscriberPhonesResponse')

const syncGraphsRequestSchema = z
  .object({
    data: z.array(
      z.object({
        subscriber_id: z.coerce.string().openapi({ example: 'S001' }),
        graph_id: z.coerce.string().openapi({ example: 'G100' }),
        order_no: z.number().int().optional().openapi({ example: 1 }),
        title: z
          .string()
          .optional()
          .default('Traffic')
          .openapi({ example: 'Traffic' }),
      }),
    ),
    order_no: z.number().int().optional().openapi({ example: 1 }),
    title: z
      .string()
      .optional()
      .default('Traffic')
      .openapi({ example: 'Traffic' }),
    updated_by: z.string().default('system').openapi({ example: 'admin_nis' }),
  })
  .openapi('SyncGraphsRequest')

const graphItemSchema = z
  .object({
    graph_id: z.string().openapi({ example: 's66961' }),
    title: z.string().nullable().openapi({ example: 'Traffic' }),
    order_no: z.number().openapi({ example: 1 }),
  })
  .openapi('GraphItem')

const subscriberWithGraphsSchema = z
  .object({
    subscriber_id: z.string().openapi({ example: '64518' }),
    service_id: z.string().openapi({ example: 'NFSF001' }),
    status: z.string().openapi({ example: 'FR' }),
    graphs: z.array(graphItemSchema),
  })
  .openapi('SubscriberWithGraphs')

const subscriberGraphsResponseSchema = z
  .object({
    page: z.number().openapi({ example: 1 }),
    limit: z.number().openapi({ example: 10 }),
    total: z.number().openapi({ example: 19389 }),
    results: z.array(subscriberWithGraphsSchema),
  })
  .openapi('SubscriberGraphsResponse')

const fttxCircuitResultSchema = z
  .object({
    subscriber_id: z.string().openapi({ example: 'S001' }),
    subscriber_name: z.string().openapi({ example: 'John Doe' }),
    circuit_id: z.string().openapi({ example: 'V-CID-123' }),
    subscription_status: z.string().openapi({ example: 'AC' }),
  })
  .openapi('FttxCircuitResult')

const fttxPaginatedResponseSchema = z
  .object({
    results: z.array(fttxCircuitResultSchema),
    total: z.number().openapi({ example: 100 }),
  })
  .openapi('FttxPaginatedResponse')

const fttxHomepassResultSchema = z
  .object({
    subscriber_id: z.string().openapi({ example: 'S001' }),
    subscriber_name: z.string().openapi({ example: 'John Doe' }),
    circuit_id: z.string().nullable().openapi({ example: 'V-CID-123' }),
    homepass_id: z.string().nullable().openapi({ example: 'HP-456' }),
    subscription_status: z.string().openapi({ example: 'AC' }),
  })
  .openapi('FttxHomepassResult')

const fttxHomepassPaginatedResponseSchema = z
  .object({
    results: z.array(fttxHomepassResultSchema),
    total: z.number().openapi({ example: 100 }),
  })
  .openapi('FttxHomepassPaginatedResponse')

const fttxTargetResultSchema = z
  .object({
    subscriber_id: z.string().openapi({ example: '74100' }),
    subscriber_name: z.string().openapi({ example: 'PT Example' }),
    ip_address: z.string().nullable().openapi({ example: '10.169.7.192' }),
    circuit_id: z.string().nullable().openapi({ example: 'V-CID-123' }),
  })
  .openapi('FttxTargetResult')

const fttxTargetResponseSchema = z
  .object({
    results: z.array(fttxTargetResultSchema),
  })
  .openapi('FttxTargetResponse')

const subscriberNetworksRequestSchema = z
  .object({
    subscriber_ids: z
      .array(z.string())
      .openapi({ example: ['74100', '65862'] }),
  })
  .openapi('SubscriberNetworksRequest')

const subscriberNetworkResultSchema = z
  .object({
    subscriber_id: z.string().openapi({ example: '74100' }),
    network: z.string().openapi({ example: '10.169.7.192/29' }),
  })
  .openapi('SubscriberNetworkResult')

const subscriberNetworksResponseSchema = z
  .object({
    results: z.array(subscriberNetworkResultSchema),
  })
  .openapi('SubscriberNetworksResponse')

const ipSchema =
  typeof z.string().ip === 'function'
    ? z.string().ip()
    : z.string().regex(/^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/, {
        message: 'Invalid IP address',
      })

const ipLookupRequestSchema = z
  .object({
    ips: z.array(ipSchema).openapi({ example: ['10.20.30.41'] }),
  })
  .openapi('SubscriberIpLookupRequest')

const subscriberIpLookupResultSchema = z
  .object({
    subscriber_id: z.string().openapi({ example: 'S001' }),
    subscriber_name: z.string().openapi({ example: 'John Doe' }),
    ip: z.string().openapi({ example: '10.20.30.41' }),
  })
  .openapi('SubscriberIpLookupResult')

const subscriberIpLookupResponseSchema = z
  .object({
    results: z.array(subscriberIpLookupResultSchema),
  })
  .openapi('SubscriberIpLookupResponse')

const fttxDetailByIpResultSchema = z
  .object({
    subscriber_id: z.string().openapi({ example: '74100' }),
    subscriber_name: z.string().openapi({ example: 'PT Contoh Pelanggan' }),
    ip_address: z.string().openapi({ example: '10.20.30.41' }),
    operator_id: z.string().nullable().openapi({ example: '22' }),
    circuit_id: z.string().nullable().openapi({ example: 'V-CID-12345' }),
    homepass_id: z.string().nullable().openapi({ example: 'HP-JKT-001' }),
    subscription_status: z.string().openapi({ example: 'AC' }),
  })
  .openapi('FttxDetailByIpResult')

const fttxDetailByIpRoute = createRoute({
  method: 'get',
  path: '/fttx-by-ip',
  summary: 'Get FTTX Details by IP',
  description:
    'Mendapatkan informasi detail FTTX (operator_id, circuit_id, homepass_id) untuk satu IP address.',
  security: [{ JWTAuth: [] }],
  request: {
    query: z.object({
      ip: ipSchema.openapi({ example: '10.20.30.41' }),
    }),
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: fttxDetailByIpResultSchema,
        },
      },
      description: 'Detail FTTX berhasil ditemukan',
    },
    400: {
      description: 'Bad Request - Format IP address salah',
    },
    401: {
      description: 'Unauthorized',
    },
    404: {
      description: 'Not Found - Detail FTTX tidak ditemukan untuk IP ini',
    },
  },
})

// Routes
const phoneLookupRoute = createRoute({
  method: 'get',
  path: '/search',
  summary: 'Lookup Subscriber by Phone',
  description: 'Mencari subscriber berdasarkan nomor telepon.',
  security: [{ JWTAuth: [] }],
  request: {
    query: z.object({
      phone: z
        .string()
        .regex(/^\+?[0-9]+$/, { message: 'Invalid phone number format' })

        .openapi({ example: '62812345678' }),
    }),
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: subscriberLookupResponseSchema,
        },
      },
      description: 'Subscriber ditemukan',
    },
    400: {
      description: 'Bad Request - Parameter format salah',
    },
    401: {
      description: 'Unauthorized',
    },
  },
})

const subscriberPhonesRoute = createRoute({
  method: 'get',
  path: '/phones',
  summary: 'Get Subscriber Phone Numbers',
  description:
    'Mendapatkan daftar nomor telepon kontak pelanggan dari sms_phonebook berdasarkan subscriber_id.',
  security: [{ JWTAuth: [] }],
  request: {
    query: z.object({
      subscriber_id: z
        .string()
        .min(1, { message: 'Subscriber ID is required' })
        .openapi({ example: '64255' }),
      type: z
        .enum(['all', 'technical', 'billing'])
        .optional()
        .default('all')
        .openapi({
          example: 'all',
          description:
            'Filter peran kontak di phonebook: all, technical, atau billing',
        }),
    }),
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: subscriberPhonesResponseSchema,
        },
      },
      description: 'Daftar nomor telepon subscriber berhasil diambil',
    },
    400: {
      description: 'Bad Request - Parameter tidak valid',
    },
    401: {
      description: 'Unauthorized',
    },
    404: {
      description: 'Not Found - Subscriber tidak ditemukan',
    },
  },
})

const syncGraphsRoute = createRoute({
  method: 'post',
  path: '/sync-graphs',
  summary: 'Sync Subscriber Graph Data',
  description: 'Sinkronisasi batch data grafik Zabbix ke database legacy.',
  security: [{ JWTAuth: [] }],
  request: {
    body: {
      content: {
        'application/json': {
          schema: syncGraphsRequestSchema,
        },
      },
    },
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: z.object({
            success: z.boolean().openapi({ example: true }),
            count: z.number().nullable().openapi({ example: 5 }),
          }),
        },
      },
      description: 'Sinkronisasi berhasil',
    },
    401: {
      description: 'Unauthorized',
    },
  },
})

const subscriberGraphsRoute = createRoute({
  method: 'get',
  path: '/graphs',
  summary: 'Get Subscriber Zabbix Graphs',
  description:
    'Mengambil daftar grafik monitoring Zabbix yang terhubung ke subscriber, dikelompokkan per subscriber.',
  security: [{ JWTAuth: [] }],
  request: {
    query: z.object({
      service_id: z.string().optional().openapi({
        example: 'NFSF001',
        description:
          'Filter kode layanan (misal: NFSF001 atau NFSF001,HOMESTD100). Kosongkan atau gunakan "all" untuk seluruh service ID.',
      }),
      status: z.string().optional().openapi({
        example: 'FR',
        description:
          'Filter status subscriber (misal: FR atau AC atau AC,FR). Kosongkan atau gunakan "all" untuk seluruh status aktif.',
      }),
      subscriber_id: z.string().optional().openapi({
        example: '64521',
        description: 'Filter spesifik ID subscriber tertentu.',
      }),
      page: z.coerce
        .number()
        .int()
        .min(1)
        .optional()
        .default(1)
        .openapi({ example: 1 }),
      limit: z.coerce
        .number()
        .int()
        .min(1)
        .optional()
        .default(10)
        .openapi({ example: 10 }),
    }),
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: subscriberGraphsResponseSchema,
        },
      },
      description: 'Data grafik subscriber berhasil diambil',
    },
    400: {
      description: 'Bad Request - Parameter query tidak valid',
    },
    401: {
      description: 'Unauthorized - JWT tidak valid',
    },
  },
})

const fttxCircuitsRoute = createRoute({
  method: 'get',
  path: '/fttx-circuits',
  summary: 'Get FTTX Circuits Data',
  description: 'Mengambil data sirkuit FTTX dengan paginasi.',
  security: [{ JWTAuth: [] }],
  request: {
    query: z.object({
      page: z.coerce.number().optional().default(1).openapi({ example: 1 }),
      page_size: z.coerce
        .number()
        .optional()
        .default(10)
        .openapi({ example: 10 }),
      operator_id: z
        .string()
        .min(1, { message: 'Operator ID is required' })
        .openapi({ example: 'V001' }),
    }),
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: fttxPaginatedResponseSchema,
        },
      },
      description: 'Data sirkuit berhasil diambil',
    },
    400: {
      description: 'Bad Request - Parameter format salah',
    },
    401: {
      description: 'Unauthorized',
    },
  },
})

const fttxHomepassesRoute = createRoute({
  method: 'get',
  path: '/fttx-homepasses',
  summary: 'Get FTTX Homepasses Data',
  description:
    'Mengambil data homepass FTTX (subscriber, circuit ID, homepass ID) berdasarkan operator, dengan paginasi.',
  security: [{ JWTAuth: [] }],
  request: {
    query: z.object({
      page: z.coerce.number().optional().default(1).openapi({ example: 1 }),
      page_size: z.coerce
        .number()
        .optional()
        .default(10)
        .openapi({ example: 10 }),
      operator_id: z
        .string()
        .min(1, { message: 'Operator ID is required' })
        .openapi({ example: '22' }),
    }),
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: fttxHomepassPaginatedResponseSchema,
        },
      },
      description: 'Data homepass berhasil diambil',
    },
    400: {
      description: 'Bad Request - Parameter format salah',
    },
    401: {
      description: 'Unauthorized',
    },
  },
})

const fttxTargetsRoute = createRoute({
  method: 'get',
  path: '/fttx-targets',
  summary: 'Get FTTX Targets Data',
  description:
    'Mengambil data target FTTx (subscriber, IP address, circuit_id) berdasarkan operator.',
  security: [{ JWTAuth: [] }],
  request: {
    query: z.object({
      operator_id: z
        .string()
        .min(1, { message: 'Operator ID is required' })
        .openapi({ example: '22' }),
      branch: z.string().optional().openapi({ example: '020,027,028,029' }),
    }),
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: fttxTargetResponseSchema,
        },
      },
      description: 'Data FTTx targets berhasil diambil',
    },
    400: {
      description: 'Bad Request - Parameter format salah',
    },
    401: {
      description: 'Unauthorized',
    },
  },
})

const subscriberNetworksRoute = createRoute({
  method: 'post',
  path: '/networks/search',
  summary: 'Lookup Subscriber Networks',
  description:
    'Mencari data network (IP/subnet) untuk daftar subscriber ID secara batch.',
  security: [{ JWTAuth: [] }],
  request: {
    body: {
      content: {
        'application/json': {
          schema: subscriberNetworksRequestSchema,
        },
      },
    },
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: subscriberNetworksResponseSchema,
        },
      },
      description: 'Data network subscriber berhasil ditemukan',
    },
    400: {
      description: 'Bad Request - Parameter format salah',
    },
    401: {
      description: 'Unauthorized',
    },
  },
})

const ipLookupRoute = createRoute({
  method: 'post',
  path: '/ip-search',
  summary: 'Lookup Subscriber by IPs',
  description: 'Mencari subscriber berdasarkan daftar IP address.',
  security: [{ JWTAuth: [] }],
  request: {
    body: {
      content: {
        'application/json': {
          schema: ipLookupRequestSchema,
        },
      },
    },
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: subscriberIpLookupResponseSchema,
        },
      },
      description: 'Data subscriber ditemukan',
    },
    401: {
      description: 'Unauthorized',
    },
  },
})

const availableIpResponseSchema = z
  .object({
    subnet: z.string().openapi({ example: '10.233.0.0/22' }),
    available_ip: z.string().openapi({ example: '10.233.0.5' }),
  })
  .openapi('AvailableIpResponse')

const availableIpRoute = createRoute({
  method: 'get',
  path: '/networks/available-ip',
  summary: 'Get Available IP in Subnet',
  description:
    'Menemukan satu IP address yang belum dialokasikan di dalam subnet tertentu (default: 10.233.0.0/22).',
  security: [{ JWTAuth: [] }],
  request: {
    query: z.object({
      subnet: z
        .string()
        .regex(
          /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\/(?:[12]?[0-9]|3[0-2])$/,
          'Format subnet harus berupa notasi CIDR yang valid (contoh: 10.233.0.0/22)',
        )
        .optional()
        .default('10.233.0.0/22')
        .openapi({ example: '10.233.0.0/22' }),
    }),
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: availableIpResponseSchema,
        },
      },
      description: 'IP yang tersedia berhasil ditemukan',
    },
    400: {
      description: 'Bad Request - Format subnet salah',
    },
    401: {
      description: 'Unauthorized',
    },
    404: {
      description: 'Not Found - Tidak ada IP yang tersedia di subnet ini',
    },
  },
})

const allocateNetworkRequestSchema = z
  .object({
    subscriber_id: z.string().openapi({ example: '64857' }),
    subnet: z
      .string()
      .regex(
        /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\/(?:[12]?[0-9]|3[0-2])$/,
        'Format subnet harus berupa notasi CIDR yang valid (contoh: 10.233.0.0/22)',
      )
      .optional()
      .default(env.DEFAULT_SUBNET)
      .openapi({ example: env.DEFAULT_SUBNET }),
    network: z
      .string()
      .nullable()
      .optional()
      .openapi({ example: '10.233.0.5/32' }),
  })
  .openapi('AllocateNetworkRequest')

const allocateNetworkResponseSchema = z
  .object({
    subscriber_id: z.string().openapi({ example: '64857' }),
    network: z.string().openapi({ example: '10.233.0.5/32' }),
  })
  .openapi('AllocateNetworkResponse')

const allocateNetworkRoute = createRoute({
  method: 'post',
  path: '/networks/allocate',
  summary: 'Allocate Network for Subscriber',
  description:
    'Mengalokasikan IP/network baru untuk subscriber. Jika network tidak diisi, otomatis mengambil IP kosong pertama di subnet.',
  security: [{ JWTAuth: [] }],
  request: {
    body: {
      content: {
        'application/json': {
          schema: allocateNetworkRequestSchema,
        },
      },
    },
  },
  responses: {
    201: {
      content: {
        'application/json': {
          schema: allocateNetworkResponseSchema,
        },
      },
      description: 'Alokasi network berhasil dibuat',
    },
    400: {
      description: 'Bad Request - Parameter format salah',
    },
    401: {
      description: 'Unauthorized',
    },
    404: {
      description: 'Not Found - Tidak ada IP yang tersedia di subnet',
    },
  },
})

const unallocatedSubscribersResponseSchema = z
  .object({
    results: z.array(
      z.object({
        subscriber_id: z.string().openapi({ example: '16456' }),
        subscriber_name: z.string().openapi({ example: 'tjiptarimba' }),
        service_id: z.string().openapi({ example: 'DFOP60M' }),
      }),
    ),
  })
  .openapi('UnallocatedSubscribersResponse')

const unallocatedSubscribersRoute = createRoute({
  method: 'get',
  path: '/networks/unallocated',
  summary: 'Get Unallocated Network Subscribers',
  description:
    'Mengambil daftar subscriber aktif yang belum memiliki alokasi network/IP di CustomerServiceTechnical.',
  security: [{ JWTAuth: [] }],
  request: {
    query: z.object({
      branch: z.string().optional().default('020').openapi({ example: '020' }),
      excluded_services: z.string().optional().openapi({
        example: 'II,FOP2P,SLHOME',
        description:
          'Comma-separated list ServiceId yang ingin dikecualikan (opsional, jika tidak diisi menggunakan default)',
      }),
      excluded_subscriber_ids: z.string().optional().openapi({
        example: '16456,17890',
        description:
          'Comma-separated list CustServId / Subscriber ID yang ingin dikecualikan (opsional, jika tidak diisi menggunakan default)',
      }),
    }),
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: unallocatedSubscribersResponseSchema,
        },
      },
      description: 'Daftar subscriber unallocated berhasil diambil',
    },
    401: {
      description: 'Unauthorized',
    },
  },
})
const bulkSubscriberProvisioningResponseSchema = z
  .object({
    results: z.array(
      z.object({
        customer_id: z.string().openapi({ example: '0200588044' }),
        subscriber_id: z.string().openapi({ example: '92368' }),
        subscriber_name: z.string().openapi({ example: 'dwisekb' }),
        username: z.string().openapi({ example: 'dwisekb' }),
        password: z.string().nullable().openapi({ example: 'nusa8044' }),
        service_id: z.string().openapi({ example: 'NFSF030' }),
        ip_address: z.string().openapi({ example: '10.233.89.107' }),
        rate_limit: z.string().nullable().openapi({ example: '30720k/30720k' }),
        status: z.string().openapi({ example: 'AC' }),
      }),
    ),
    total: z.number().openapi({ example: 1 }),
    page: z.number().openapi({ example: 1 }),
    limit: z.number().openapi({ example: 100 }),
  })
  .openapi('BulkSubscriberProvisioningResponse')

const bulkSubscriberProvisioningRoute = createRoute({
  method: 'get',
  path: '/provisioning/list',
  summary: 'Get Bulk Subscriber Provisioning Data',
  description:
    'Mengambil daftar data kredensial ONT/PPPoE, IP address, dan rate limit subscriber aktif/free/isolir per branch untuk sinkronisasi RADIUS dan BRAS secara massal.',
  security: [{ JWTAuth: [] }],
  request: {
    query: z.object({
      branch: z.string().optional().default('020').openapi({ example: '020' }),
      page: z.coerce
        .number()
        .int()
        .min(1)
        .optional()
        .default(1)
        .openapi({ example: 1 }),
      limit: z.coerce
        .number()
        .int()
        .min(1)
        .max(1000)
        .optional()
        .default(100)
        .openapi({ example: 100 }),
    }),
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: bulkSubscriberProvisioningResponseSchema,
        },
      },
      description: 'Daftar data provisioning subscriber berhasil diambil',
    },
    400: {
      description: 'Bad Request - Parameter tidak valid',
    },
    401: {
      description: 'Unauthorized',
    },
  },
})

const subscriberProvisioningResponseSchema = z
  .object({
    customer_id: z.string().openapi({ example: '0200588044' }),
    subscriber_id: z.string().openapi({ example: '92368' }),
    subscriber_name: z.string().openapi({ example: 'dwisekb' }),
    username: z.string().nullable().openapi({ example: 'dwisekb' }),
    password: z.string().nullable().openapi({ example: 'nusa8044' }),
    service_id: z.string().openapi({ example: 'NFSF030' }),
    ip_address: z.string().nullable().openapi({ example: '10.233.89.107' }),
    rate_limit: z.string().nullable().openapi({ example: '30720k/30720k' }),
  })
  .openapi('SubscriberProvisioningResponse')

const subscriberProvisioningRoute = createRoute({
  method: 'get',
  path: '/provisioning',
  summary: 'Get Subscriber Provisioning Data',
  description:
    'Mengambil data kredensial ONT/PPPoE, IP address, dan rate limit bandwidth subscriber untuk sinkronisasi RADIUS dan BRAS berdasarkan subscriber_id, username, atau subscriber_name.',
  security: [{ JWTAuth: [] }],
  request: {
    query: z
      .object({
        subscriber_id: z
          .string()
          .optional()
          .openapi({ example: '92368', description: 'ID layanan subscriber' }),
        username: z
          .string()
          .optional()
          .openapi({ example: 'dwisekb', description: 'Username ONT / PPPoE' }),
        subscriber_name: z
          .string()
          .optional()
          .openapi({ example: 'dwisekb', description: 'Nama akun subscriber' }),
        auto_allocate: z
          .preprocess(
            (val) => val === true || val === 'true' || val === '1',
            z.boolean(),
          )
          .optional()
          .default(false)
          .openapi({
            example: false,
            description:
              'Otomatis alokasikan IP baru jika subscriber belum memiliki IP',
          }),
        subnet: z
          .string()
          .regex(
            /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\/(?:[12]?[0-9]|3[0-2])$/,
            'Format subnet harus berupa notasi CIDR yang valid (contoh: 10.233.0.0/22)',
          )
          .optional()
          .openapi({
            example: env.DEFAULT_SUBNET,
            description:
              'Subnet pool untuk alokasi IP otomatis (opsional, default dari env DEFAULT_SUBNET)',
          }),
      })
      .refine(
        (data) =>
          Boolean(data.subscriber_id || data.username || data.subscriber_name),
        {
          message:
            'Setidaknya salah satu parameter harus diisi: subscriber_id, username, atau subscriber_name',
        },
      ),
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: subscriberProvisioningResponseSchema,
        },
      },
      description: 'Data provisioning subscriber berhasil diambil',
    },
    400: {
      description: 'Bad Request - Parameter tidak valid',
    },
    401: {
      description: 'Unauthorized',
    },
    404: {
      description: 'Not Found - Data subscriber tidak ditemukan',
    },
  },
})

// Implementation
subscriberController.openapi(phoneLookupRoute, async (c) => {
  const { phone } = c.req.valid('query')
  try {
    const data = await subscriberService.searchByPhone(phone)
    return c.json({ results: data })
  } catch (error) {
    console.error('Subscriber phone lookup error:', error)
    return c.json({ error: 'Internal Server Error' }, 500)
  }
})

subscriberController.openapi(subscriberPhonesRoute, async (c) => {
  const { subscriber_id, type } = c.req.valid('query')
  try {
    const data = await subscriberService.getSubscriberPhones(
      subscriber_id,
      type,
    )
    if (!data) {
      return c.json({ error: 'Subscriber not found' }, 404)
    }
    return c.json(data, 200)
  } catch (error) {
    console.error('Subscriber phones retrieval error:', error)
    return c.json({ error: 'Internal Server Error' }, 500)
  }
})

subscriberController.openapi(syncGraphsRoute, async (c) => {
  try {
    const { data, updated_by, order_no, title } = c.req.valid('json')
    const processedData = data.map((item) => ({
      ...item,
      order_no: item.order_no ?? order_no,
      title: item.title ?? title ?? 'Traffic',
    }))
    const count = await subscriberService.syncGraphs(processedData, updated_by)
    return c.json({ success: true, count })
  } catch (error) {
    console.error('Subscriber graph sync error:', error)
    return c.json({ error: 'Internal Server Error' }, 500)
  }
})

subscriberController.openapi(subscriberGraphsRoute, async (c) => {
  const { service_id, status, subscriber_id, page, limit } =
    c.req.valid('query')
  try {
    const data = await subscriberService.getSubscriberGraphs({
      serviceId: service_id,
      status,
      subscriberId: subscriber_id,
      page,
      limit,
    })
    return c.json(data)
  } catch (error) {
    console.error('Subscriber graphs retrieval error:', error)
    return c.json({ error: 'Internal Server Error' }, 500)
  }
})

subscriberController.openapi(fttxCircuitsRoute, async (c) => {
  const { page, page_size, operator_id } = c.req.valid('query')
  try {
    const data = await subscriberService.getFttxCircuits(
      page,
      page_size,
      operator_id,
    )
    return c.json(data)
  } catch (error) {
    console.error('FTTX circuits retrieval error:', error)
    return c.json({ error: 'Internal Server Error' }, 500)
  }
})

subscriberController.openapi(fttxHomepassesRoute, async (c) => {
  const { page, page_size, operator_id } = c.req.valid('query')
  try {
    const data = await subscriberService.getFttxHomepasses(
      page,
      page_size,
      operator_id,
    )
    return c.json(data)
  } catch (error) {
    console.error('FTTX homepasses retrieval error:', error)
    return c.json({ error: 'Internal Server Error' }, 500)
  }
})

subscriberController.openapi(subscriberNetworksRoute, async (c) => {
  try {
    const { subscriber_ids } = c.req.valid('json')
    const data = await subscriberService.getSubscriberNetworks(subscriber_ids)
    return c.json({ results: data })
  } catch (error) {
    console.error('Subscriber networks retrieval error:', error)
    return c.json({ error: 'Internal Server Error' }, 500)
  }
})

subscriberController.openapi(fttxTargetsRoute, async (c) => {
  const { operator_id, branch } = c.req.valid('query')
  const defaultBranches = ['020', '027', '028', '029']
  const branches = branch
    ? branch.split(',').map((b) => b.trim())
    : defaultBranches

  try {
    const data = await subscriberService.getFttxTargets(operator_id, branches)
    return c.json({ results: data })
  } catch (error) {
    console.error('FTTX targets retrieval error:', error)
    return c.json({ error: 'Internal Server Error' }, 500)
  }
})

subscriberController.openapi(ipLookupRoute, async (c) => {
  try {
    const { ips } = c.req.valid('json')
    const data = await subscriberService.searchByIps(ips)
    return c.json({ results: data })
  } catch (error) {
    console.error('Subscriber IP lookup error:', error)
    return c.json({ error: 'Internal Server Error' }, 500)
  }
})

subscriberController.openapi(fttxDetailByIpRoute, async (c) => {
  const { ip } = c.req.valid('query')

  try {
    const data = await subscriberService.getFttxDetailByIp(ip)
    if (!data) {
      return c.json(
        { message: 'Subscriber FTTX details not found for this IP' },
        404,
      )
    }
    return c.json(data, 200)
  } catch (error) {
    console.error('FTTX detail by IP error:', error)
    return c.json({ error: 'Internal Server Error' }, 500)
  }
})

subscriberController.openapi(availableIpRoute, async (c) => {
  const { subnet } = c.req.valid('query')

  try {
    const data = await subscriberService.getAvailableIp(subnet)
    if (!data) {
      return c.json(
        { error: `No available IP address found in subnet ${subnet}` },
        404,
      )
    }
    return c.json(data, 200)
  } catch (error) {
    console.error('Available IP retrieval error:', error)
    return c.json({ error: 'Internal Server Error' }, 500)
  }
})

subscriberController.openapi(allocateNetworkRoute, async (c) => {
  const { subscriber_id, subnet, network } = c.req.valid('json')

  try {
    const data = await subscriberService.allocateNetwork(
      subscriber_id,
      subnet,
      network,
    )
    return c.json(data, 201)
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.startsWith('No available IP address found')
    ) {
      return c.json({ error: error.message }, 404)
    }
    console.error('Allocate network error:', error)
    return c.json({ error: 'Internal Server Error' }, 500)
  }
})

subscriberController.openapi(unallocatedSubscribersRoute, async (c) => {
  const { branch, excluded_services, excluded_subscriber_ids } =
    c.req.valid('query')
  const excludedArr = excluded_services
    ? excluded_services
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : undefined

  const excludedSubsArr = excluded_subscriber_ids
    ? excluded_subscriber_ids
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : undefined

  try {
    const data = await subscriberService.getUnallocatedSubscribers(
      branch,
      excludedArr,
      excludedSubsArr,
    )
    return c.json({ results: data }, 200)
  } catch (error) {
    console.error('Unallocated subscribers retrieval error:', error)
    return c.json({ error: 'Internal Server Error' }, 500)
  }
})

subscriberController.openapi(bulkSubscriberProvisioningRoute, async (c) => {
  const { branch, page, limit } = c.req.valid('query')

  try {
    const data = await subscriberService.getBulkProvisioningData(
      branch,
      page,
      limit,
    )
    return c.json(data, 200)
  } catch (error) {
    console.error('Bulk subscriber provisioning retrieval error:', error)
    return c.json({ error: 'Internal Server Error' }, 500)
  }
})

subscriberController.openapi(subscriberProvisioningRoute, async (c) => {
  const { subscriber_id, username, subscriber_name, auto_allocate, subnet } =
    c.req.valid('query')

  try {
    const data = await subscriberService.getProvisioningData({
      subscriber_id,
      username,
      subscriber_name,
      auto_allocate,
      subnet,
    })
    if (!data) {
      return c.json({ error: 'Subscriber provisioning data not found' }, 404)
    }
    return c.json(data, 200)
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.startsWith('No available IP address found')
    ) {
      return c.json({ error: error.message }, 404)
    }
    console.error('Subscriber provisioning retrieval error:', error)
    return c.json({ error: 'Internal Server Error' }, 500)
  }
})
