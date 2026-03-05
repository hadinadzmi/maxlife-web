import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Derive a user-facing role label from API user object.
// Prefer descriptive fields when available, fallback to numeric mapping.
export function getRoleLabel(apiUser: any): string {
  if (!apiUser || typeof apiUser !== "object") return "user";
  // Common possible fields from different APIs
  const candidates = [
    apiUser.role_description,
    apiUser.roleDesc,
    apiUser.role?.description,
    apiUser.description,
    apiUser.roleName,
    apiUser.role_name,
  ];

  for (const c of candidates) {
    if (typeof c === "string" && c.trim()) return c.trim();
  }

  // Fallback to numeric role_id conventions (1 => admin)
  const id = Number(apiUser.role_id ?? apiUser.roleId ?? apiUser.role);
  if (!Number.isNaN(id) && id === 1) return "admin";
  return "user";
}

