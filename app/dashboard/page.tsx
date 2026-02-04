"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { AppHeader } from "@/components/AppHeader";
import { SearchFilters } from "./SearchFilters";
import { LiveRoute } from "../../components/LiveRoute";

// Extend AmbulanceData to match LiveRoute expectations if needed
type LiveRouteStatus = "en-route" | "at-scene" | "offline" | "standby";
interface AmbulanceData {
  id: string;
  status: string; // from backend, can be any string
  eta?: string;
  distance?: string;
  location?: string;
}

// Type for LiveRoute
type LiveRouteAmbulance = Omit<AmbulanceData, 'status'> & { status: LiveRouteStatus };

// Map backend status to LiveRouteStatus
function mapToLiveRouteAmbulance(amb?: AmbulanceData): LiveRouteAmbulance | undefined {
  if (!amb) return undefined;
  let status: LiveRouteStatus;
  switch (amb.status) {
    case "en-route":
    case "at-scene":
    case "offline":
    case "standby":
      status = amb.status;
      break;
    default:
      status = "offline";
  }
  return { ...amb, status };
}


export default function UserDashboardPage() {
  const router = useRouter();
  const { isAuthenticated, user: currentUser } = useAuth();

  // SearchFilters state
  const [ambulances, setAmbulances] = useState<AmbulanceData[]>([]);
  const [selectedVehicle, setSelectedVehicle] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  // Fetch ambulances for the logged-in user
  useEffect(() => {
    const fetchAmbulances = async () => {
      if (!currentUser?.id) return;
      try {
        const res = await fetch(`/api/v1/vehicle/getAll/${currentUser.id}`);
        if (!res.ok) throw new Error("Failed to fetch ambulances");
        const data = await res.json();
        // Expecting data to be an array of { id, status }
        setAmbulances(data);
        if (data.length > 0) setSelectedVehicle(data[0].id);
      } catch (err) {
        setAmbulances([]);
      }
    };
    if (isAuthenticated && currentUser?.id) {
      fetchAmbulances();
    }
  }, [isAuthenticated, currentUser]);


  useEffect(() => {
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }
  }, [isAuthenticated, router]);

  if (!isAuthenticated) {
    return null;
  }



  // Find the selected ambulance object and map to LiveRoute type
  const selectedAmbulance = mapToLiveRouteAmbulance(ambulances.find(a => a.id === selectedVehicle));

  return (
    <div className="min-h-screen bg-white dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 flex flex-col">
      {/* Header - Full Width */}
      <AppHeader />

      {/* Content Area: Sidebar + Main Content */}
      <div className="flex flex-1 min-h-0">
        {/* Sidebar: LiveRoute */}
        <aside className="hidden md:flex flex-shrink-0 w-80 border-r border-slate-200 bg-gradient-to-b from-slate-50 to-slate-100">
          <LiveRoute vehicleId={selectedVehicle} ambulance={selectedAmbulance} />
        </aside>

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* SearchFilters Bar */}
          <SearchFilters
            selectedVehicle={selectedVehicle}
            setSelectedVehicle={setSelectedVehicle}
            dateFilter={dateFilter}
            setDateFilter={setDateFilter}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            ambulances={ambulances}
          />

          {/* Add your main dashboard content here below the filters */}
        </div>
      </div>
    </div>
  );
}
