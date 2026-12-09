import { sql } from '../config/db'

export interface SubscriberLookupResult {
  subscriber_id: string
  subscriber_name: string
  domain: string | null
  service: string | null
  installation_address: string | null
}

export interface SyncGraphItem {
  subscriber_id: string
  graph_id: string
  order_no?: number | null
  title?: string | null
}

export interface FttxCircuitResult {
  subscriber_id: string
  subscriber_name: string
  circuit_id: string
  subscription_status: string
}

export interface FttxHomepassResult {
  subscriber_id: string
  subscriber_name: string
  circuit_id: string | null
  homepass_id: string | null
  subscription_status: string
}

export interface SubscriberNetworkResult {
  subscriber_id: string
  network: string
}

export interface FttxTargetResult {
  subscriber_id: string
  subscriber_name: string
  ip_address: string | null
  circuit_id: string | null
}

export interface SubscriberIpLookupResult {
  subscriber_id: string
  subscriber_name: string
  ip: string
}

export interface FttxDetailByIpResult {
  subscriber_id: string
  subscriber_name: string
  ip_address: string
  operator_id: string | null
  circuit_id: string | null
  homepass_id: string | null
  subscription_status: string
}

export interface AllocatedNetworkResult {
  network: string
}

export interface AllocateNetworkResult {
  subscriber_id: string
  network: string
}

export interface UnallocatedSubscriberResult {
  subscriber_id: string
  subscriber_name: string
  service_id: string
}

export interface SubscriberProvisioningResult {
  customer_id: string
  subscriber_id: string
  subscriber_name: string
  username: string | null
  password: string | null
  service_id: string
  ip_address: string | null
  rate_limit: string | null
}

export interface BulkSubscriberProvisioningResult {
  customer_id: string
  subscriber_id: string
  subscriber_name: string
  username: string
  password: string | null
  service_id: string
  ip_address: string
  rate_limit: string | null
  status: string
}

export interface SubscriberGraphQueryOptions {
  serviceId?: string
  status?: string
  subscriberId?: string
  page: number
  limit: number
}

export interface SubscriberGraphRow {
  subscriber_id: string
  service_id: string
  status: string
  graph_id: string
  title: string | null
  order_no: number
}

export type SubscriberPhoneType = 'all' | 'technical' | 'billing'

export interface SubscriberPhoneHeader {
  subscriber_id: string
  subscriber_name: string | null
  customer_id: string | null
  company: string | null
}

export interface SubscriberPhoneRow {
  phone: string
  name: string | null
  salutation: string | null
  technical: number | null
  billing: number | null
  description: string | null
}

export interface ProvisioningQueryOptions {
  subscriber_id?: string
  username?: string
  subscriber_name?: string
  auto_allocate?: boolean
  subnet?: string
}

export class SubscriberRepository {
  async findByPhone(phone: string): Promise<SubscriberLookupResult[]> {
    try {
      // Escape special LIKE wildcard characters (% and _) to prevent injection
      const escapedPhone = phone.replace(/[%_]/g, '\\$&')

      const results = await sql`
        SELECT
          cs.CustServId AS subscriber_id,
          cs.CustAccName AS subscriber_name,
          cs.CustDomain AS domain,
          s.ServiceType AS service,
          cs.installation_address
        FROM
          sms_phonebook AS sp
        LEFT JOIN
          CustomerServices cs
        ON sp.CustId = cs.CustId
        LEFT JOIN
          Services s
        ON s.ServiceId = cs.ServiceId
        WHERE
          CONCAT('+', sp.phone) LIKE CONCAT('%+', ${escapedPhone})
          AND NOT (cs.CustStatus IN ('NA'))
      `
      return results as unknown as SubscriberLookupResult[]
    } catch (error) {
      console.error('Database error in findByPhone:', error)
      throw error
    }
  }

  async syncGraphs(
    data: SyncGraphItem[],
    updatedBy: string,
  ): Promise<number | null> {
    if (data.length === 0) return 0

    const now = new Date().toLocaleString('sv-SE', {
      timeZone: 'Asia/Jakarta',
    })

    const subscriberGraphData = data.map((item) => ({
      CustServId: item.subscriber_id,
      GraphId: item.graph_id,
      Title: item.title ?? 'Traffic',
      OrderNo: item.order_no ?? 1,
      UpdatedTime: now,
      UpdatedBy: updatedBy,
    }))

    try {
      const result = await sql`
        INSERT IGNORE INTO CustomerServicesZabbixGraph
        ${sql(subscriberGraphData)}
      `
      return result.count
    } catch (error) {
      console.error('Database error in syncGraphs:', error)
      throw error
    }
  }

