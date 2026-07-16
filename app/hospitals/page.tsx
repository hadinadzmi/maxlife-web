"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Hospital } from "@/types/hospital";
import { User } from "@/types/user";
import { apiRequest } from "@/lib/api";
import { AppHeader } from "@/components/AppHeader";
import { Toast, ToastContainer } from "@/components/Toast";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuCheckboxItem } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Building2, Search, Plus, Loader2, ArrowUpDown, Users, UserCheck, Activity, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ChevronDown, Columns3, MapPin, AlertTriangle } from "lucide-react";

type SortField = "hospitalName" | "hospitalId" | "isActive";
type SortOrder = "asc" | "desc";

interface HospitalFormData {
  hospitalName: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  isActive: number;
}

interface VehicleFormData {
  hospitalId: number;
  vehicleNo: string;
  vehicleType: string;
  isActive: number;
}

interface VehicleItem {
  vehicleId: number;
  hospitalId: number;
  vehicleNo: string;
  vehicleType: string;
  isActive: number;
}

interface AssignedUserItem {
  assignmentId?: number;
  hospitalId: number;
  userId: string;
  roleId: number;
  userName: string;
  email: string;
  userEnable: number;
  isActive: number;
}

export default function HospitalsPage() {
  const router = useRouter();
  const { isAuthenticated, isInitializing, user: currentUser } = useAuth();
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [vehicles, setVehicles] = useState<VehicleItem[]>([]);
  const [isVehiclesLoading, setIsVehiclesLoading] = useState(false);
  const [selectedHospitalId, setSelectedHospitalId] = useState<number | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [expandedVehicleUserIds, setExpandedVehicleUserIds] = useState<Set<number>>(new Set());
  const [assignedUsersByVehicle, setAssignedUsersByVehicle] = useState<Record<number, AssignedUserItem[]>>({});
  const [assignedUsersLoading, setAssignedUsersLoading] = useState<Record<number, boolean>>({});
  const [users, setUsers] = useState<User[]>([]);
  const [isUsersLoading, setIsUsersLoading] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [assignTarget, setAssignTarget] = useState<{ hospitalId: number; vehicleNo: string } | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [assignUserSearch, setAssignUserSearch] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortField, setSortField] = useState<SortField>("hospitalId");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isVehicleModalOpen, setIsVehicleModalOpen] = useState(false);
  const [editingHospital, setEditingHospital] = useState<Hospital | null>(null);
  const [editingVehicle, setEditingVehicle] = useState<VehicleItem | null>(null);
  const locationInputRef = useRef<HTMLInputElement>(null);
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const [formData, setFormData] = useState<HospitalFormData>({
    hospitalName: "",
    location: "",
    latitude: null,
    longitude: null,
    isActive: 1,
  });
  const [vehicleFormData, setVehicleFormData] = useState<VehicleFormData>({
    hospitalId: 0,
    vehicleNo: "",
    vehicleType: "Ambulance",
    isActive: 1,
  });
  const [columnVisibility, setColumnVisibility] = useState({
    hospitalId: true,
    createBy: true,
    updateBy: true,
    isActive: true,
  });
  const [toasts, setToasts] = useState<Array<{ id: string; message: string; type: "success" | "error" }>>([]);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ isOpen: boolean; hospitalId: number | null; hospitalName: string }>({ isOpen: false, hospitalId: null, hospitalName: "" });

  const addToast = (message: string, type: "success" | "error") => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts(prev => [...prev, { id, message, type }]);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(toast => toast.id !== id));
  };


  useEffect(() => {
    // Initialize autocomplete when modal opens
    if (isModalOpen && locationInputRef.current && window.google) {
      autocompleteRef.current = new google.maps.places.Autocomplete(locationInputRef.current, {
        types: ['establishment', 'geocode'],
        fields: ['formatted_address', 'geometry', 'name'],
      });

      autocompleteRef.current.addListener('place_changed', () => {
        const place = autocompleteRef.current?.getPlace();
        if (place && place.geometry && place.geometry.location) {
          const lat = place.geometry.location.lat();
          const lng = place.geometry.location.lng();
          const address = place.formatted_address || place.name || '';
          
          setFormData(prev => ({
            ...prev,
            location: address,
            latitude: lat,
            longitude: lng,
          }));
        }
      });
    }

    return () => {
      if (autocompleteRef.current) {
        google.maps.event.clearInstanceListeners(autocompleteRef.current);
      }
    };
  }, [isModalOpen]);

  const fetchHospitals = useCallback(async () => {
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

      // Filter out deleted hospitals (isDelete = 1)
      const activeHospitals = response.filter(hospital => hospital.isDelete !== 1);
      setHospitals(activeHospitals);
    } catch (err) {
      console.error("Failed to fetch hospitals - Full Error:", err);
      setError(`Failed to load hospitals: ${err instanceof Error ? err.message : 'Unknown error'}`);
      setHospitals([]);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  const fetchVehicles = useCallback(async () => {
    try {
      setIsVehiclesLoading(true);
      const userId = currentUser?.id;
      if (!userId) return;

      const response = await apiRequest<any[]>(`/vehicle/getAll/${userId}`, {
        method: "GET",
      });

      const assignedUsersMap: Record<number, AssignedUserItem[]> = {};
      const mappedVehicles: VehicleItem[] = Array.isArray(response)
          ? response.map((vehicle: any) => {
            const vehicleId = Number(vehicle.vehicleId ?? vehicle.id ?? 0);
            const apiUsers = Array.isArray(vehicle.users) ? vehicle.users : [];
            assignedUsersMap[vehicleId] = apiUsers.map((user: any) => ({
              assignmentId: Number.isFinite(Number(user.userVehicleId ?? user.vehicleUserId ?? user.id ?? user.assignId))
                ? Number(user.userVehicleId ?? user.vehicleUserId ?? user.id ?? user.assignId)
                : undefined,
              hospitalId: Number(user.hospitalId ?? user.hospital_id ?? 0),
              userId: user.userId ?? user.id ?? "",
              roleId: Number(user.roleId ?? user.role_id ?? 0),
              userName: user.userName ?? user.name ?? "",
              email: user.email ?? "",
              userEnable: Number(user.userEnable ?? user.activated ?? 0),
              isActive: Number(user.isActive ?? 0),
            }));

            return {
              vehicleId,
              hospitalId: Number(vehicle.hospitalId ?? vehicle.hospital_id ?? 0),
              vehicleNo: vehicle.vehicleNo ?? "-",
              vehicleType: vehicle.vehicleType ?? "-",
              isActive: Number(vehicle.isActive ?? 0),
            };
          })
        : [];

      setVehicles(mappedVehicles);
      setAssignedUsersByVehicle(assignedUsersMap);
    } catch (err) {
      console.error("Failed to fetch vehicles:", err);
      setVehicles([]);
    } finally {
      setIsVehiclesLoading(false);
    }
  }, [currentUser]);

  const fetchAssignedUsers = async (vehicleId: number) => {
    if (!vehicleId) return;
    try {
      const issuedBy = currentUser?.id;
      if (!issuedBy) return;

      setAssignedUsersLoading((prev) => ({ ...prev, [vehicleId]: true }));

      const response = await apiRequest<any[]>(`/vehicle/${vehicleId}/getUsers/${issuedBy}`, {
        method: "GET",
      });

      const mappedUsers: AssignedUserItem[] = Array.isArray(response)
          ? response.map((user: any) => ({
              assignmentId: Number.isFinite(Number(user.userVehicleId ?? user.vehicleUserId ?? user.id ?? user.assignId))
                ? Number(user.userVehicleId ?? user.vehicleUserId ?? user.id ?? user.assignId)
                : undefined,
            hospitalId: Number(user.hospitalId ?? user.hospital_id ?? 0),
            userId: user.userId ?? user.id ?? "",
            roleId: Number(user.roleId ?? user.role_id ?? 0),
            userName: user.userName ?? user.name ?? "",
            email: user.email ?? "",
            userEnable: Number(user.userEnable ?? user.activated ?? 0),
            isActive: Number(user.isActive ?? 0),
          }))
        : [];

      setAssignedUsersByVehicle((prev) => ({ ...prev, [vehicleId]: mappedUsers }));
    } catch (err) {
      console.error("Failed to fetch assigned users:", err);
      setAssignedUsersByVehicle((prev) => ({ ...prev, [vehicleId]: [] }));
    } finally {
      setAssignedUsersLoading((prev) => ({ ...prev, [vehicleId]: false }));
    }
  };

  const fetchUsers = useCallback(async () => {
    try {
      setIsUsersLoading(true);
      const userId = currentUser?.id;
      if (!userId) return;

      const response = await apiRequest<any>(`/admin/getAll/user/${userId}`, {
        method: "GET",
      });

      const mappedUsers: User[] = Array.isArray(response)
        ? response.map((apiUser: any) => ({
            id: apiUser.userId || apiUser.id,
            email: apiUser.email,
            name: apiUser.userName || apiUser.name,
            role: apiUser.role_id === 1 ? "admin" : "user",
            createdAt: apiUser.createdAt || apiUser.created_at || new Date().toISOString(),
            activated: apiUser.activated ?? apiUser.userEnable,
            hospital_id: apiUser.hospital_id ?? apiUser.hospitalId,
          }))
        : response.users
          ? response.users.map((apiUser: any) => ({
              id: apiUser.userId || apiUser.id,
              email: apiUser.email,
              name: apiUser.userName || apiUser.name,
              role: apiUser.role_id === 1 ? "admin" : "user",
              createdAt: apiUser.createdAt || apiUser.created_at || new Date().toISOString(),
              activated: apiUser.activated ?? apiUser.userEnable,
              hospital_id: apiUser.hospital_id ?? apiUser.hospitalId,
            }))
          : [];

      setUsers(mappedUsers);
    } catch (err) {
      console.error("Failed to fetch users:", err);
      setUsers([]);
    } finally {
      setIsUsersLoading(false);
    }
  }, [currentUser]);

  // initial data load when auth state or dependencies change
  useEffect(() => {
    if (isInitializing) return;
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }

    fetchHospitals();
    fetchVehicles();
    fetchUsers();
  }, [isInitializing, isAuthenticated, router, currentUser, fetchHospitals, fetchVehicles, fetchUsers]);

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

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const openAddModal = () => {
    setEditingHospital(null);
    setFormData({
      hospitalName: "",
      location: "",
      latitude: null,
      longitude: null,
      isActive: 1,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (hospital: Hospital) => {
    setEditingHospital(hospital);
    setFormData({
      hospitalName: hospital.hospitalName,
      location: "",
      latitude: null,
      longitude: null,
      isActive: hospital.isActive,
    });
    setIsModalOpen(true);
  };

  const openAddVehicleModal = (hospitalId?: number) => {
    const defaultHospitalId = hospitalId ?? hospitals[0]?.hospitalId ?? 0;
    setEditingVehicle(null);
    setVehicleFormData({
      hospitalId: defaultHospitalId,
      vehicleNo: "",
      vehicleType: "Ambulance",
      isActive: 1,
    });
    setIsVehicleModalOpen(true);
  };

  const openEditVehicleModal = (vehicle: VehicleItem) => {
    setEditingVehicle(vehicle);
    setVehicleFormData({
      hospitalId: vehicle.hospitalId,
      vehicleNo: vehicle.vehicleNo,
      vehicleType: vehicle.vehicleType,
      isActive: vehicle.isActive,
    });
    setIsVehicleModalOpen(true);
  };

  const openAssignUserModal = (hospitalId: number, vehicleNo: string) => {
    const hospitalUsers = users.filter((user) => user.hospital_id === hospitalId);
    setAssignTarget({ hospitalId, vehicleNo });
    setSelectedUserId(hospitalUsers[0]?.id ?? "");
    setAssignUserSearch("");
    setIsAssignModalOpen(true);
  };

  const closeAssignModal = () => {
    setIsAssignModalOpen(false);
    setAssignTarget(null);
    setSelectedUserId("");
    setAssignUserSearch("");
  };

  const closeVehicleModal = () => {
    setIsVehicleModalOpen(false);
    setEditingVehicle(null);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingHospital(null);
    setFormData({
      hospitalName: "",
      location: "",
      latitude: null,
      longitude: null,
      isActive: 1,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.latitude || !formData.longitude) {
      addToast("Please select a valid location from the dropdown", "error");
      return;
    }

    try {
      const issuedBy = currentUser?.id;

      if (!issuedBy) {
        addToast("Missing admin information. Please log in again.", "error");
        return;
      }

      if (editingHospital) {
        // Edit existing hospital
        const requestBody = {
          hospitalId: editingHospital.hospitalId,
          createBy: editingHospital.createBy,
          hospitalName: formData.hospitalName,
          isActive: formData.isActive,
          latitude: formData.latitude,
          longitude: formData.longitude,
          updateBy: currentUser?.name || "admin",
        };

        await apiRequest(`/hospital/update/${editingHospital.hospitalId}/${issuedBy}`, {
          method: "PUT",
          body: JSON.stringify(requestBody),
        });

        addToast(`Hospital "${formData.hospitalName}" updated successfully`, "success");
      } else {
        // Add new hospital
        const requestBody = {
          hospitalId: 0,
          hospitalName: formData.hospitalName,
          createBy: currentUser?.name || "admin",
          updateBy: currentUser?.name || "admin",
          isActive: formData.isActive,
          latitude: formData.latitude,
          longitude: formData.longitude,
        };

        await apiRequest(`/hospital/add/${issuedBy}`, {
          method: "POST",
          body: JSON.stringify(requestBody),
        });

        addToast(`Hospital "${formData.hospitalName}" added successfully`, "success");
      }

      await fetchHospitals();
      closeModal();
    } catch (err) {
      addToast(`Failed to ${editingHospital ? "update" : "add"} hospital. Please try again.`, "error");
      console.error(err);
    }
  };

  const handleVehicleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!vehicleFormData.hospitalId) {
      addToast("Please select a hospital.", "error");
      return;
    }

    if (!vehicleFormData.vehicleNo.trim()) {
      addToast("Vehicle number is required.", "error");
      return;
    }

    try {
      const issuedBy = currentUser?.id;
      if (!issuedBy) {
        addToast("Missing admin information. Please log in again.", "error");
        return;
      }

      const requestBody = {
        hospitalId: vehicleFormData.hospitalId,
        vehicleNo: vehicleFormData.vehicleNo.trim(),
        vehicleType: vehicleFormData.vehicleType.trim() || "Ambulance",
        isActive: vehicleFormData.isActive,
      };

      if (editingVehicle) {
        await apiRequest(`/vehicle/update/${editingVehicle.vehicleId}/${issuedBy}`, {
          method: "PUT",
          body: JSON.stringify(requestBody),
        });
        addToast(`Vehicle "${requestBody.vehicleNo}" updated successfully`, "success");
      } else {
        await apiRequest(`/vehicle/add/${issuedBy}`, {
          method: "POST",
          body: JSON.stringify(requestBody),
        });
        addToast(`Vehicle "${requestBody.vehicleNo}" added successfully`, "success");
      }
      await fetchVehicles();
      closeVehicleModal();
    } catch (err) {
      addToast(`Failed to ${editingVehicle ? "update" : "add"} vehicle. Please try again.`, "error");
      console.error(err);
    }
  };

  const handleAssignUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!assignTarget) return;

    const selectedUser = users.find((user) => user.id === selectedUserId);
    if (!selectedUser) {
      addToast("Please select a user.", "error");
      return;
    }

    if (selectedUser.hospital_id !== assignTarget.hospitalId) {
      addToast("Selected user is not in this hospital.", "error");
      return;
    }

    try {
      const issuedBy = currentUser?.id;
      if (!issuedBy) {
        addToast("Missing admin information. Please log in again.", "error");
        return;
      }

      const requestBody = {
        userName: selectedUser.name,
        vehicleNo: assignTarget.vehicleNo,
      };

      await apiRequest(`/vehicle/addUserToVehicle/${issuedBy}`, {
        method: "POST",
        body: JSON.stringify(requestBody),
      });

      addToast(`Assigned ${selectedUser.name} to vehicle ${assignTarget.vehicleNo}`, "success");
      await fetchVehicles();
      closeAssignModal();
    } catch (err) {
      addToast("Failed to assign user. Please try again.", "error");
      console.error(err);
    }
  };

  const handleDeleteVehicle = async (vehicleId: number, vehicleNo: string) => {
    if (!vehicleId) return;
    const confirmed = window.confirm(`Delete vehicle "${vehicleNo}"? This action cannot be undone.`);
    if (!confirmed) return;

    try {
      const issuedBy = currentUser?.id;
      if (!issuedBy) {
        addToast("Missing admin information. Please log in again.", "error");
        return;
      }

      await apiRequest(`/vehicle/delete/${vehicleId}/${issuedBy}`, {
        method: "PUT",
      });

      addToast(`Vehicle "${vehicleNo}" deleted successfully`, "success");
      await fetchVehicles();
    } catch (err) {
      addToast("Failed to delete vehicle. Please try again.", "error");
      console.error(err);
    }
  };

  const handleRemoveUserFromVehicle = async (assignmentId: number | undefined, vehicleId: number) => {
    if (!assignmentId) return;
    const confirmed = window.confirm("Remove this user from the vehicle?");
    if (!confirmed) return;

    try {
      const issuedBy = currentUser?.id;
      if (!issuedBy) {
        addToast("Missing admin information. Please log in again.", "error");
        return;
      }

      await apiRequest(`/vehicle/deleteUserVehicle/${assignmentId}/${issuedBy}`, {
        method: "PUT",
      });

      addToast("User removed from vehicle", "success");
      await fetchVehicles();
    } catch (err) {
      addToast("Failed to remove user. Please try again.", "error");
      console.error(err);
    }
  };

  const openDeleteConfirmation = (id: number) => {
    const hospital = hospitals.find(h => h.hospitalId === id);
    setDeleteConfirmation({
      isOpen: true,
      hospitalId: id,
      hospitalName: hospital?.hospitalName || "Hospital",
    });
  };

  const closeDeleteConfirmation = () => {
    setDeleteConfirmation({ isOpen: false, hospitalId: null, hospitalName: "" });
  };

  const confirmDelete = async () => {
    const id = deleteConfirmation.hospitalId;
    if (!id) return;

    try {
      const issuedBy = currentUser?.id;

      if (!issuedBy) {
        addToast("Missing admin information. Please log in again.", "error");
        return;
      }

      await apiRequest(`/hospital/delete/${id}/${issuedBy}`, {
        method: "PUT",
      });

      addToast(`Hospital "${deleteConfirmation.hospitalName}" deleted successfully`, "success");
      await fetchHospitals();
    } catch (err) {
      addToast("Failed to delete hospital. Please try again.", "error");
      console.error(err);
    } finally {
      closeDeleteConfirmation();
    }
  };

  const openHospitalDrawer = (hospitalId: number) => {
    setSelectedHospitalId(hospitalId);
    setIsDrawerOpen(true);
  };

  const closeHospitalDrawer = () => {
    setIsDrawerOpen(false);
    setSelectedHospitalId(null);
    setExpandedVehicleUserIds(new Set());
  };

  const selectedHospital = useMemo(() => {
    if (!selectedHospitalId) return null;
    return hospitals.find((hospital) => hospital.hospitalId === selectedHospitalId) ?? null;
  }, [hospitals, selectedHospitalId]);

  const toggleVehicleUsers = (vehicleId: number) => {
    setExpandedVehicleUserIds((prev) => {
      const next = new Set(prev);
      if (next.has(vehicleId)) {
        next.delete(vehicleId);
      } else {
        next.add(vehicleId);
      }
      return next;
    });

    if (!assignedUsersByVehicle[vehicleId] && !assignedUsersLoading[vehicleId]) {
      setAssignedUsersByVehicle((prev) => ({ ...prev, [vehicleId]: [] }));
    }
  };

  if (isInitializing || !isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen bg-white dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <AppHeader />
      <ToastContainer toasts={toasts} onRemove={removeToast} />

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
              <div className="flex flex-col sm:flex-row gap-2">
                <Button variant="outline" onClick={() => openAddVehicleModal()}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Vehicle
                </Button>
                <Button className="bg-green-500 hover:bg-green-600 text-white" onClick={openAddModal}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Hospital
                </Button>
              </div>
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
                    <TableRow
                      key={hospital.hospitalId}
                      className="cursor-pointer hover:bg-slate-50"
                      onClick={() => openHospitalDrawer(hospital.hospitalId)}
                    >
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
                          <Badge className={hospital.isActive === 1 ? "bg-green-100 text-green-800 hover:bg-green-200" : "bg-amber-100 text-amber-800 hover:bg-amber-200"}>
                            {hospital.isActive === 1 ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                      )}
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(event) => {
                            event.stopPropagation();
                            openHospitalDrawer(hospital.hospitalId);
                          }}
                        >
                          View Details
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

      {isDrawerOpen && selectedHospital && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={closeHospitalDrawer}
          />
          <div className="relative ml-auto h-full w-full max-w-2xl bg-white shadow-xl animate-slideInRight">
            <div className="flex items-center justify-between border-b px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{selectedHospital.hospitalName}</h2>
                <p className="text-sm text-slate-600">Hospital Details & Vehicles</p>
              </div>
              <button
                onClick={closeHospitalDrawer}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Close"
              >
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="h-[calc(100%-4.5rem)] overflow-y-auto px-6 py-5 space-y-6">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Hospital Details
                </div>
                <div className="mt-3 grid gap-3 text-sm text-slate-700 sm:grid-cols-2">
                  <div>
                    <div className="text-xs uppercase text-slate-500">Hospital Name</div>
                    <div className="font-medium text-slate-900">{selectedHospital.hospitalName}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase text-slate-500">Hospital ID</div>
                    <div className="font-medium text-slate-900">{selectedHospital.hospitalId}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase text-slate-500">Created By</div>
                    <div className="font-medium text-slate-900">{selectedHospital.createBy || "-"}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase text-slate-500">Updated By</div>
                    <div className="font-medium text-slate-900">{selectedHospital.updateBy || "-"}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase text-slate-500">Status</div>
                    <Badge className={selectedHospital.isActive === 1 ? "bg-green-100 text-green-800 hover:bg-green-200" : "bg-amber-100 text-amber-800 hover:bg-amber-200"}>
                      {selectedHospital.isActive === 1 ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openAddVehicleModal(selectedHospital.hospitalId)}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Add Vehicle
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => openEditModal(selectedHospital)}
                >
                  Edit Hospital
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => openDeleteConfirmation(selectedHospital.hospitalId)}
                  className="text-destructive hover:text-destructive"
                >
                  Delete Hospital
                </Button>
              </div>

              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                  Vehicles
                </div>
                {isVehiclesLoading ? (
                  <div className="text-sm text-muted-foreground">Loading vehicles...</div>
                ) : vehicles.filter((vehicle) => vehicle.hospitalId === selectedHospital.hospitalId).length === 0 ? (
                  <div className="text-sm text-muted-foreground">No vehicles assigned</div>
                ) : (
                  <div className="grid gap-2">
                    {vehicles
                      .filter((vehicle) => vehicle.hospitalId === selectedHospital.hospitalId)
                      .map((vehicle, index) => {
                        const hospitalUsers = users.filter(
                          (user) => user.hospital_id === selectedHospital.hospitalId
                        );
                        const isUsersExpanded = expandedVehicleUserIds.has(vehicle.vehicleId);
                        const assignedUsers = assignedUsersByVehicle[vehicle.vehicleId] ?? [];
                        const isAssignedLoading = assignedUsersLoading[vehicle.vehicleId] ?? false;
                        const canFetchUsers = Number.isFinite(vehicle.vehicleId) && vehicle.vehicleId > 0;

                        return (
                          <div key={`${vehicle.vehicleId}-${vehicle.vehicleNo}-${index}`} className="flex flex-wrap items-center justify-between gap-3 rounded border border-slate-200 px-3 py-2">
                            <div>
                              <div className="text-sm font-medium text-slate-900">{vehicle.vehicleNo}</div>
                              <div className="text-xs text-slate-600">{vehicle.vehicleType}</div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge className={vehicle.isActive === 1 ? "bg-green-100 text-green-800 hover:bg-green-200" : "bg-amber-100 text-amber-800 hover:bg-amber-200"}>
                                {vehicle.isActive === 1 ? "Active" : "Inactive"}
                              </Badge>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => toggleVehicleUsers(vehicle.vehicleId)}
                                disabled={!canFetchUsers}
                              >
                                {isUsersExpanded ? "Hide Users" : "View Users"}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => openAssignUserModal(selectedHospital.hospitalId, vehicle.vehicleNo)}
                                disabled={hospitalUsers.length === 0}
                              >
                                Assign User
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => openEditVehicleModal(vehicle)}
                              >
                                Edit Vehicle
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-destructive hover:text-destructive"
                                onClick={() => handleDeleteVehicle(vehicle.vehicleId, vehicle.vehicleNo)}
                                disabled={!Number.isFinite(vehicle.vehicleId) || vehicle.vehicleId <= 0}
                              >
                                Delete Vehicle
                              </Button>
                            </div>
                            {hospitalUsers.length === 0 && (
                              <div className="text-xs text-slate-500">No users in this hospital</div>
                            )}
                            {isUsersExpanded && (
                              <div className="w-full rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                                {isAssignedLoading ? (
                                  <div className="text-slate-500">Loading assigned users...</div>
                                ) : assignedUsers.length === 0 ? (
                                  <div className="text-slate-500">No users assigned to this vehicle.</div>
                                ) : (
                                  <div className="grid gap-2">
                                    {assignedUsers.map((assigned, assignedIndex) => (
                                      <div key={`${assigned.userId}-${assignedIndex}`} className="flex items-center justify-between gap-3">
                                        <div>
                                          <div className="font-medium text-slate-900">{assigned.userName || "-"}</div>
                                        </div>
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          className="text-destructive hover:text-destructive"
                                          onClick={() => handleRemoveUserFromVehicle(assigned.assignmentId, vehicle.vehicleId)}
                                          disabled={!assigned.assignmentId}
                                        >
                                          Remove
                                        </Button>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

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
                {editingHospital ? "Edit Hospital" : "Add New Hospital"}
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
                <label htmlFor="hospitalName" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Hospital Name
                </label>
                <input
                  id="hospitalName"
                  type="text"
                  required
                  value={formData.hospitalName}
                  onChange={(e) => setFormData({ ...formData, hospitalName: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white transition-all"
                  placeholder="Enter hospital name"
                />
              </div>
              <div>
                <label htmlFor="location" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  <MapPin className="inline h-4 w-4 mr-1" />
                  Location (Search and Select)
                </label>
                <input
                  id="location"
                  ref={locationInputRef}
                  type="text"
                  required
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white transition-all"
                  placeholder="Start typing hospital location..."
                />
                {formData.latitude && formData.longitude && (
                  <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                    ✓ Location selected: {formData.latitude.toFixed(6)}, {formData.longitude.toFixed(6)}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="isActive" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Status
                </label>
                <select
                  id="isActive"
                  value={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white transition-all"
                >
                  <option value={1}>Active</option>
                  <option value={0}>Inactive</option>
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
                  {editingHospital ? "Update" : "Add"} Hospital
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Vehicle Modal */}
      {isVehicleModalOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 animate-fadeIn"
          onClick={closeVehicleModal}
        >
          <div
            className="bg-white dark:bg-gray-800 rounded-lg max-w-md w-full p-6 shadow-2xl transform transition-all animate-slideUp"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                {editingVehicle ? "Edit Vehicle" : "Add Vehicle"}
              </h3>
              <button
                onClick={closeVehicleModal}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
              >
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <form onSubmit={handleVehicleSubmit} className="space-y-4">
              <div>
                <label htmlFor="vehicleHospitalId" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Hospital
                </label>
                <select
                  id="vehicleHospitalId"
                  required
                  value={vehicleFormData.hospitalId}
                  onChange={(e) => setVehicleFormData({ ...vehicleFormData, hospitalId: parseInt(e.target.value, 10) })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white transition-all"
                >
                  {hospitals.length === 0 ? (
                    <option value={0}>No hospitals found</option>
                  ) : (
                    hospitals.map((hospital) => (
                      <option key={hospital.hospitalId} value={hospital.hospitalId}>
                        {hospital.hospitalName}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label htmlFor="vehicleNo" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Vehicle Number
                </label>
                <input
                  id="vehicleNo"
                  type="text"
                  required
                  value={vehicleFormData.vehicleNo}
                  onChange={(e) => setVehicleFormData({ ...vehicleFormData, vehicleNo: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white transition-all"
                  placeholder="e.g. 1234"
                />
              </div>
              <div>
                <label htmlFor="vehicleType" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Vehicle Type
                </label>
                <input
                  id="vehicleType"
                  type="text"
                  value={vehicleFormData.vehicleType}
                  onChange={(e) => setVehicleFormData({ ...vehicleFormData, vehicleType: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white transition-all"
                  placeholder="Ambulance"
                />
              </div>
              <div>
                <label htmlFor="vehicleStatus" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Status
                </label>
                <select
                  id="vehicleStatus"
                  value={vehicleFormData.isActive}
                  onChange={(e) => setVehicleFormData({ ...vehicleFormData, isActive: parseInt(e.target.value, 10) })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white transition-all"
                >
                  <option value={1}>Active</option>
                  <option value={0}>Inactive</option>
                </select>
              </div>
              <div className="flex justify-end space-x-3 mt-6">
                <button
                  type="button"
                  onClick={closeVehicleModal}
                  className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-all transform hover:scale-105"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-green-500 hover:bg-green-600 rounded-lg transition-all transform hover:scale-105 shadow-lg hover:shadow-xl"
                >
                  {editingVehicle ? "Update Vehicle" : "Add Vehicle"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign User Modal */}
      {isAssignModalOpen && assignTarget && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 animate-fadeIn"
          onClick={closeAssignModal}
        >
          <div
            className="bg-white dark:bg-gray-800 rounded-lg max-w-md w-full p-6 shadow-2xl transform transition-all animate-slideUp"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                Assign User to Vehicle
              </h3>
              <button
                onClick={closeAssignModal}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
              >
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <form onSubmit={handleAssignUserSubmit} className="space-y-4">
              <div className="text-sm text-slate-600">
                Vehicle: <span className="font-semibold text-slate-900">{assignTarget.vehicleNo}</span>
              </div>
              <div>
                <label htmlFor="assignUserSearch" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Search users
                </label>
                <input
                  id="assignUserSearch"
                  type="text"
                  value={assignUserSearch}
                  onChange={(e) => setAssignUserSearch(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white transition-all"
                  placeholder="Search by name or email"
                />
              </div>
              <div>
                <label htmlFor="assignUser" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  User (same hospital only)
                </label>
                <select
                  id="assignUser"
                  required
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white transition-all"
                >
                  {isUsersLoading ? (
                    <option value="">Loading users...</option>
                  ) : (
                    users
                      .filter((user) => user.hospital_id === assignTarget.hospitalId)
                      .filter((user) => {
                        if (!assignUserSearch.trim()) return true;
                        const term = assignUserSearch.toLowerCase();
                        return (
                          user.name.toLowerCase().includes(term) ||
                          user.email.toLowerCase().includes(term)
                        );
                      })
                      .map((user) => (
                        <option key={user.id} value={user.id}>
                          {user.name} ({user.email})
                        </option>
                      ))
                  )}
                </select>
                {!isUsersLoading &&
                  users.filter((user) => user.hospital_id === assignTarget.hospitalId).length === 0 && (
                    <div className="text-xs text-slate-500 mt-2">No users available for this hospital.</div>
                  )}
                {!isUsersLoading &&
                  users
                    .filter((user) => user.hospital_id === assignTarget.hospitalId)
                    .filter((user) => {
                      if (!assignUserSearch.trim()) return true;
                      const term = assignUserSearch.toLowerCase();
                      return (
                        user.name.toLowerCase().includes(term) ||
                        user.email.toLowerCase().includes(term)
                      );
                    }).length === 0 &&
                  assignUserSearch.trim() && (
                    <div className="text-xs text-slate-500 mt-2">No users match your search.</div>
                  )}
              </div>
              <div className="flex justify-end space-x-3 mt-6">
                <button
                  type="button"
                  onClick={closeAssignModal}
                  className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-all transform hover:scale-105"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-all transform hover:scale-105 shadow-lg hover:shadow-xl"
                  disabled={!selectedUserId}
                >
                  Assign User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmation.isOpen} onOpenChange={closeDeleteConfirmation}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              <DialogTitle>Delete Hospital</DialogTitle>
            </div>
          </DialogHeader>
          <div className="space-y-3 text-sm text-muted-foreground">
            <p className="text-base">
              Are you sure you want to delete <span className="font-semibold text-foreground">&quot;{deleteConfirmation.hospitalName}&quot;</span>?
            </p>
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm">
              <p className="font-semibold text-amber-900 mb-2">⚠️ Warning: This will also delete:</p>
              <ul className="list-disc list-inside space-y-1 text-amber-800">
                <li>All <strong>users</strong> assigned to this hospital</li>
                <li>All <strong>ambulances</strong> assigned to this hospital</li>
                <li>All <strong>sessions</strong> related to this hospital</li>
              </ul>
            </div>
            <p className="text-sm text-destructive font-medium">
              This action cannot be undone.
            </p>
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={closeDeleteConfirmation}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmDelete}
            >
              Delete Hospital
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

