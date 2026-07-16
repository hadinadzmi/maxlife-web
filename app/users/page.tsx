"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { User } from "@/types/user";
import { Hospital } from "@/types/hospital";
import { apiRequest } from "@/lib/api";
import { AppHeader } from "@/components/AppHeader";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuCheckboxItem, DropdownMenuTrigger, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Users, Building2, UserCheck, Activity, Search, Plus, Loader2, ArrowUpDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ChevronDown, Columns3 } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

interface Role {
  id: number;
  name: string;
}

interface UserFormData {
  name: string;
  email: string;
  password: string;
  role: number;
  status: 0 | 1;
  hospitalId: number;
}

type SortField = "name" | "email" | "role" | "createdAt";
type SortOrder = "asc" | "desc";

export default function DashboardPage() {
  const router = useRouter();
  const { isAuthenticated, isInitializing, user: currentUser, logout } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [sortField, setSortField] = useState<SortField>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;
  const [isLoading, setIsLoading] = useState(false);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hospitalCount, setHospitalCount] = useState(0);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [roles, setRoles] = useState<{id: number, name: string}[]>([]);
  const [columnVisibility, setColumnVisibility] = useState({
    email: true,
    role: true,
    status: true,
    createdAt: true,
  });

  useEffect(() => {
    const all = document.querySelectorAll('.spotlight-card');

    const handleMouseMove = (ev: MouseEvent) => {
      all.forEach(e => {
        const blob = e.querySelector('.blob') as HTMLElement;
        const fblob = e.querySelector('.fake-blob') as HTMLElement;

        if (!blob || !fblob) return;

        const rec = fblob.getBoundingClientRect();

        blob.style.opacity = '1';

        blob.animate(
          [
            {
              transform: `translate(${ev.clientX - rec.left - rec.width / 2
                }px, ${ev.clientY - rec.top - rec.height / 2}px)`
            }
          ],
          {
            duration: 300,
            fill: 'forwards'
          }
        );
      });
    };

    window.addEventListener('mousemove', handleMouseMove);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);
  const [formData, setFormData] = useState<UserFormData>({
    name: "",
    email: "",
    password: "",
    role: 2, // Default to user role
    status: 1,
    hospitalId: 1,
  });

  useEffect(() => {

    if (isInitializing) return;
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }

    const fetchData = async () => {
      const rolesList = await fetchRoles();
      // pass rolesList to ensure fetchUsers uses the fresh data
      await Promise.all([fetchUsers(rolesList), fetchHospitals()]);
    };

    fetchData();
  }, [isInitializing, isAuthenticated, router, currentUser]);

  const normalizeStatus = (value: unknown): 0 | 1 => {
    if (value === 1 || value === "1" || value === true) return 1;
    return 0;
  };

  const fetchUsers = async (rolesList: Role[] = roles) => {
    try {
      setIsLoading(true);
      setError(null);

      const userId = currentUser?.id;

      if (!userId) {
        setIsLoading(false);
        return;
      }

      const url = `/admin/getAll/user/${userId}`;
      const response = await apiRequest<any>(url, {
        method: "GET",
      });

      const mappedUsers: User[] = Array.isArray(response)
        ? response.map((apiUser: any) => {
          const roleObj = rolesList.find(r => Number(r.id) === Number(apiUser.role_id));
          if (!roleObj) {
            console.warn(`Role not found for user ${apiUser.userName} with role_id:`, apiUser.role_id, "Available roles:", rolesList);
          }
          return {
            id: apiUser.userId || apiUser.id,
            email: apiUser.email,
            name: apiUser.userName || apiUser.name,
            role: roleObj ? roleObj.name : "User",
            role_id: apiUser.role_id,
            createdAt: apiUser.createdAt || apiUser.created_at || new Date().toISOString(),
            activated: normalizeStatus(apiUser.activated),
            userEnable: normalizeStatus(apiUser.user_enable ?? apiUser.userEnable),
            hospital_id: apiUser.hospital_id ?? apiUser.hospitalId,
          };
        })
        : response.users
          ? response.users.map((apiUser: any) => {
            const roleObj = rolesList.find(r => Number(r.id) === Number(apiUser.role_id));
            if (!roleObj) {
              console.warn(`Role not found for user ${apiUser.userName} with role_id:`, apiUser.role_id, "Available roles:", rolesList);
            }
            return {
              id: apiUser.userId || apiUser.id,
              email: apiUser.email,
              name: apiUser.userName || apiUser.name,
              role: roleObj ? roleObj.name : "User",
              role_id: apiUser.role_id,
              createdAt: apiUser.createdAt || apiUser.created_at || new Date().toISOString(),
              activated: normalizeStatus(apiUser.activated),
              userEnable: normalizeStatus(apiUser.user_enable ?? apiUser.userEnable),
              hospital_id: apiUser.hospital_id ?? apiUser.hospitalId,
            };
          })
          : [];
      setUsers(mappedUsers.filter((user) => user.activated === 1));
    } catch (err) {
      console.error("Failed to fetch users - Full Error:", err);
      setError(`Failed to load users: ${err instanceof Error ? err.message : 'Unknown error'}`);
      setUsers([]);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchHospitals = async () => {
    try {
      const userId = currentUser?.id;
      if (!userId) return;

      const response = await apiRequest<any[]>(`/hospital/getAll/${userId}`, {
        method: "GET",
      });

      const activeHospitals: Hospital[] = Array.isArray(response)
        ? response.filter((h) => h.isDelete !== 1)
        : [];

      setHospitals(activeHospitals);
      setHospitalCount(activeHospitals.length);
    } catch (err) {
      console.error("Failed to fetch hospitals:", err);
    }
  };

  // returns list of active roles (isactive===1) for the given issuer
  const fetchRoles = async (): Promise<Role[]> => {
    try {
      const issuedBy = currentUser?.id;
      if (!issuedBy) return [];

      const response = await apiRequest<any>(`/role/getAll/${issuedBy}`, {
        method: "GET",
      });

      const data: any = response;
      const rolesArray: any[] = Array.isArray(data) ? data : (data as any).roles || (data as any).data || [];
      const mappedRoles: Role[] = rolesArray
        .filter((r: any) => r.isactive === 1 || r.isActive === 1)
        .map((r: any) => ({
          id: r.roleId ?? r.id ?? r.role_id,
          name: r.roleName ?? r.name ?? r.description
        }));

      console.log("Fetched roles:", mappedRoles);
      setRoles(mappedRoles);
      return mappedRoles;
    } catch (err) {
      console.error("Failed to fetch roles:", err);
      return [];
    }
  };

  const filteredAndSortedUsers = useMemo(() => {
    let filtered = users.filter((user) => {
      const matchesSearch =
        user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        user.email.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesRole =
        roleFilter === "all" || user.role === roleFilter;
      return matchesSearch && matchesRole;
    });

    filtered.sort((a, b) => {
      let aValue: string | number = a[sortField];
      let bValue: string | number = b[sortField];

      if (sortField === "createdAt") {
        aValue = new Date(a.createdAt).getTime();
        bValue = new Date(b.createdAt).getTime();
      }

      if (aValue < bValue) return sortOrder === "asc" ? -1 : 1;
      if (aValue > bValue) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });

    return filtered;
  }, [users, searchQuery, roleFilter, sortField, sortOrder]);

  const totalPages = Math.ceil(filteredAndSortedUsers.length / itemsPerPage);
  const paginatedUsers = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredAndSortedUsers.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredAndSortedUsers, currentPage]);

  const stats = useMemo(() => {
    const totalUsers = users.length;
    const adminCount = users.filter((u) => u.role && u.role.toLowerCase() === "admin").length;
    const userCount = users.filter((u) => u.role && u.role.toLowerCase() === "user").length;
    const recentUsers = users.filter((u) => {
      const daysSinceCreation = (Date.now() - new Date(u.createdAt).getTime()) / (1000 * 60 * 60 * 24);
      return daysSinceCreation <= 30;
    }).length;
    return { totalUsers, adminCount, userCount, recentUsers, hospitalCount };
  }, [users, hospitalCount]);

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  const openAddModal = () => {
    setEditingUser(null);
    const defaultHospitalId = hospitals[0]?.hospitalId ?? 1;
    const defaultRoleId = roles[0]?.id ?? 2;
    setFormData({ name: "", email: "", password: "", role: defaultRoleId, status: 1, hospitalId: defaultHospitalId });
    setIsModalOpen(true);
  };

  const openEditModal = (user: User) => {
    setEditingUser(user);
    const fallbackHospitalId = hospitals[0]?.hospitalId ?? 1;
    setFormData({
      name: user.name,
      email: user.email,
      password: "",
      role: user.role_id,
      hospitalId: user.hospital_id ?? fallbackHospitalId,
      status: normalizeStatus(user.userEnable),

    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingUser(null);
    const defaultHospitalId = hospitals[0]?.hospitalId ?? 1;
    const defaultRoleId = roles[0]?.id ?? 2;
    setFormData({ name: "", email: "", password: "", role: defaultRoleId, status: 1, hospitalId: defaultHospitalId });
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const getAvatarColor = (name: string) => {
    const colors = [
      "bg-blue-500",
      "bg-green-500",
      "bg-yellow-500",
      "bg-red-500",
      "bg-purple-500",
      "bg-pink-500",
      "bg-indigo-500",
      "bg-teal-500",
    ];
    const index = name.charCodeAt(0) % colors.length;
    return colors[index];
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (editingUser) {
      try {
        const issuedBy = currentUser?.id;

        if (!issuedBy) {
          alert("Missing admin information. Please log in again.");
          return;
        }

        const requestBody = {
          userId: editingUser.id,
          userName: formData.name,
          email: formData.email,
          roleId: formData.role,
          hospitalId: formData.hospitalId,
          userEnable: normalizeStatus(formData.status),
        };

        await apiRequest(`/admin/${issuedBy}/editByAdmin/${editingUser.id}`, {
          method: "PUT",
          body: JSON.stringify(requestBody),
        });

        await fetchUsers();
        closeModal();
      } catch (err) {
        alert("Failed to update user. Please try again.");
        console.error(err);
      }
      return;
    }

    // Add user logic (admin only)
    try {
      const requestBody = {
        userName: formData.name,
        password: formData.password,
        email: formData.email,
        roleId: formData.role,
        hospitalId: formData.hospitalId,
        createdBy: currentUser?.name || "admin",
        userEnable: 1,
      };

      await apiRequest("/admin/add/user", {
        method: "POST",
        body: JSON.stringify(requestBody),
      });

      await fetchUsers();
      const defaultHospitalId = hospitals[0]?.hospitalId ?? 1;
      setFormData({ name: "", email: "", password: "", role: 2, status: 1, hospitalId: defaultHospitalId });
      closeModal();
    } catch (err) {
      alert("Failed to add user. Please try again.");
      console.error(err);
    }
  };

  const handleDelete = async (userId: string) => {
    if (!confirm("Are you sure you want to delete this user?")) return;

    try {
      setDeletingUserId(userId);
      const issuedBy = currentUser?.id;
      if (!issuedBy) {
        alert("Missing admin information. Please log in again.");
        return;
      }

      await apiRequest(`/admin/delete/user/${userId}/${issuedBy}`, {
        method: "PUT",
      });

      await fetchUsers();
    } catch (err) {
      console.error("Failed to delete user:", err);
      alert("Failed to delete user. Please try again.");
    } finally {
      setDeletingUserId(null);
    }
  };

  if (isInitializing || !isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen bg-white dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <AppHeader />

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Statistics Cards - shadcn/ui */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="spotlight-card group bg-border relative overflow-hidden rounded-xl p-px transition-all duration-300 ease-in-out shadow-md">
            <Card className="group-hover:bg-card/90 border-none transition-all duration-300 ease-in-out group-hover:backdrop-blur-[20px]">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Users</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalUsers}</div>
                <p className="text-xs text-muted-foreground">System users</p>
              </CardContent>
            </Card>
            <div className="blob absolute top-0 left-0 size-20 rounded-full bg-sky-600/60 opacity-0 blur-2xl transition-all duration-300 ease-in-out dark:bg-sky-400/60" />
            <div className="fake-blob absolute top-0 left-0 size-20 rounded-full" />
          </div>

          <div className="spotlight-card group bg-border relative overflow-hidden rounded-xl p-px transition-all duration-300 ease-in-out shadow-md">
            <Card className="group-hover:bg-card/90 border-none transition-all duration-300 ease-in-out group-hover:backdrop-blur-[20px]">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Hospitals</CardTitle>
                <Building2 className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.hospitalCount}</div>
                <p className="text-xs text-muted-foreground">Connected facilities</p>
              </CardContent>
            </Card>
            <div className="blob absolute top-0 left-0 size-20 rounded-full bg-sky-600/60 opacity-0 blur-2xl transition-all duration-300 ease-in-out dark:bg-sky-400/60" />
            <div className="fake-blob absolute top-0 left-0 size-20 rounded-full" />
          </div>

          <div className="spotlight-card group bg-border relative overflow-hidden rounded-xl p-px transition-all duration-300 ease-in-out shadow-md">
            <Card className="group-hover:bg-card/90 border-none transition-all duration-300 ease-in-out group-hover:backdrop-blur-[20px]">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Admins</CardTitle>
                <UserCheck className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.adminCount}</div>
                <p className="text-xs text-muted-foreground">Administrator accounts</p>
              </CardContent>
            </Card>
            <div className="blob absolute top-0 left-0 size-20 rounded-full bg-sky-600/60 opacity-0 blur-2xl transition-all duration-300 ease-in-out dark:bg-sky-400/60" />
            <div className="fake-blob absolute top-0 left-0 size-20 rounded-full" />
          </div>

          <div className="spotlight-card group bg-border relative overflow-hidden rounded-xl p-px transition-all duration-300 ease-in-out shadow-md">
            <Card className="group-hover:bg-card/90 border-none transition-all duration-300 ease-in-out group-hover:backdrop-blur-[20px]">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Users</CardTitle>
                <Activity className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.recentUsers}</div>
                <p className="text-xs text-muted-foreground">Last 30 days</p>
              </CardContent>
            </Card>
            <div className="blob absolute top-0 left-0 size-20 rounded-full bg-sky-600/60 opacity-0 blur-2xl transition-all duration-300 ease-in-out dark:bg-sky-400/60" />
            <div className="fake-blob absolute top-0 left-0 size-20 rounded-full" />
          </div>
        </div>

        {/* User Management Table */}
        <Card className="">
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <CardTitle className="text-2xl">User Management</CardTitle>
                <CardDescription>Manage MaxLife system users and permissions</CardDescription>
              </div>
              <Button className="bg-green-500 hover:bg-green-600 text-white" onClick={openAddModal}>
                <Plus className="mr-2 h-4 w-4" />
                Add User
              </Button>
            </div>

            {/* Search and Filter */}
            <div className="mt-5 flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by name or email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              <div className="flex gap-2">
                        <Select value={roleFilter} onValueChange={(value) => setRoleFilter(value)}>
                <SelectTrigger className="sm:w-[180px]">
                  <SelectValue placeholder="Filter by role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={r.name}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm">
                      <Columns3 className="h-4 w-4" />
                      <span className="hidden lg:inline ml-2">Customize Columns</span>
                      <span className="lg:hidden ml-2">Columns</span>
                      <ChevronDown className="ml-2 h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuCheckboxItem
                      checked={columnVisibility.email}
                      onCheckedChange={(value) =>
                        setColumnVisibility({ ...columnVisibility, email: value })
                      }
                    >
                      Email
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuCheckboxItem
                      checked={columnVisibility.role}
                      onCheckedChange={(value) =>
                        setColumnVisibility({ ...columnVisibility, role: value })
                      }
                    >
                      Role
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuCheckboxItem
                      checked={columnVisibility.status}
                      onCheckedChange={(value) =>
                        setColumnVisibility({ ...columnVisibility, status: value })
                      }
                    >
                      Status
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuCheckboxItem
                      checked={columnVisibility.createdAt}
                      onCheckedChange={(value) =>
                        setColumnVisibility({ ...columnVisibility, createdAt: value })
                      }
                    >
                      Created At
                    </DropdownMenuCheckboxItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </CardHeader>
          <CardContent>

            {/* Users Table - shadcn/ui */}
            <div className="overflow-hidden rounded-lg border">
              <Table>
                <TableHeader className="bg-muted sticky top-0 z-10">
                  <TableRow>
                    <TableHead>
                      <Button
                        variant="ghost"
                        onClick={() => handleSort("name")}
                        className="flex items-center gap-1 hover:text-foreground"
                      >
                        User
                        {sortField === "name" && (
                          <ArrowUpDown className="ml-2 h-4 w-4" />
                        )}
                      </Button>
                    </TableHead>
                    {columnVisibility.email && (
                      <TableHead>
                        <Button
                          variant="ghost"
                          onClick={() => handleSort("email")}
                          className="flex items-center gap-1 hover:text-foreground"
                        >
                          Email
                          {sortField === "email" && (
                            <ArrowUpDown className="ml-2 h-4 w-4" />
                          )}
                        </Button>
                      </TableHead>
                    )}
                    {columnVisibility.role && (
                      <TableHead>
                        <Button
                          variant="ghost"
                          onClick={() => handleSort("role")}
                          className="flex items-center gap-1 hover:text-foreground"
                        >
                          Role
                          {sortField === "role" && (
                            <ArrowUpDown className="ml-2 h-4 w-4" />
                          )}
                        </Button>
                      </TableHead>
                    )}
                    {columnVisibility.status && (
                      <TableHead>Status</TableHead>
                    )}
                    {columnVisibility.createdAt && (
                      <TableHead>
                        <Button
                          variant="ghost"
                          onClick={() => handleSort("createdAt")}
                          className="flex items-center gap-1 hover:text-foreground"
                        >
                          Created At
                          {sortField === "createdAt" && (
                            <ArrowUpDown className="ml-2 h-4 w-4" />
                          )}
                        </Button>
                      </TableHead>
                    )}
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-24 text-center">
                        <div className="flex flex-col items-center justify-center">
                          <Loader2 className="h-8 w-8 animate-spin text-primary" />
                          <p className="mt-2 text-sm text-muted-foreground">Loading users...</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : paginatedUsers.length > 0 ? (
                    paginatedUsers.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar>
                              <AvatarFallback className={getAvatarColor(user.name)}>
                                {getInitials(user.name)}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <div className="font-medium">{user.name}</div>
                              <div className="text-sm text-muted-foreground">{user.email}</div>
                            </div>
                          </div>
                        </TableCell>
                        {columnVisibility.email && <TableCell>{user.email}</TableCell>}
                        {columnVisibility.role && (
                          <TableCell>
                            <Badge
                              className={
                                user.role.toLowerCase().includes("admin")
                                  ? "bg-purple-100 text-purple-700 hover:bg-purple-200"
                                  : "bg-blue-100 text-blue-700 hover:bg-blue-200"
                              }
                            >
                              {user.role}
                            </Badge>
                          </TableCell>
                        )}

                        {columnVisibility.status && (
                          <TableCell>
                            <Badge className={user.userEnable === 1 ? "bg-green-100 text-green-800 hover:bg-green-200" : "bg-amber-100 text-amber-800 hover:bg-amber-200"}>
                              {user.userEnable === 1 ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                        )}
                        {columnVisibility.createdAt && (
                          <TableCell>{new Date(user.createdAt).toLocaleDateString()}</TableCell>
                        )}
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditModal(user)}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(user.id)}
                            disabled={deletingUserId === user.id}
                            className="text-destructive hover:text-destructive"
                          >
                            {deletingUserId === user.id ? (
                              <span className="inline-flex items-center gap-2">
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                Deleting
                              </span>
                            ) : (
                              "Delete"
                            )}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={5} className="h-24 text-center">
                        <p className="text-sm text-muted-foreground">No users found matching your criteria.</p>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 pt-4">
                <div className="text-muted-foreground hidden flex-1 text-sm lg:flex">
                  Showing <span className="font-medium">{(currentPage - 1) * itemsPerPage + 1}</span> to{" "}
                  <span className="font-medium">
                    {Math.min(currentPage * itemsPerPage, filteredAndSortedUsers.length)}
                  </span>{" "}
                  of <span className="font-medium">{filteredAndSortedUsers.length}</span> results
                </div>
                <div className="flex w-full items-center gap-8 lg:w-fit">
                  <div className="flex w-fit items-center justify-center text-sm font-medium">
                    Page {currentPage} of {totalPages}
                  </div>
                  <div className="ml-auto flex items-center gap-2 lg:ml-0">
                    <Button
                      variant="outline"
                      className="hidden h-8 w-8 p-0 lg:flex"
                      size="icon"
                      onClick={() => setCurrentPage(1)}
                      disabled={currentPage === 1}
                    >
                      <span className="sr-only">Go to first page</span>
                      <ChevronsLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      className="h-8 w-8"
                      size="icon"
                      onClick={() => setCurrentPage(currentPage - 1)}
                      disabled={currentPage === 1}
                    >
                      <span className="sr-only">Go to previous page</span>
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      className="h-8 w-8"
                      size="icon"
                      onClick={() => setCurrentPage(currentPage + 1)}
                      disabled={currentPage === totalPages}
                    >
                      <span className="sr-only">Go to next page</span>
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      className="hidden h-8 w-8 p-0 lg:flex"
                      size="icon"
                      onClick={() => setCurrentPage(totalPages)}
                      disabled={currentPage === totalPages}
                    >
                      <span className="sr-only">Go to last page</span>
                      <ChevronsRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </main>

      {/* Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 animate-fadeIn"
          onClick={closeModal}
        >
          <div
            className="bg-white dark:bg-gray-800 rounded-lg max-w-md w-full p-6 shadow-2xl transform transition-all animate-slideUp"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                {editingUser ? "Edit User" : "Add New User"}
              </h3>
              <button
                onClick={closeModal}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
              >
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Username
                </label>
                <input
                  id="name"
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white transition-all"
                  placeholder="Enter username"
                />
              </div>
              {!editingUser && (
                <div>
                  <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Password
                  </label>
                  <input
                    id="password"
                    type="password"
                    required
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white transition-all"
                    placeholder="Enter password"
                  />
                </div>
              )}
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white transition-all"
                  placeholder="user@maxlife.com"
                />
              </div>
              <div>
                <label htmlFor="role" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Role
                </label>
                <select
                  id="role"
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white transition-all"
                >
                  {roles.length === 0 ? (
                    <option value={formData.role}>Loading roles...</option>
                  ) : (
                    roles.map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
              {editingUser && (
                <div>
                  <label htmlFor="status" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Status
                  </label>
                  <select
                    id="status"
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: parseInt(e.target.value, 10) as 0 | 1 })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white transition-all"
                  >
                    <option value={1}>Active</option>
                    <option value={0}>Inactive</option>
                  </select>
                </div>
              )}
              <div>
                <label htmlFor="hospitalId" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Hospital
                </label>
                <select
                  id="hospitalId"
                  required
                  value={formData.hospitalId}
                  onChange={(e) => setFormData({ ...formData, hospitalId: parseInt(e.target.value, 10) })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white transition-all"
                >
                  {hospitals.length === 0 ? (
                    <option value={formData.hospitalId}>No hospitals found</option>
                  ) : (
                    hospitals.map((hospital) => (
                      <option key={hospital.hospitalId} value={hospital.hospitalId}>
                        {hospital.hospitalName}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div className="flex justify-end space-x-3 mt-6">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-all transform hover:scale-105"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-green-500 hover:bg-green-600 rounded-lg transition-all transform hover:scale-105 shadow-lg hover:shadow-xl"
                >
                  {editingUser ? "Update" : "Add"} User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