  async getFttxCircuitsPaginated(
    page: number,
    pageSize: number,
    operatorId: string,
  ) {
    const offset = (page - 1) * pageSize

    // Use a function or a shared partial to mimic the baseQuery behavior
    const baseQuery = (isCount: boolean) => {
      const selectClause = isCount
        ? sql`SELECT COUNT(*) as total`
        : sql`SELECT
            cstl.CustServId AS subscriber_id,
            cs.CustAccName AS subscriber_name,
            cstc.value AS circuit_id,
            cs.CustStatus AS subscription_status`

      return sql`
      ${selectClause}
      FROM CustomerServiceTechnicalCustom cstc
      LEFT JOIN CustomerServiceTechnicalLink cstl ON cstl.id = cstc.technicalTypeId
      LEFT JOIN CustomerServices cs ON cs.CustServId = cstl.CustServId
      LEFT JOIN noc_fiber nf ON nf.id = cstl.foVendorId
      LEFT JOIN fiber_vendor fv ON nf.vendorId = fv.id
      WHERE
          cstc.technicalType = 'link'
          AND cstc.attribute = 'Vendor CID'
          AND cstl.CustServId IS NOT NULL
          AND cs.CustStatus NOT IN ('NA')
          AND fv.id = ${operatorId}
          AND cstc.value <> ''
    `
    }

    try {
      const [results, totalCount] = await Promise.all([
        sql`${baseQuery(false)} LIMIT ${pageSize} OFFSET ${offset}`,
        sql`${baseQuery(true)}`,
      ])

      return {
        results: results as unknown as FttxCircuitResult[],
        total: (totalCount[0] as { total: number }).total,
      }
    } catch (error) {
      console.error('Database error in getFttxCircuitsPaginated:', error)
      throw error
    }
  }

  async getHomepassesPaginated(
    page: number,
    pageSize: number,
    operatorId: string,
  ) {
    const offset = (page - 1) * pageSize

    const baseQuery = (isCount: boolean) => {
      const selectClause = isCount
        ? sql`SELECT COUNT(*) as total`
        : sql`SELECT
            cs.CustServId AS subscriber_id,
            cs.CustAccName AS subscriber_name,
            cstc1.value AS circuit_id,
            cstc2.value AS homepass_id,
            cs.CustStatus AS subscription_status`

      return sql`
      ${selectClause}
      FROM CustomerServiceTechnicalLink cstl
      LEFT JOIN CustomerServices cs ON cs.CustServId = cstl.custServId
      LEFT JOIN noc_fiber nf ON nf.id = cstl.foVendorId
      LEFT JOIN fiber_vendor fv ON fv.id = nf.vendorId
      LEFT JOIN CustomerServiceTechnicalCustom cstc1
        ON  cstc1.technicalType = 'link'
        AND cstc1.technicalTypeId = cstl.id
        AND cstc1.attribute = 'Vendor CID'
      LEFT JOIN CustomerServiceTechnicalCustom cstc2
        ON  cstc2.technicalType = 'link'
        AND cstc2.technicalTypeId = cstl.id
        AND cstc2.attribute = 'Home Id'
      WHERE
        fv.id = ${operatorId}
        AND cs.CustStatus IN ('AC', 'FR')
      `
    }

    try {
      const [results, totalCount] = await Promise.all([
        sql`${baseQuery(false)} LIMIT ${pageSize} OFFSET ${offset}`,
        sql`${baseQuery(true)}`,
      ])

      return {
        results: results as unknown as FttxHomepassResult[],
        total: (totalCount[0] as { total: number }).total,
      }
    } catch (error) {
      console.error('Database error in getHomepassesPaginated:', error)
      throw error
    }
  }

