import { sql } from '../config/db'

export interface EmployeeResult {
  employee_id: string
  name: string
  email: string | null
}

export interface EmployeeSyncStateResult {
  employee_id: string
  phone_number: string | null
  nickname: string | null
  report_to_id: string | null
  description: string | null
}

export interface EmployeeStructSyncItem {
  employee_id: string
  report_to_id: string
  description: string
}

export interface EmployeePhoneSyncItem {
  employee_id: string
  phone_number: string
}

export interface EmployeeNicknameSyncItem {
  employee_id: string
  nickname: string
}

export interface EmployeeSyncPayload {
  structs: EmployeeStructSyncItem[]
  phones: EmployeePhoneSyncItem[]
  nicknames: EmployeeNicknameSyncItem[]
}

export interface EmployeeSyncSummary {
  updated_structs: number
  updated_phones: number
  updated_nicknames: number
}

export class EmployeeRepository {
  async findByEmail(email: string): Promise<EmployeeResult | null> {
    try {
      const results = await sql`
        SELECT 
          EmpId AS employee_id,
          TRIM(CONCAT(IFNULL(EmpFName, ''), ' ', IFNULL(EmpLname, ''))) AS name,
          EmpEmail AS email
        FROM Employee
        WHERE EmpEmail = ${email}
        LIMIT 1
      `
      return (results as unknown as EmployeeResult[])[0] || null
    } catch (error) {
      console.error('Database error in findByEmail:', error)
      throw error
    }
  }

  async getSyncStateByBranch(
    branchId: string,
  ): Promise<EmployeeSyncStateResult[]> {
    try {
      const results = await sql`
        SELECT
          e.EmpId AS employee_id,
          e.EmpHP AS phone_number,
          e.EmpNickname AS nickname,
          em.employee_parent_id AS report_to_id,
          em.description AS description
        FROM Employee e
        LEFT JOIN employee_map em ON em.employee_id = e.EmpId
        WHERE e.BranchId = ${branchId}
          AND e.EmpJoinStatus != 'QUIT'
        ORDER BY e.EmpId ASC
      `
      return results as unknown as EmployeeSyncStateResult[]
    } catch (error) {
      console.error('Database error in getSyncStateByBranch:', error)
      throw error
    }
  }

  async syncEmployees(
    payload: EmployeeSyncPayload,
  ): Promise<EmployeeSyncSummary> {
    try {
      let updatedStructs = 0
      let updatedPhones = 0
      let updatedNicknames = 0

      for (const item of payload.structs) {
        await sql`
          REPLACE INTO employee_map
          SET employee_id = ${item.employee_id},
              employee_parent_id = ${item.report_to_id},
              description = ${item.description}
        `
        updatedStructs++
      }

      for (const item of payload.phones) {
        await sql`
          UPDATE Employee
          SET EmpHP = ${item.phone_number}
          WHERE EmpId = ${item.employee_id}
        `
        updatedPhones++
      }

      for (const item of payload.nicknames) {
        await sql`
          UPDATE Employee
          SET EmpNickname = ${item.nickname}
          WHERE EmpId = ${item.employee_id}
        `
        updatedNicknames++
      }

      return {
        updated_structs: updatedStructs,
        updated_phones: updatedPhones,
        updated_nicknames: updatedNicknames,
      }
    } catch (error) {
      console.error('Database error in syncEmployees:', error)
      throw error
    }
  }
}
