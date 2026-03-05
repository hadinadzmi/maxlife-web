export const API_BASE_URL = "http://192.168.1.137:8080/maxlife-rest/api/v1";
export const POLYLINE_API_BASE_URL =
  process.env.NEXT_PUBLIC_POLYLINE_API_BASE_URL ?? "http://192.168.1.137:19082/api/v1";

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("maxlife_token");
}

export function getAuthHeaders(): HeadersInit {
  const token = getAuthToken();
  return {
    "Content-Type": "application/json",
    ...(token && { Authorization: `Bearer ${token}` }),
  };
}

function normalizeEndpoint(endpoint: string): string {
  if (!endpoint) return "";
  return endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
}

function joinBaseUrlAndEndpoint(baseUrl: string, endpoint: string): string {
  const normalizedBase = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  return `${normalizedBase}${normalizeEndpoint(endpoint)}`;
}

export async function apiRequestWithBase<T>(
  baseUrl: string,
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = joinBaseUrlAndEndpoint(baseUrl, endpoint);
  const headers = getAuthHeaders();

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        ...headers,
        ...options.headers,
      },
    });

    if (!response.ok) {
      // Check for authentication errors (401 Unauthorized or 403 Forbidden)
      if (response.status === 401 || response.status === 403) {
        // Token expired or invalid - clear storage and redirect to login
        if (typeof window !== "undefined") {
          localStorage.removeItem("maxlife_user");
          localStorage.removeItem("maxlife_token");
          window.location.href = "/login";
        }
      }
      const errorText = await response.text();
      throw new Error(`API request failed: ${response.status} ${response.statusText} - ${errorText}`);
    }

    // Check if response has content before parsing JSON
    const contentType = response.headers.get("content-type");
    const text = await response.text();
    
    if (!text || text.trim() === "") {
      return {} as T;
    }
    
    if (contentType && contentType.includes("application/json")) {
      return JSON.parse(text) as T;
    }
    
    return text as T;
  } catch (error) {
    throw error;
  }
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  return apiRequestWithBase<T>(API_BASE_URL, endpoint, options);
}