  async findNetworksBySubscriberIds(
    subscriberIds: string[],
  ): Promise<SubscriberNetworkResult[]> {
    if (subscriberIds.length === 0) return []

    const BATCH_SIZE = 500
    const batches: string[][] = []
    for (let i = 0; i < subscriberIds.length; i += BATCH_SIZE) {
      batches.push(subscriberIds.slice(i, i + BATCH_SIZE))
    }

    try {
      const queryResults = await Promise.all(
        batches.map((batch) => {
          const placeholders = batch.map(() => '?').join(', ')
          const query = `
            SELECT
              CustServId AS subscriber_id,
              Network AS network
            FROM
              CustomerServiceTechnical
            WHERE
              CustServId IN (${placeholders})
          `

          return sql.unsafe(query, batch)
        }),
      )

      return queryResults.flat() as unknown as SubscriberNetworkResult[]
    } catch (error) {
      console.error('Database error in findNetworksBySubscriberIds:', error)
      throw error
    }
  }

  async findFttxTargets(operatorId: string, branches: string[]) {
    if (branches.length === 0) return []

    try {
      const results = await sql`
        SELECT DISTINCT
            cs.CustServId AS subscriber_id,
            cs.CustAccName AS subscriber_name,
            SUBSTRING_INDEX(TRIM(cst.Network), '/', 1) AS ip_address,
            cstc.value AS circuit_id
        FROM CustomerServiceTechnical cst
        LEFT JOIN CustomerServices cs ON cs.CustServId = cst.CustServId
        LEFT JOIN CustomerServiceTechnicalLink cstl ON cstl.custServId = cst.CustServId
        LEFT JOIN noc_fiber nf ON nf.id = cstl.foVendorId
        LEFT JOIN fiber_vendor fv ON fv.id = nf.vendorId
        LEFT JOIN Customer c ON c.CustId = cs.CustId
        LEFT JOIN CustomerServiceTechnicalCustom cstc
            ON cstc.technicalTypeId = cstl.id
            AND cstc.technicalType = 'link'
            AND cstc.attribute = 'Vendor CID'
        WHERE
            fv.id = ${operatorId}
            AND cs.CustStatus IN ('AC', 'FR')
            AND cst.Network LIKE '%/32'
            AND FIND_IN_SET(COALESCE(c.DisplayBranchId, c.BranchId), ${branches.join(',')}) > 0
      `
      return results as unknown as FttxTargetResult[]
    } catch (error) {
      console.error('Database error in findFttxTargets:', error)
      throw error
    }
  }

  async findByIps(ips: string[]): Promise<SubscriberIpLookupResult[]> {
    if (ips.length === 0) return []

    const BATCH_SIZE = 500
    const batches: string[][] = []
    for (let i = 0; i < ips.length; i += BATCH_SIZE) {
      batches.push(ips.slice(i, i + BATCH_SIZE))
    }

    try {
      const queryResults = await Promise.all(
        batches.map((batch) => {
          const values: string[] = []
          let whereClause = ''

          for (let i = 0; i < batch.length; i++) {
            const ip = batch[i]
            values.push(ip, ip, ip)
            if (i > 0) whereClause += ' OR '
            whereClause += `(cst.Network = ? OR cst.Network = CONCAT(?, '/32') OR (INSTR(cst.Network, '/') > 0 AND INET_ATON(?) BETWEEN INET_ATON(SUBSTRING_INDEX(cst.Network, '/', 1)) AND (INET_ATON(SUBSTRING_INDEX(cst.Network, '/', 1)) + POWER(2, 32 - CAST(SUBSTRING_INDEX(cst.Network, '/', -1) AS UNSIGNED)) - 1)))`
          }

          const query = `
            SELECT
              cs.CustServId AS subscriber_id,
              cs.CustAccName AS subscriber_name,
              SUBSTRING_INDEX(TRIM(cst.Network), '/', 1) AS ip
            FROM
              CustomerServiceTechnical AS cst
            LEFT JOIN
              CustomerServices AS cs ON cs.CustServId = cst.CustServId
            LEFT JOIN
              Services AS s ON cs.ServiceId = s.ServiceId
            WHERE
              NOT (s.ServiceGroup IN ('SLBP', 'MT', 'IP'))
              AND (${whereClause})
          `

          return sql.unsafe(query, values)
        }),
      )

      return queryResults.flat() as unknown as SubscriberIpLookupResult[]
    } catch (error) {
      console.error('Database error in findByIps:', error)
      throw error
    }
  }

