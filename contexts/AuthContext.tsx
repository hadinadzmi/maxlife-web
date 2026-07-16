"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { User, AuthContextType } from "@/types/user";
import { API_BASE_URL, getAuthHeaders } from "@/lib/api";

interface Role {
  id: number;
  name: string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const fetchRoles = async (userId: string): Promise<Role[]> => {
  try {
    const response = await fetch(`${API_BASE_URL}/role/getAll/${userId}`, {
      headers: getAuthHeaders(),
    });
    if (!response.ok) return [];
    const data = await response.json();
    const roles = Array.isArray(data) ? data : data.roles || data.data || [];
    return roles
      .filter((r: any) => r.isactive === 1 || r.isActive === 1)
      .map((r: any) => ({
        id: r.roleId ?? r.id ?? r.role_id,
        name: r.roleName ?? r.name ?? r.description
      }));
  } catch (error) {
    console.error('Failed to fetch roles:', error);
    return [];
  }
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    // Trust stored credentials immediately — no network round-trip on page load.
    // Expired/invalid tokens will be caught by the auth:unauthorized event when
    // real API calls return 401/403.
    const storedUser = localStorage.getItem("maxlife_user");
    const storedToken = localStorage.getItem("maxlife_token");
    if (storedUser && storedToken) {
      try {
        const userData: User = JSON.parse(storedUser);
        setUser(userData);
        setIsAuthenticated(true);
      } catch {
        localStorage.removeItem("maxlife_user");
        localStorage.removeItem("maxlife_token");
      }
    }
    setIsInitializing(false);
  }, []);

  // Listen for 401/403 events dispatched by the API layer
  useEffect(() => {
    const handleUnauthorized = () => {
      localStorage.removeItem("maxlife_user");
      localStorage.removeItem("maxlife_token");
      setUser(null);
      setIsAuthenticated(false);
      setIsInitializing(false);
      window.location.href = "/login";
    };
    window.addEventListener("auth:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("auth:unauthorized", handleUnauthorized);
  }, []);

  const login = async (username: string, password: string): Promise<boolean> => {
    try {
      const response = await fetch(`${API_BASE_URL}/admin/login/webApp`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userName: username,
          pwd: password,
        }),
      });

      if (!response.ok) {
        return false;
      }

      const data = await response.json();

      const loggedInUser: User = {
        id: data.user.userId,
        email: data.user.email,
        name: data.user.userName,
        role: "", // will be set once roles are fetched based on description
        role_id: data.user.role_id,
        createdAt: new Date().toISOString(),
        hospital_id: Number.isFinite(Number(data.user.hospital_id ?? data.user.hospitalId ?? data.user.hospitalID))
          ? Number(data.user.hospital_id ?? data.user.hospitalId ?? data.user.hospitalID)
          : undefined,
      };

      // Set token first for fetchRoles
      localStorage.setItem("maxlife_token", data.token);

      // Fetch roles to get the correct role name
      const roles = await fetchRoles(loggedInUser.id);
      const roleObj = roles.find(r => Number(r.id) === Number(data.user.role_id));
      if (roleObj) {
        loggedInUser.role = roleObj.name.toLowerCase();
      }

      setUser(loggedInUser);
      setIsAuthenticated(true);

      localStorage.setItem("maxlife_user", JSON.stringify(loggedInUser));

      return true;
    } catch (error) {
      console.error("Login error:", error);
      return false;
    }
  };

  const logout = () => {
    setUser(null);
    setIsAuthenticated(false);
    localStorage.removeItem("maxlife_user");
    localStorage.removeItem("maxlife_token");
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, isInitializing, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

