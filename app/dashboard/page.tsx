"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import Image from "next/image";
import Logo from '../public/images/itmax-life-icon.png';
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { LogOut, User as UserIcon, Settings } from "lucide-react";

import { SearchFilters } from "./SearchFilters";
import { LiveRoute } from "../../figma-design/components/LiveRoute";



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
  const { isAuthenticated, user: currentUser, logout } = useAuth();
  const [navState, setNavState] = useState(false);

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
    document.onclick = (e) => {
      const target = e.target as HTMLElement;
      if (!target.closest(".menu-btn")) setNavState(false);
    };
  }, [isAuthenticated, router]);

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

  if (!isAuthenticated) {
    return null;
  }



  // Find the selected ambulance object and map to LiveRoute type
  const selectedAmbulance = mapToLiveRouteAmbulance(ambulances.find(a => a.id === selectedVehicle));

  return (
    <div className="min-h-screen bg-white dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 flex">
      {/* Sidebar: LiveRoute */}
      <aside className="hidden md:flex flex-shrink-0 w-80 border-r border-slate-200 bg-gradient-to-b from-slate-50 to-slate-100">
        <LiveRoute vehicleId={selectedVehicle} ambulance={selectedAmbulance} />
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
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
  );
}