  async findFttxDetailByIp(ip: string): Promise<FttxDetailByIpResult | null> {
    try {
      const results = await sql`
        SELECT
          cs.CustServId AS subscriber_id,
          cs.CustAccName AS subscriber_name,
          SUBSTRING_INDEX(TRIM(cst.Network), '/', 1) AS ip_address,
          fv.id AS operator_id,
          cstc_cid.value AS circuit_id,
          cstc_home.value AS homepass_id,
          cs.CustStatus AS subscription_status
        FROM CustomerServiceTechnical cst
        LEFT JOIN CustomerServices cs ON cs.CustServId = cst.CustServId
        LEFT JOIN CustomerServiceTechnicalLink cstl ON cstl.custServId = cs.CustServId
        LEFT JOIN noc_fiber nf ON nf.id = cstl.foVendorId
        LEFT JOIN fiber_vendor fv ON fv.id = nf.vendorId
        LEFT JOIN CustomerServiceTechnicalCustom cstc_cid 
          ON cstc_cid.technicalType = 'link'
          AND cstc_cid.technicalTypeId = cstl.id
          AND cstc_cid.attribute = 'Vendor CID'
        LEFT JOIN CustomerServiceTechnicalCustom cstc_home 
          ON cstc_home.technicalType = 'link'
          AND cstc_home.technicalTypeId = cstl.id
          AND cstc_home.attribute = 'Home Id'
        WHERE
          (
            cst.Network = ${ip}
            OR cst.Network = CONCAT(${ip}, '/32')
            OR (
              INSTR(cst.Network, '/') > 0 
              AND INET_ATON(${ip}) BETWEEN INET_ATON(SUBSTRING_INDEX(cst.Network, '/', 1)) 
              AND (INET_ATON(SUBSTRING_INDEX(cst.Network, '/', 1)) + POWER(2, 32 - CAST(SUBSTRING_INDEX(cst.Network, '/', -1) AS UNSIGNED)) - 1)
            )
          )
        ORDER BY cs.CustStatus = 'AC' DESC, cstl.id DESC
        LIMIT 1
      `

      return (results as unknown as FttxDetailByIpResult[])[0] || null
    } catch (error) {
      console.error('Database error in findFttxDetailByIp:', error)
      throw error
    }
  }

  async findAllocatedNetworksByPrefixes(prefixes: string[]): Promise<string[]> {
    if (prefixes.length === 0) return []

    try {
      const placeholders = prefixes.map(() => 'Network LIKE ?').join(' OR ')
      const query = `SELECT Network AS network FROM CustomerServiceTechnical WHERE (${placeholders})`

      const results = (await sql.unsafe(query, prefixes)) as unknown as {
        network: string | null
      }[]
      return results
        .map((r) => r.network)
        .filter((n): n is string => typeof n === 'string' && n.length > 0)
    } catch (error) {
      console.error('Database error in findAllocatedNetworksByPrefixes:', error)
      throw error
    }
  }

  async allocateNetwork(
    subscriberId: string,
    network: string,
  ): Promise<AllocateNetworkResult> {
    try {
      await sql`
        INSERT INTO CustomerServiceTechnical (CustServId, Network)
        VALUES (${subscriberId}, ${network})
      `
      return {
        subscriber_id: subscriberId,
        network,
      }
    } catch (error) {
      console.error('Database error in allocateNetwork:', error)
      throw error
    }
  }

  async findUnallocatedSubscribers(
    branch: string,
    excludedServices: string[] = [],
    excludedSubscriberIds: string[] = [],
  ): Promise<UnallocatedSubscriberResult[]> {
    try {
      const values: unknown[] = [branch]
      let query = `
        SELECT
            CAST(cs.CustServId AS CHAR) AS subscriber_id,
            cs.CustAccName AS subscriber_name,
            cs.ServiceId AS service_id
        FROM CustomerServices cs
        JOIN Customer c ON cs.CustId = c.CustId
        JOIN Services s ON cs.ServiceId = s.ServiceId
        JOIN ServiceGroup sg ON s.ServiceGroup = sg.ServiceGroup
        WHERE sg.ServiceGroupTypeId = 1
          AND cs.CustStatus IN ('AC', 'FR', 'BL')
          AND IFNULL(c.DisplayBranchId, c.BranchId) = ?
          AND NOT EXISTS (
              SELECT 1
              FROM CustomerServiceTechnical cst
              WHERE cst.CustServId = cs.CustServId
          )
      `

      if (excludedServices.length > 0) {
        query += ` AND cs.ServiceId NOT IN (${excludedServices.map(() => '?').join(', ')})`
        values.push(...excludedServices)
      }

      if (excludedSubscriberIds.length > 0) {
        query += ` AND cs.CustServId NOT IN (${excludedSubscriberIds.map(() => '?').join(', ')})`
        values.push(...excludedSubscriberIds)
      }

      const results = await sql.unsafe(query, values)
      return results as unknown as UnallocatedSubscriberResult[]
    } catch (error) {
      console.error('Database error in findUnallocatedSubscribers:', error)
      throw error
    }
  }

