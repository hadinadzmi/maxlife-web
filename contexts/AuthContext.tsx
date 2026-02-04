"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { User, AuthContextType } from "@/types/user";
import { API_BASE_URL } from "@/lib/api";

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const storedUser = localStorage.getItem("maxlife_user");
    const storedToken = localStorage.getItem("maxlife_token");
    if (storedUser && storedToken) {
      setUser(JSON.parse(storedUser));
      setIsAuthenticated(true);
    }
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
        role: data.user.role_id === 1 ? "admin" : "user",
        createdAt: new Date().toISOString(),
        hospital_id: data.user.hospital_id,
      };

      setUser(loggedInUser);
      setIsAuthenticated(true);

      localStorage.setItem("maxlife_user", JSON.stringify(loggedInUser));
      localStorage.setItem("maxlife_token", data.token);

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
    <AuthContext.Provider value={{ user, isAuthenticated, login, logout }}>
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

