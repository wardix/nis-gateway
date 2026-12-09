import { env } from '../config/env'
import type {
  AllocateNetworkResult,
  BulkSubscriberProvisioningResult,
  ProvisioningQueryOptions,
  SubscriberIpLookupResult,
  SubscriberLookupResult,
  SubscriberNetworkResult,
  SubscriberPhoneType,
  SubscriberProvisioningResult,
  SubscriberRepository,
  SyncGraphItem,
  UnallocatedSubscriberResult,
} from '../repositories/subscriber.repository'

export interface SubscriberPhoneItem {
  phone: string
  name: string | null
  salutation: string | null
  technical: boolean
  billing: boolean
  description: string | null
}

export interface SubscriberPhonesResponse {
  subscriber_id: string
  subscriber_name: string | null
  customer_id: string | null
  company: string | null
  phones: SubscriberPhoneItem[]
}

export interface GraphItem {
  graph_id: string
  title: string | null
  order_no: number
}

export interface SubscriberWithGraphs {
  subscriber_id: string
  service_id: string
  status: string
  graphs: GraphItem[]
}

export interface SubscriberGraphsResponse {
  page: number
  limit: number
  total: number
  results: SubscriberWithGraphs[]
}

export interface GetSubscriberGraphsOptions {
  serviceId?: string
  status?: string
  subscriberId?: string
  page?: number
  limit?: number
}

export const DEFAULT_UNALLOCATED_EXCLUDED_SERVICES =
  env.EXCLUDED_NETWORK_SERVICES
    ? env.EXCLUDED_NETWORK_SERVICES.split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [
        'II',
        'FOP2P',
        'SLPNM',
        'BLINK',
        'SLHOME',
        'VPNCL',
        'VPNSERVER',
        'SL40',
        'SLL500G',
        'SFL500G',
        'SLMB',
        'SLPNMB',
        'BC',
        'SFL1TB',
        'SFL2TB',
        'SLPTPN500',
        'SLPTPN40',
        'SLPTPN1TB',
        'PTP1CORE',
        'SL2TB',
      ]

export const DEFAULT_UNALLOCATED_EXCLUDED_SUBSCRIBERS =
  env.EXCLUDED_SUBSCRIBER_IDS
    ? env.EXCLUDED_SUBSCRIBER_IDS.split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : []

export class SubscriberService {
  constructor(private subscriberRepository: SubscriberRepository) {}

  async searchByPhone(phone: string): Promise<SubscriberLookupResult[]> {
    return await this.subscriberRepository.findByPhone(phone)
  }

  async syncGraphs(
    data: SyncGraphItem[],
    updatedBy: string,
  ): Promise<number | null> {
    return await this.subscriberRepository.syncGraphs(data, updatedBy)
  }

  async getFttxCircuits(page: number, pageSize: number, operatorId: string) {
    return await this.subscriberRepository.getFttxCircuitsPaginated(
      page,
      pageSize,
      operatorId,
    )
  }

  async getFttxHomepasses(page: number, pageSize: number, operatorId: string) {
    return await this.subscriberRepository.getHomepassesPaginated(
      page,
      pageSize,
      operatorId,
    )
  }

  async getSubscriberNetworks(
    subscriberIds: string[],
  ): Promise<SubscriberNetworkResult[]> {
    return await this.subscriberRepository.findNetworksBySubscriberIds(
      subscriberIds,
    )
  }

  async getFttxTargets(operatorId: string, branches: string[]) {
    return await this.subscriberRepository.findFttxTargets(operatorId, branches)
  }

  async searchByIps(ips: string[]): Promise<SubscriberIpLookupResult[]> {
    return await this.subscriberRepository.findByIps(ips)
  }

  async getFttxDetailByIp(ip: string) {
    return await this.subscriberRepository.findFttxDetailByIp(ip)
  }

  async getAvailableIp(
    subnet = '10.233.0.0/22',
  ): Promise<{ subnet: string; available_ip: string } | null> {
    const [baseIp, maskStr] = subnet.split('/')
    const prefix = maskStr ? Number.parseInt(maskStr, 10) : 32
    if (!baseIp || Number.isNaN(prefix) || prefix < 16 || prefix > 32) {
      throw new Error(
        'Invalid subnet CIDR format or prefix too wide (allowed: /16 to /32)',
      )
    }

    const startInt = ipToInt(baseIp)
    const totalIps = 2 ** (32 - prefix)
    const endInt = startInt + totalIps - 1

    const startBlock = startInt >>> 8
    const endBlock = endInt >>> 8
    const prefixes: string[] = []
    for (let b = startBlock; b <= endBlock; b++) {
      prefixes.push(`${(b >>> 16) & 255}.${(b >>> 8) & 255}.${b & 255}.%`)
    }

    const records =
      await this.subscriberRepository.findAllocatedNetworksByPrefixes(prefixes)

    const allocated = new Uint8Array(totalIps)

    for (const net of records) {
      if (!net) continue
      const [ipPart, netMaskStr] = net.split('/')
      const netMask = netMaskStr ? Number.parseInt(netMaskStr, 10) : 32
      const netStart = ipToInt(ipPart)
      const count = 2 ** (32 - netMask)
      const netEnd = netStart + count - 1

      const oStart = Math.max(startInt, netStart)
      const oEnd = Math.min(endInt, netEnd)
      for (let i = oStart; i <= oEnd; i++) {
        allocated[i - startInt] = 1
      }
    }

    for (let i = 0; i < totalIps; i++) {
      if (allocated[i] === 0) {
        return {
          subnet,
          available_ip: intToIp(startInt + i),
        }
      }
    }

    return null
  }

