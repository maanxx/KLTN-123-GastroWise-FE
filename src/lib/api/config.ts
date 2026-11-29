export const DEFAULT_CLIENT_GATEWAY_URL = 'http://localhost:8080/api/v1';
export const DEFAULT_SSR_GATEWAY_URL = 'http://127.0.0.1:8080/api/v1';

export function getClientGatewayBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_GATEWAY_URL?.trim();
  if (configured && configured.length > 0) {
    return configured.replace(/\/+$/, '');
  }
  return DEFAULT_CLIENT_GATEWAY_URL;
}

export function getSsrGatewayBaseUrl(): string {
  const internalUrl = process.env.API_GATEWAY_INTERNAL_URL?.trim();
  if (internalUrl && internalUrl.length > 0) {
    return internalUrl.replace(/\/+$/, '');
  }
  const publicUrl = process.env.NEXT_PUBLIC_API_GATEWAY_URL?.trim();
  if (publicUrl && publicUrl.length > 0) {
    return publicUrl.replace(/\/+$/, '');
  }
  return DEFAULT_SSR_GATEWAY_URL;
}

export function extractObjectId(idOrSlug: string): string {
  if (!idOrSlug) return '';
  const trimmed = idOrSlug.trim();
  if (/^[0-9a-fA-F]{24}$/.test(trimmed)) {
    return trimmed;
  }
  const parts = trimmed.split('-');
  const lastPart = parts[parts.length - 1];
  if (lastPart && /^[0-9a-fA-F]{24}$/.test(lastPart)) {
    return lastPart;
  }
  return trimmed;
}

export function formatTimeHHMM(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function buildItineraryTimeWindow(
  hoursDuration = 4,
  now: Date = new Date(),
): { start_time: string; end_time: string } {
  const start = new Date(now.getTime());
  const end = new Date(now.getTime() + hoursDuration * 60 * 60 * 1000);
  return {
    start_time: formatTimeHHMM(start),
    end_time: formatTimeHHMM(end),
  };
}

export function extractApiErrorMessage(
  error: unknown,
  fallback = 'Đã xảy ra lỗi. Vui lòng thử lại.',
): string {
  const err = error as {
    response?: { data?: { message?: unknown } };
    message?: unknown;
  };
  const msg = err?.response?.data?.message ?? err?.message;
  if (Array.isArray(msg)) {
    const joined = msg.filter((m) => typeof m === 'string' && m.trim()).join(', ');
    if (joined) return joined;
  }
  if (typeof msg === 'string' && msg.trim()) {
    return msg;
  }
  return fallback;
}