  async findProvisioningData(
    options: ProvisioningQueryOptions,
  ): Promise<SubscriberProvisioningResult | null> {
    try {
      let whereClause = sql`1 = 0`
      if (options.subscriber_id) {
        whereClause = sql`cs.CustServId = ${options.subscriber_id}`
      } else if (options.username) {
        whereClause = sql`cs.ontUsername = ${options.username}`
      } else if (options.subscriber_name) {
        whereClause = sql`cs.CustAccName = ${options.subscriber_name}`
      }

      const results = await sql`
        SELECT
            cs.CustId AS customer_id,
            CAST(cs.CustServId AS CHAR) AS subscriber_id,
            cs.CustAccName AS subscriber_name,
            cs.ontUsername AS username,
            cs.ontPassword AS password,
            cs.ServiceId AS service_id,
            SUBSTRING_INDEX(cst.Network, '/', 1) AS ip_address,
            CONCAT(ss.NormalUpCeil, 'k/', ss.NormalDownCeil, 'k') AS rate_limit
        FROM CustomerServices cs
        LEFT JOIN CustomerServiceTechnical cst
            ON cs.CustServId = cst.CustServId
           AND cst.Network LIKE '%/32'
        LEFT JOIN ServiceShaping ss
            ON cs.ServiceId = ss.ServiceId
        WHERE ${whereClause}
        ORDER BY cs.CustStatus = 'AC' DESC, cs.CustServId DESC
        LIMIT 1
      `
      const rows = results as unknown as SubscriberProvisioningResult[]
      return rows[0] ?? null
    } catch (error) {
      console.error('Database error in findProvisioningData:', error)
      throw error
    }
  }

  async findBulkProvisioningData(
    branch = '020',
    page = 1,
    limit = 100,
  ): Promise<{ results: BulkSubscriberProvisioningResult[]; total: number }> {
    try {
      const offset = (page - 1) * limit

      const baseQuery = (isCount: boolean) => {
        const selectClause = isCount
          ? sql`SELECT COUNT(*) as total`
          : sql`SELECT
              cs.CustId AS customer_id,
              CAST(cs.CustServId AS CHAR) AS subscriber_id,
              cs.CustAccName AS subscriber_name,
              cs.ontUsername AS username,
              cs.ontPassword AS password,
              cs.ServiceId AS service_id,
              SUBSTRING_INDEX(cst.Network, '/', 1) AS ip_address,
              CONCAT(ss.NormalUpCeil, 'k/', ss.NormalDownCeil, 'k') AS rate_limit,
              cs.CustStatus AS status`

        return sql`
          ${selectClause}
          FROM CustomerServices cs
          JOIN Customer c
              ON cs.CustId = c.CustId
          JOIN CustomerServiceTechnical cst
              ON cs.CustServId = cst.CustServId
             AND cst.Network LIKE '%/32'
          LEFT JOIN ServiceShaping ss
              ON cs.ServiceId = ss.ServiceId
          WHERE IFNULL(c.DisplayBranchId, c.BranchId) = ${branch}
            AND cs.CustStatus IN ('AC', 'FR', 'BL')
            AND cs.ontUsername IS NOT NULL
            AND cs.ontUsername <> ''
        `
      }

      const [results, totalCount] = await Promise.all([
        sql`${baseQuery(false)} ORDER BY cs.CustServId DESC LIMIT ${limit} OFFSET ${offset}`,
        sql`${baseQuery(true)}`,
      ])

      return {
        results: results as unknown as BulkSubscriberProvisioningResult[],
        total: (totalCount[0] as { total: number }).total,
      }
    } catch (error) {
      console.error('Database error in findBulkProvisioningData:', error)
      throw error
    }
  }