  async allocateNetwork(
    subscriberId: string,
    subnet = env.DEFAULT_SUBNET,
    network?: string | null,
  ): Promise<AllocateNetworkResult> {
    let targetNetwork = network?.trim() || null

    if (!targetNetwork) {
      const available = await this.getAvailableIp(subnet)
      if (!available) {
        throw new Error(`No available IP address found in subnet ${subnet}`)
      }
      targetNetwork = `${available.available_ip}/32`
    } else if (!targetNetwork.includes('/')) {
      targetNetwork = `${targetNetwork}/32`
    }

    return await this.subscriberRepository.allocateNetwork(
      subscriberId,
      targetNetwork,
    )
  }

  async getUnallocatedSubscribers(
    branch = '020',
    excludedServices?: string[],
    excludedSubscriberIds?: string[],
  ): Promise<UnallocatedSubscriberResult[]> {
    const finalExcludedServices =
      excludedServices && excludedServices.length > 0
        ? excludedServices
        : DEFAULT_UNALLOCATED_EXCLUDED_SERVICES

    const finalExcludedSubscribers =
      excludedSubscriberIds && excludedSubscriberIds.length > 0
        ? excludedSubscriberIds
        : DEFAULT_UNALLOCATED_EXCLUDED_SUBSCRIBERS

    return await this.subscriberRepository.findUnallocatedSubscribers(
      branch,
      finalExcludedServices,
      finalExcludedSubscribers,
    )
  }

  async getProvisioningData(
    options: ProvisioningQueryOptions,
  ): Promise<SubscriberProvisioningResult | null> {
    const data = await this.subscriberRepository.findProvisioningData(options)
    if (!data) {
      return null
    }

    if (options.auto_allocate && !data.ip_address) {
      const targetSubnet = options.subnet || env.DEFAULT_SUBNET
      const allocated = await this.allocateNetwork(
        data.subscriber_id,
        targetSubnet,
      )
      data.ip_address = allocated.network.replace(/\/32$/, '')
    }

    return data
  }

  async getBulkProvisioningData(
    branch = '020',
    page = 1,
    limit = 100,
  ): Promise<{
    results: BulkSubscriberProvisioningResult[]
    total: number
    page: number
    limit: number
  }> {
    const data = await this.subscriberRepository.findBulkProvisioningData(
      branch,
      page,
      limit,
    )
    return {
      results: data.results,
      total: data.total,
      page,
      limit,
    }
  }

  async getSubscriberGraphs(
    options: GetSubscriberGraphsOptions = {},
  ): Promise<SubscriberGraphsResponse> {
    const page = Math.max(options.page ?? 1, 1)
    const limit = Math.max(options.limit ?? 10, 1)

    const { results: rows, total } =
      await this.subscriberRepository.findSubscriberGraphs({
        serviceId: options.serviceId,
        status: options.status,
        subscriberId: options.subscriberId,
        page,
        limit,
      })

    const grouped = new Map<string, SubscriberWithGraphs>()

    for (const row of rows) {
      if (!grouped.has(row.subscriber_id)) {
        grouped.set(row.subscriber_id, {
          subscriber_id: row.subscriber_id,
          service_id: row.service_id,
          status: row.status,
          graphs: [],
        })
      }

      grouped.get(row.subscriber_id)?.graphs.push({
        graph_id: row.graph_id,
        title: row.title,
        order_no: row.order_no,
      })
    }

    return {
      page,
      limit,
      total,
      results: Array.from(grouped.values()),
    }
  }

  async getSubscriberPhones(
    subscriberId: string,
    type: SubscriberPhoneType = 'all',
  ): Promise<SubscriberPhonesResponse | null> {
    const header =
      await this.subscriberRepository.findSubscriberHeaderById(subscriberId)
    if (!header) {
      return null
    }

    if (!header.customer_id) {
      return {
        ...header,
        phones: [],
      }
    }

    const rawPhones = await this.subscriberRepository.findPhonesByCustomerId(
      header.customer_id,
      type,
    )

    // Deduplicate phone numbers while preserving the newest contact metadata and merging role flags
    const phoneMap = new Map<string, SubscriberPhoneItem>()
    for (const row of rawPhones) {
      const existing = phoneMap.get(row.phone)
      if (!existing) {
        phoneMap.set(row.phone, {
          phone: row.phone,
          name: row.name,
          salutation: row.salutation,
          technical: Boolean(row.technical),
          billing: Boolean(row.billing),
          description: row.description,
        })
      } else {
        existing.technical = existing.technical || Boolean(row.technical)
        existing.billing = existing.billing || Boolean(row.billing)
      }
    }

    return {
      ...header,
      phones: Array.from(phoneMap.values()),
    }
  }
}

function ipToInt(ip: string): number {
  return (
    ip
      .split('.')
      .reduce((acc, oct) => (acc << 8) + Number.parseInt(oct, 10), 0) >>> 0
  )
}

function intToIp(int: number): string {
  return [
    (int >>> 24) & 255,
    (int >>> 16) & 255,
    (int >>> 8) & 255,
    int & 255,
  ].join('.')
}
