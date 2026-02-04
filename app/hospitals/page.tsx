"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { Hospital } from "@/types/hospital";
import { apiRequest } from "@/lib/api";
import Image from "next/image";
import Logo from '../public/images/itmax-life-icon.png';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, DropdownMenuCheckboxItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { LogOut, User as UserIcon, Settings, Building2, Search, Plus, Loader2, ArrowUpDown, Users, UserCheck, Activity, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ChevronDown, Columns3 } from "lucide-react";

type SortField = "hospitalName" | "hospitalId" | "isActive";
type SortOrder = "asc" | "desc";

export default function HospitalsPage() {
  const router = useRouter();
  const { isAuthenticated, user: currentUser, logout } = useAuth();
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortField, setSortField] = useState<SortField>("hospitalId");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [navState, setNavState] = useState(false);
  const [columnVisibility, setColumnVisibility] = useState({
    hospitalId: true,
    createBy: true,
    updateBy: true,
    isActive: true,
  });

  useEffect(() => {
    document.onclick = (e) => {
      const target = e.target as HTMLElement;
      if (!target.closest(".menu-btn")) setNavState(false);
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }

    const fetchHospitals = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const userId = currentUser?.id;

        if (!userId) {
          setError("User information not found. Please log in again.");
          setIsLoading(false);
          return;
        }

        const url = `/hospital/getAll/${userId}`;
        const response = await apiRequest<Hospital[]>(url, {
          method: "GET",
        });

        setHospitals(response);
      } catch (err) {
        console.error("Failed to fetch hospitals - Full Error:", err);
        setError(`Failed to load hospitals: ${err instanceof Error ? err.message : 'Unknown error'}`);
        setHospitals([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchHospitals();
  }, [isAuthenticated, router, currentUser]);

  const filteredAndSortedHospitals = useMemo(() => {
    let filtered = hospitals.filter((hospital) => {
      const matchesSearch = hospital.hospitalName.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesSearch;
    });

    filtered.sort((a, b) => {
      let aValue: string | number = a[sortField];
      let bValue: string | number = b[sortField];

      if (aValue < bValue) return sortOrder === "asc" ? -1 : 1;
      if (aValue > bValue) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });

    return filtered;
  }, [hospitals, searchQuery, sortField, sortOrder]);

  const totalPages = Math.ceil(filteredAndSortedHospitals.length / itemsPerPage);
  const paginatedHospitals = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredAndSortedHospitals.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredAndSortedHospitals, currentPage]);

  const stats = useMemo(() => {
    const totalHospitals = hospitals.length;
    const activeHospitals = hospitals.filter((h) => h.isActive === 1).length;
    const inactiveHospitals = hospitals.filter((h) => h.isActive === 0).length;
    return { totalHospitals, activeHospitals, inactiveHospitals };
  }, [hospitals]);


  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const handleDelete = (id: number) => {
    if (confirm("Are you sure you want to delete this hospital?")) {
      setHospitals(hospitals.filter((h) => h.hospitalId !== id));
    }
  };

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen bg-white dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <nav className={`bg-white dark:bg-gray-800 md:text-sm sticky top-0 z-50 shadow-md ${navState ? "shadow-lg rounded-xl border mx-2 mt-2 md:shadow-none md:border-none md:mx-2 md:mt-0" : ""}`}>
        <div className="gap-x-14 items-center max-w-screen-xl mx-auto px-4 md:flex md:px-8">
          <div className="flex items-center justify-between py-5 md:block">
            <a href="/dashboard">
              <Image src={Logo} alt="MaxLife Logo" width={180} height={60} />
            </a>
            <div className="md:hidden">
              <button
                className="menu-btn text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
                onClick={() => setNavState(!navState)}
              >
                {navState ? (
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
                  </svg>
                )}
              </button>
            </div>
          </div>
          <div className={`flex-1 items-center mt-8 md:mt-0 md:flex ${navState ? 'block' : 'hidden'}`}>
            <ul className="justify-center items-center space-y-6 md:flex md:space-x-6 md:space-y-0">
              <li className="text-gray-700 dark:text-gray-300 hover:text-red-600 dark:hover:text-red-400">
                <Link href="/dashboard" className="block font-medium">
                  Dashboard
                </Link>
              </li>
              <li className="text-gray-700 dark:text-gray-300 hover:text-red-600 dark:hover:text-red-400">
                <Link href="/users" className="block font-medium">
                  Users
                </Link>
              </li>
              <li className="text-gray-700 dark:text-gray-300 hover:text-red-600 dark:hover:text-red-400">
                <Link href="/hospitals" className="block font-medium">
                  Hospitals
                </Link>
              </li>
              <li className="text-gray-700 dark:text-gray-300 hover:text-red-600 dark:hover:text-red-400">
                <Link href="/reports" className="block font-medium">
                  Reports
                </Link>
              </li>
            </ul>
            <div className="flex-1 gap-x-6 items-center justify-end mt-6 space-y-6 md:flex md:space-y-0 md:mt-0">
              <DropdownMenu>
                <DropdownMenuTrigger className="bg-white flex items-center gap-2 rounded-lg px-3 py-2.5 hover:bg-gray-50 transition-colors">
                  <Avatar>
                    <AvatarFallback className="text-xs bg-green-500 text-white">
                      {currentUser ? getInitials(currentUser.name) : "U"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col gap-1 text-start leading-none">
                    <span className="max-w-[17ch] truncate text-sm leading-none font-semibold">
                      {currentUser ? currentUser.name : "User"}
                    </span>
                    <span className="text-muted-foreground max-w-[20ch] truncate text-xs">
                      {currentUser ? currentUser.email : "user@maxlife.com"}
                    </span>
                  </div>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>My Account</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem>
                    <UserIcon className="mr-2 h-4 w-4" />
                    <span>Profile</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <Settings className="mr-2 h-4 w-4" />
                    <span>Settings</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="text-red-600 focus:text-red-600">
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Logout</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-2">
        {/* Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Hospitals</CardTitle>
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalHospitals}</div>
              <p className="text-xs text-muted-foreground">Registered hospitals</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Hospitals</CardTitle>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.activeHospitals}</div>
              <p className="text-xs text-muted-foreground">Currently active</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Inactive Hospitals</CardTitle>
              <UserCheck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.inactiveHospitals}</div>
              <p className="text-xs text-muted-foreground">Not active</p>
            </CardContent>
          </Card>
        </div>

        {/* Hospital Management Table */}
        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <CardTitle className="text-2xl">Hospital Management</CardTitle>
                <CardDescription>Manage MaxLife hospital network</CardDescription>
              </div>
              <Button className="border-2 border-solid border-gray-400">
                <Plus className="mr-2 h-4 w-4" />
                Add Hospital
              </Button>
            </div>

            {/* Search and Customize Columns */}
            <div className="mt-5 flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by hospital name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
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
                    checked={columnVisibility.hospitalId}
                    onCheckedChange={(value) =>
                      setColumnVisibility({ ...columnVisibility, hospitalId: value })
                    }
                  >
                    Hospital ID
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={columnVisibility.createBy}
                    onCheckedChange={(value) =>
                      setColumnVisibility({ ...columnVisibility, createBy: value })
                    }
                  >
                    Created By
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={columnVisibility.updateBy}
                    onCheckedChange={(value) =>
                      setColumnVisibility({ ...columnVisibility, updateBy: value })
                    }
                  >
                    Updated By
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={columnVisibility.isActive}
                    onCheckedChange={(value) =>
                      setColumnVisibility({ ...columnVisibility, isActive: value })
                    }
                  >
                    Status
                  </DropdownMenuCheckboxItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </CardHeader>
          <CardContent>

          {/* Error Message */}
          {error && (
            <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            </div>
          )}

          {/* Hospitals Table */}
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader className="bg-muted sticky top-0 z-10">
                <TableRow>
                  {columnVisibility.hospitalId && (
                    <TableHead>
                      <Button
                        variant="ghost"
                        onClick={() => handleSort("hospitalId")}
                        className="flex items-center gap-1 hover:text-foreground"
                      >
                        ID
                        {sortField === "hospitalId" && (
                          <ArrowUpDown className="ml-2 h-4 w-4" />
                        )}
                      </Button>
                    </TableHead>
                  )}
                  <TableHead>
                    <Button
                      variant="ghost"
                      onClick={() => handleSort("hospitalName")}
                      className="flex items-center gap-1 hover:text-foreground"
                    >
                      Hospital Name
                      {sortField === "hospitalName" && (
                        <ArrowUpDown className="ml-2 h-4 w-4" />
                      )}
                    </Button>
                  </TableHead>
                  {columnVisibility.createBy && <TableHead>Created By</TableHead>}
                  {columnVisibility.updateBy && <TableHead>Updated By</TableHead>}
                  {columnVisibility.isActive && (
                    <TableHead>
                      <Button
                        variant="ghost"
                        onClick={() => handleSort("isActive")}
                        className="flex items-center gap-1 hover:text-foreground"
                      >
                        Status
                        {sortField === "isActive" && (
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
                    <TableCell colSpan={6} className="h-24 text-center">
                      <div className="flex flex-col items-center justify-center">
                        <Loader2 className="h-8 w-8 animate-spin text-primary" />
                        <p className="mt-2 text-sm text-muted-foreground">Loading hospitals...</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : paginatedHospitals.length > 0 ? (
                  paginatedHospitals.map((hospital) => (
                    <TableRow key={hospital.hospitalId}>
                      {columnVisibility.hospitalId && (
                        <TableCell className="font-medium">{hospital.hospitalId}</TableCell>
                      )}
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="font-medium">{hospital.hospitalName}</div>
                        </div>
                      </TableCell>
                      {columnVisibility.createBy && (
                        <TableCell className="text-sm text-muted-foreground">{hospital.createBy}</TableCell>
                      )}
                      {columnVisibility.updateBy && (
                        <TableCell className="text-sm text-muted-foreground">{hospital.updateBy}</TableCell>
                      )}
                      {columnVisibility.isActive && (
                        <TableCell>
                          <Badge variant={hospital.isActive === 1 ? "default" : "secondary"}>
                            {hospital.isActive === 1 ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                      )}
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(hospital.hospitalId)}
                          className="text-destructive hover:text-destructive"
                        >
                          Delete
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center">
                      <p className="text-muted-foreground">No hospitals found</p>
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
                  {Math.min(currentPage * itemsPerPage, filteredAndSortedHospitals.length)}
                </span>{" "}
                of <span className="font-medium">{filteredAndSortedHospitals.length}</span> results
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
    </div>
  );
}