  async findSubscriberGraphs(
    options: SubscriberGraphQueryOptions,
  ): Promise<{ results: SubscriberGraphRow[]; total: number }> {
    const conditions: string[] = [
      'EXISTS (SELECT 1 FROM CustomerServicesZabbixGraph cszg WHERE cszg.CustServId = cs.CustServId)',
    ]
    const params: unknown[] = []

    if (options.subscriberId) {
      conditions.push('cs.CustServId = ?')
      params.push(options.subscriberId)
    }

    if (options.serviceId && options.serviceId !== 'all') {
      const services = options.serviceId
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      if (services.length > 0) {
        conditions.push(
          `cs.ServiceId IN (${services.map(() => '?').join(', ')})`,
        )
        params.push(...services)
      }
    }

    if (options.status && options.status !== 'all') {
      const statuses = options.status
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      if (statuses.length > 0) {
        conditions.push(
          `cs.CustStatus IN (${statuses.map(() => '?').join(', ')})`,
        )
        params.push(...statuses)
      }
    } else {
      // Default to non-terminated accounts
      conditions.push("cs.CustStatus NOT IN ('NA')")
    }

    const whereClause = conditions.join(' AND ')
    const offset = (options.page - 1) * options.limit
    const subqueryParams = [...params, options.limit, offset]

    const countQuery = `
      SELECT COUNT(*) AS total
      FROM CustomerServices cs
      WHERE ${whereClause}
    `

    const dataQuery = `
      SELECT
          CAST(sub.CustServId AS CHAR) AS subscriber_id,
          sub.ServiceId AS service_id,
          sub.CustStatus AS status,
          cszg.GraphId AS graph_id,
          cszg.Title AS title,
          cszg.OrderNo AS order_no
      FROM (
          SELECT cs.CustServId, cs.ServiceId, cs.CustStatus
          FROM CustomerServices cs
          WHERE ${whereClause}
          ORDER BY cs.CustServId ASC
          LIMIT ? OFFSET ?
      ) AS sub
      JOIN CustomerServicesZabbixGraph cszg ON sub.CustServId = cszg.CustServId
      ORDER BY sub.CustServId ASC, cszg.OrderNo ASC, cszg.Id DESC
    `

    try {
      const [results, totalCount] = await Promise.all([
        sql.unsafe(dataQuery, subqueryParams),
        sql.unsafe(countQuery, params),
      ])

      return {
        results: results as unknown as SubscriberGraphRow[],
        total: (totalCount[0] as { total: number }).total,
      }
    } catch (error) {
      console.error('Database error in findSubscriberGraphs:', error)
      throw error
    }
  }

  async findSubscriberHeaderById(
    subscriberId: string,
  ): Promise<SubscriberPhoneHeader | null> {
    try {
      const results = await sql`
        SELECT
          CAST(cs.CustServId AS CHAR) AS subscriber_id,
          cs.CustAccName AS subscriber_name,
          cs.CustId AS customer_id,
          c.CustCompany AS company
        FROM CustomerServices cs
        LEFT JOIN Customer c ON c.CustId = cs.CustId
        WHERE cs.CustServId = ${subscriberId}
        LIMIT 1
      `
      return (results as unknown as SubscriberPhoneHeader[])[0] ?? null
    } catch (error) {
      console.error('Database error in findSubscriberHeaderById:', error)
      throw error
    }
  }

  async findPhonesByCustomerId(
    customerId: string,
    type: SubscriberPhoneType = 'all',
  ): Promise<SubscriberPhoneRow[]> {
    const conditions = [
      'sp.custId = ?',
      'sp.phone IS NOT NULL',
      "TRIM(sp.phone) != ''",
    ]

    if (type === 'technical') {
      conditions.push('sp.technical = 1')
    } else if (type === 'billing') {
      conditions.push('sp.billing = 1')
    }

    const query = `
      SELECT
        REPLACE(TRIM(sp.phone), ' ', '') AS phone,
        sp.name,
        tcs.salutation,
        sp.technical,
        sp.billing,
        sp.phoneDescription AS description
      FROM sms_phonebook sp
      LEFT JOIN tapi_call_salutation tcs ON tcs.id = sp.salutationId
      WHERE ${conditions.join(' AND ')}
      ORDER BY sp.insertTime DESC, sp.id DESC
    `

    try {
      const results = await sql.unsafe(query, [customerId])
      return results as unknown as SubscriberPhoneRow[]
    } catch (error) {
      console.error('Database error in findPhonesByCustomerId:', error)
      throw error
    }
  }
}
