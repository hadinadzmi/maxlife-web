export interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  role_id: number;
  createdAt: string;
  hospital_id?: number;
  activated?: number;
  userEnable?: number;
}

export interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
}

