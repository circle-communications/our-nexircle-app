import { SQL, sql, and, or, like, gte, lte, eq, desc, asc, inArray } from "drizzle-orm";
import type { PgTableWithColumns, PgColumn } from "drizzle-orm/pg-core";
import type { PaginationParams, SortParams, FilterParams, PaginatedResponse } from "@shared/schema";
import { z } from "zod";

// Pagination query schema
export const paginationQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  perPage: z.coerce.number().min(1).max(10000).default(25),
  sortBy: z.string().optional(),
  sortDirection: z.enum(["asc", "desc"]).default("desc"),
  search: z.string().optional(),
  status: z.string().optional(),
  clientId: z.string().optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  // User context for RBAC
  userId: z.string(),
  userRole: z.string(),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

/**
 * Parse and validate pagination query parameters
 */
export function parsePaginationQuery(query: any): PaginationQuery {
  return paginationQuerySchema.parse(query);
}

/**
 * Build pagination metadata
 */
export function buildPaginationMeta(
  page: number,
  perPage: number,
  total: number
) {
  const totalPages = Math.ceil(total / perPage);
  return {
    page,
    perPage,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
}

/**
 * Apply pagination to a query
 */
export function applyPagination(page: number, perPage: number) {
  const offset = (page - 1) * perPage;
  return {
    limit: perPage,
    offset,
  };
}

/**
 * Apply sorting to a query
 */
export function applySorting<T extends PgTableWithColumns<any>>(
  table: T,
  sortBy?: string,
  sortDirection: "asc" | "desc" = "desc"
): SQL | undefined {
  if (!sortBy) return undefined;

  const column = (table as any)[sortBy];
  if (!column) return undefined;

  return sortDirection === "asc" ? asc(column) : desc(column);
}

/**
 * Build search filter for text columns
 */
export function buildSearchFilter(
  searchTerm: string | undefined,
  columns: PgColumn[]
): SQL | undefined {
  if (!searchTerm || columns.length === 0) return undefined;

  const searchPattern = `%${searchTerm.toLowerCase()}%`;
  const conditions = columns.map((col) => sql`LOWER(${col}) LIKE ${searchPattern}`);

  return or(...conditions);
}

/**
 * Build date range filter
 */
export function buildDateRangeFilter(
  column: PgColumn,
  dateFrom?: Date,
  dateTo?: Date
): SQL | undefined {
  const conditions: SQL[] = [];

  if (dateFrom) {
    conditions.push(gte(column, dateFrom));
  }

  if (dateTo) {
    // Set time to end of day
    const endOfDay = new Date(dateTo);
    endOfDay.setHours(23, 59, 59, 999);
    conditions.push(lte(column, endOfDay));
  }

  if (conditions.length === 0) return undefined;
  return and(...conditions);
}

/**
 * Build status filter
 */
export function buildStatusFilter(
  column: PgColumn,
  status?: string
): SQL | undefined {
  if (!status) return undefined;
  return eq(column, status);
}

/**
 * Build client filter
 */
export function buildClientFilter(
  column: PgColumn,
  clientId?: string
): SQL | undefined {
  if (!clientId) return undefined;
  return eq(column, clientId);
}

/**
 * Build multi-value filter (e.g., multiple statuses)
 */
export function buildMultiValueFilter(
  column: PgColumn,
  values?: string[]
): SQL | undefined {
  if (!values || values.length === 0) return undefined;
  return inArray(column, values);
}

/**
 * Combine multiple filter conditions
 */
export function combineFilters(...filters: (SQL | undefined)[]): SQL | undefined {
  const validFilters = filters.filter((f): f is SQL => f !== undefined);
  if (validFilters.length === 0) return undefined;
  return and(...validFilters);
}

/**
 * Build paginated response
 */
export function buildPaginatedResponse<T>(
  data: T[],
  page: number,
  perPage: number,
  total: number
): PaginatedResponse<T> {
  return {
    data,
    pagination: buildPaginationMeta(page, perPage, total),
  };
}

/**
 * Parse JSON filter configuration safely
 */
export function parseFilterConfig(filterJson?: string): Record<string, any> {
  if (!filterJson) return {};
  
  try {
    return JSON.parse(filterJson);
  } catch (error) {
    console.error("Failed to parse filter config:", error);
    return {};
  }
}

/**
 * Validate and sanitize filter values
 */
export function sanitizeFilterValue(value: any): string | undefined {
  if (value === null || value === undefined) return undefined;
  return String(value).trim();
}

/**
 * Check if user has permission to access module
 */
export function hasModuleAccess(
  userRole: string,
  module: string
): boolean {
  // Admin and Manager have access to all modules
  if (userRole === "admin" || userRole === "manager") {
    return true;
  }

  // Accountant can access all financial modules
  if (userRole === "accountant") {
    return ["invoices", "estimates", "payments", "expenses", "recurring_invoices"].includes(module);
  }

  // Sales can access invoices, estimates, and clients
  if (userRole === "sales") {
    return ["invoices", "estimates", "items"].includes(module);
  }

  // Driver can only access delivery notes
  if (userRole === "driver") {
    return module === "delivery_notes";
  }

  // Viewer can read-only access to most modules
  if (userRole === "viewer") {
    return true; // But with read-only restrictions at API level
  }

  return false;
}

/**
 * Get role-based filter for data access
 */
export function getRoleBasedFilter(
  userRole: string,
  userId: string,
  module: string
): SQL | undefined {
  // Admin and Manager see everything
  if (userRole === "admin" || userRole === "manager") {
    return undefined;
  }

  // Driver only sees their assigned deliveries
  if (userRole === "driver" && module === "delivery_notes") {
    return sql`assigned_to = ${userId}`;
  }

  // Other roles see everything (but are limited by module access)
  return undefined;
}
