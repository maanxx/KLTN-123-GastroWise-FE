/**
 * Generic API response wrapper aligned with GastroWise Backend Gateway responses
 */
export interface ApiResponse<T> {
  success?: boolean;
  data: T;
  message?: string;
  meta?: PaginationMeta;
  pagination?: PaginationMeta;
}

/**
 * Metadata phân trang Backend ({ page, limit, total, totalPages })
 */
export interface PaginationMeta {
  page: number;
  limit: number;
  pageSize?: number;
  total: number;
  totalPages: number;
}

/**
 * API Error response
 */
export interface ApiErrorResponse {
  success: false;
  message: string | string[];
  code: string;
  statusCode: number;
  details?: unknown;
}

/**
 * Query params cho list endpoints
 */
export interface ListQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  order?: 'asc' | 'desc';
}
