"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest, apiRequestWithBase, POLYLINE_API_BASE_URL } from "@/lib/api";
import { AppHeader } from "@/components/AppHeader";
import { SearchFilters } from "./SearchFilters";
import { LiveRoute } from "../../components/LiveRoute";
import { DashboardMap } from "./DashboardMap";
import { PastReports } from "./PastReports";
import { Hospital } from "@/types/hospital";
import { useLiveVehicleUpdates } from "@/lib/mqtt/useLiveVehicleUpdates";
import { MqttEvent } from "@/types/mqtt";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

// Extend AmbulanceData to match LiveRoute expectations if needed
type LiveRouteStatus = "en-route" | "at-scene" | "offline" | "standby";
interface AmbulanceData {
  id: string;
  status: string; // from backend, can be any string
  eta?: string;
  distance?: string;
  location?: string;
  vehicleId?: number;
  vehicleNo?: string;
  vehicleType?: string;
  isActive?: number;
}

interface OriginMarker {
  lat: number;
  lng: number;
  label?: string;
  vehicleKey?: string;
  kind?: "origin" | "target";
}

interface RoutePath {
  origin: { lat: number; lng: number };
  target: { lat: number; lng: number };
  vehicleKey?: string;
  encodedPolyline?: string;
}

interface SessionInfo {
  vehicleKey: string;
  vehicleId?: number;
  originLocation?: string;
  targetLocation?: string;
  distance?: number;
  duration?: string;
  startTime?: string;
  emergencyId?: string;
  sessionId?: string;
  polyline?: string;
}

interface PastReportItem {
  missionId: string;
  incidentId: string;
  vehicleId: string;
  date: string;
  startTime: string;
  endTime: string;
  totalTime: string;
  distance: string;
  hospital: string;
}

interface ControllerItem {
  controllerId: string;
  cId: string;
  desc?: string;
  alarm: number;
  x: string;
  y: string;
  isactive: number;
}

interface LiveController {
  id: string;
  location: string;
  status: "green" | "pending" | "inactive";
  distance: string;
  eta: string;
  lat?: number;
  lng?: number;
}

// Type for LiveRoute
type LiveRouteAmbulance = Omit<AmbulanceData, 'status'> & { status: LiveRouteStatus };

interface LiveVehicleLocation {
  lat: number;
  lng: number;
  bearing?: number; // degrees from north
}

interface LiveNavigationInfo {
  originLabel?: string;
  targetLabel?: string;
}

interface PolylineCoordinate {
  latitude: number;
  longitude: number;
}

function coordinateLabel(point?: { lat: number; lng: number }): string | undefined {
  if (!point) return undefined;
  if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return undefined;
  return `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`;
}

function decodePolylineToCoordinates(encodedPolyline?: string): PolylineCoordinate[] {
  if (!encodedPolyline) return [];

  const coordinates: PolylineCoordinate[] = [];
  let index = 0;
  let latitude = 0;
  let longitude = 0;

  while (index < encodedPolyline.length) {
    let result = 0;
    let shift = 0;
    let byte: number;

    do {
      byte = encodedPolyline.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encodedPolyline.length + 1);

    const deltaLatitude = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    latitude += deltaLatitude;

    result = 0;
    shift = 0;

    do {
      byte = encodedPolyline.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encodedPolyline.length + 1);

    const deltaLongitude = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    longitude += deltaLongitude;

    coordinates.push({
      latitude: latitude / 1e5,
      longitude: longitude / 1e5,
    });
  }

  return coordinates.filter(
    (coordinate) => Number.isFinite(coordinate.latitude) && Number.isFinite(coordinate.longitude)
  );
}

function mapMqttEventToControllerStatus(event: MqttEvent): LiveController["status"] {
  switch (event) {
    case "PASS":
    case "COMPLETED":
      return "green";
    case "ARRIVING":
    case "MOVING":
      return "pending";
    default:
      return "inactive";
  }
}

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
  const ignoreVehicleFilter = false;

  // SearchFilters state
  const [ambulances, setAmbulances] = useState<AmbulanceData[]>([]);
  const [selectedVehicle, setSelectedVehicle] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [showPastReports, setShowPastReports] = useState(false);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [originMarkers, setOriginMarkers] = useState<OriginMarker[]>([]);
  const [routes, setRoutes] = useState<RoutePath[]>([]);
  const [sessionVehicleIds, setSessionVehicleIds] = useState<Set<string>>(new Set());
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [pastReports, setPastReports] = useState<PastReportItem[]>([]);
  const [controllers, setControllers] = useState<LiveController[]>([]);
  const [liveVehicleLocation, setLiveVehicleLocation] = useState<LiveVehicleLocation | undefined>(undefined);
  const [liveNavigation, setLiveNavigation] = useState<LiveNavigationInfo | null>(null);
  const [showError, setShowError] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const lastPublishedPolylineRef = useRef<string | null>(null);

  // Handle errors with user-friendly message
  const handleError = (error: unknown) => {
    console.error("Dashboard error:", error);
    setErrorMessage("Something went wrong. Please contact the admin for assistance.");
    setShowError(true);
  };

  const assignedHospitalId = useMemo(() => {
    const normalizedHospitalId = Number(currentUser?.hospital_id);
    return Number.isFinite(normalizedHospitalId) ? normalizedHospitalId : undefined;
  }, [currentUser?.hospital_id]);

  const { latestMessage, error: mqttError, isConfigured: isMqttConfigured } = useLiveVehicleUpdates({
    hospitalId: assignedHospitalId,
    vehicleId: selectedVehicle || undefined,
  });

  // Fetch active vehicles for the logged-in user's hospitals
  useEffect(() => {
    const fetchVehicles = async () => {
      try {
        if (!currentUser?.id) {
          setAmbulances([]);
          return;
        }

        if (assignedHospitalId === undefined) {
          setAmbulances([]);
          setSelectedVehicle("");
          return;
        }

        const response = await apiRequest<any[]>(`/vehicle/getAll/${currentUser.id}`, {
          method: "GET",
        });

        let vehicles: any[] = Array.isArray(response) ? response : [];
        vehicles = vehicles.filter((vehicle) => {
          const vehicleHospitalId = Number(vehicle.hospitalId ?? vehicle.hospital_id);
          return Number.isFinite(vehicleHospitalId) && vehicleHospitalId === assignedHospitalId;
        });
        const uniqueById = new Map<string, any>();
        vehicles.forEach((vehicle) => {
          const id = vehicle.vehicleId ?? vehicle.id;
          if (id === undefined || id === null) return;
          const key = String(id).trim();
          if (!key) return;
          if (!uniqueById.has(key)) {
            uniqueById.set(key, vehicle);
          }
        });

        const mappedData = Array.from(uniqueById.values())
          .filter((vehicle) => Number(vehicle.isActive ?? vehicle.isactive ?? vehicle.active ?? 0) === 1)
          .map((vehicle) => {
            const vehicleKey = String(vehicle.vehicleId ?? vehicle.id ?? "").trim();
            return {
              id: vehicleKey,
              status: "standby",
              vehicleId: Number.isFinite(Number(vehicle.vehicleId ?? vehicle.id))
                ? Number(vehicle.vehicleId ?? vehicle.id)
                : undefined,
              vehicleNo: vehicle.vehicleNo,
              vehicleType: vehicle.vehicleType,
              isActive: Number(vehicle.isActive ?? vehicle.isactive ?? vehicle.active ?? 0),
            } as AmbulanceData;
          });

        setAmbulances(mappedData);
        if (mappedData.length > 0) {
          const stillExists = mappedData.some((vehicle) => vehicle.id === selectedVehicle);
          if (selectedVehicle && !stillExists) setSelectedVehicle(mappedData[0].id);
        } else {
          setSelectedVehicle("");
        }
      } catch (err) {
        handleError(err);
        setAmbulances([]);
        setSelectedVehicle("");
      }
    };
    if (isAuthenticated && currentUser?.id) {
      fetchVehicles();
    }
  }, [isAuthenticated, currentUser, assignedHospitalId]);

  // Fetch active hospitals for the map markers
  useEffect(() => {
    const fetchHospitals = async () => {
      if (!currentUser?.id) return;
      try {
        const data = await apiRequest<Hospital[]>(`/hospital/getAllActive/${currentUser.id}`, {
          method: "GET",
        });
        const activeHospitals = Array.isArray(data) ? data : [];
        const filteredHospitals = assignedHospitalId === undefined
          ? []
          : activeHospitals.filter((h) => Number(h.hospitalId) === assignedHospitalId);
        setHospitals(filteredHospitals);
      } catch (err) {
        handleError(err);
        setHospitals([]);
      }
    };
    if (isAuthenticated && currentUser?.id) {
      fetchHospitals();
    }
  }, [isAuthenticated, currentUser, assignedHospitalId]);


  const selectedVehicleId = useMemo(() => {
    return selectedVehicle ? selectedVehicle : undefined;
  }, [selectedVehicle]);

  const filteredOriginMarkers = useMemo(() => {
    if (ignoreVehicleFilter) return originMarkers;
    if (!selectedVehicleId) return [];
    return originMarkers.filter((marker) => marker.vehicleKey === selectedVehicleId);
  }, [ignoreVehicleFilter, originMarkers, selectedVehicleId]);

  const filteredRoutes = useMemo(() => {
    if (ignoreVehicleFilter) return routes;
    if (!selectedVehicleId) return [];
    return routes.filter((route) => route.vehicleKey === selectedVehicleId);
  }, [ignoreVehicleFilter, routes, selectedVehicleId]);

  // Fetch emergency sessions (origin markers)
  useEffect(() => {
    const fetchEmergencySessions = async () => {
      if (!currentUser?.id) return;
      try {
        const data = await apiRequest<any[]>(`/emergency-session/getAllActiveEmergencySessions/${currentUser.id}`, {
          method: "GET",
        });
        const activeSessions = Array.isArray(data) ? data : [];
        const vehiclesWithSessions = new Set<string>();
        if (activeSessions.length > 0) {
          activeSessions.forEach((session) => {
            const vehicleKey = String(session.vehicleId ?? "").trim();
            if (vehicleKey) vehiclesWithSessions.add(vehicleKey);
          });
        }
        setSessionVehicleIds(vehiclesWithSessions);

        const filteredSessions = ignoreVehicleFilter
          ? activeSessions
          : activeSessions.filter((session) => {
              const sessionVehicleId = String(session.vehicleId ?? "").trim();
              if (!selectedVehicleId) return false;
              return sessionVehicleId === selectedVehicleId;
            });

        const formatDate = (value?: string) => {
          if (!value) return new Date().toISOString().slice(0, 10);
          const isoMatch = value.match(/^\d{4}-\d{2}-\d{2}/);
          if (isoMatch) return isoMatch[0];
          const parsed = new Date(value);
          if (!Number.isNaN(parsed.getTime())) {
            return parsed.toISOString().slice(0, 10);
          }
          return new Date().toISOString().slice(0, 10);
        };

        const minutesToTimeString = (minutes: number): string => {
          const mins = Math.floor(minutes);
          const secs = Math.round((minutes - mins) * 60);
          return `${mins}:${secs.toString().padStart(2, "0")}`;
        };

        const formatTime = (value?: string) => {
          if (!value) return "";
          const hhmmss = value.match(/\b\d{2}:\d{2}:\d{2}\b/);
          if (hhmmss) return hhmmss[0].slice(0, 5);
          const parsed = new Date(value);
          if (!Number.isNaN(parsed.getTime())) {
            return parsed.toTimeString().slice(0, 5);
          }
          return value;
        };

        const parseDurationToMinutes = (value?: string) => {
          if (!value) return 0;
          const match = value.match(/(\d+(?:\.\d+)?)/);
          if (!match) return 0;
          return Number(match[1]);
        };

        const markers: OriginMarker[] = filteredSessions
          ? filteredSessions
              .flatMap((session) => {
                const vehicleKey = String(session.vehicleId ?? "").trim() || undefined;
                const originLat = Number(session.originLatitude);
                const originLng = Number(session.originLongitude);
                const targetLat = Number(session.targetLatitude);
                const targetLng = Number(session.targetLongitude);
                const items: OriginMarker[] = [];

                if (Number.isFinite(originLat) && Number.isFinite(originLng)) {
                  items.push({
                    lat: originLat,
                    lng: originLng,
                    vehicleKey,
                    label: session.originLocation || "Origin Location",
                    kind: "origin",
                  });
                }

                if (Number.isFinite(targetLat) && Number.isFinite(targetLng)) {
                  items.push({
                    lat: targetLat,
                    lng: targetLng,
                    vehicleKey,
                    label: session.targetLocation || "Target Location",
                    kind: "target",
                  });
                }

                return items;
              })
          : [];

        const mappedRoutes: RoutePath[] = filteredSessions
          ? filteredSessions
              .map((session) => {
                const originLat = Number(session.originLatitude);
                const originLng = Number(session.originLongitude);
                const targetLat = Number(session.targetLatitude);
                const targetLng = Number(session.targetLongitude);
                const vehicleKey = String(session.vehicleId ?? "").trim();

                if (
                  !Number.isFinite(originLat) ||
                  !Number.isFinite(originLng) ||
                  !Number.isFinite(targetLat) ||
                  !Number.isFinite(targetLng)
                ) {
                  return null;
                }

                return {
                  origin: { lat: originLat, lng: originLng },
                  target: { lat: targetLat, lng: targetLng },
                  vehicleKey: vehicleKey || undefined,
                  encodedPolyline: session.polyline || undefined,
                } as RoutePath;
              })
              .filter(Boolean) as RoutePath[]
          : [];

        setOriginMarkers(markers);
        setRoutes(mappedRoutes);

        const sessionInfo: SessionInfo[] = filteredSessions
          ? filteredSessions
              .map((session) => {
                const vehicleKey = String(session.vehicleId ?? "").trim();
                if (!vehicleKey) return null;
                const emergencyId = String(session.emergencyId ?? session.sessionId ?? session.id ?? "").trim();
                return {
                  vehicleKey,
                  vehicleId: Number.isFinite(Number(session.vehicleId)) ? Number(session.vehicleId) : undefined,
                  originLocation: session.originLocation || undefined,
                  targetLocation: session.targetLocation || undefined,
                  distance: Number(session.distance),
                  duration: session.duration || undefined,
                  startTime: formatTime(session.startTime ?? session.start_time),
                  emergencyId: emergencyId || undefined,
                  sessionId: String(session.sessionId ?? session.emergencyId ?? session.id ?? ""),
                  polyline: session.polyline || undefined,
                } as SessionInfo;
              })
              .filter(Boolean) as SessionInfo[]
          : [];

        setSessions(sessionInfo);

        const reports: PastReportItem[] = filteredSessions
          ? filteredSessions
              .map((session) => {
                const vehicleKey = String(session.vehicleId ?? "").trim();
                const durationMinutes = parseDurationToMinutes(session.duration);
                if (!vehicleKey) return null;
                const distance = Number(session.distance);
                return {
                  missionId: String(session.sessionId ?? session.emergencyId ?? session.id ?? "-"),
                  incidentId: "-",
                  vehicleId: vehicleKey,
                  date: formatDate(session.date),
                  startTime: session.startTime ?? "-",
                  endTime: session.endTime ?? "-",
                  totalTime: minutesToTimeString(durationMinutes),
                  distance: Number.isFinite(distance) ? `${distance.toFixed(1)} km` : "0.0 km",
                  hospital: session.targetLocation || "-",
                } as PastReportItem;
              })
              .filter(Boolean) as PastReportItem[]
          : [];

        setPastReports(reports);

      } catch (err) {
        handleError(err);
        setOriginMarkers([]);
        setRoutes([]);
        setSessionVehicleIds(new Set());
        setSessions([]);
        setPastReports([]);
        setControllers([]);
      }
    };

    if (isAuthenticated && currentUser?.id) {
      fetchEmergencySessions();
    }
  }, [isAuthenticated, currentUser, selectedVehicleId, ignoreVehicleFilter]);

  useEffect(() => {
    if (sessionVehicleIds.size === 0) {
      setAmbulances((prev) =>
        prev.map((vehicle) => ({
          ...vehicle,
          status: vehicle.isActive === 1 ? "standby" : "offline",
        }))
      );
      return;
    }

    setAmbulances((prev) =>
      prev.map((vehicle) => {
        const vehicleKey = String(vehicle.id ?? "").trim();
        return {
          ...vehicle,
          status: vehicleKey && sessionVehicleIds.has(vehicleKey)
            ? "en-route"
            : vehicle.isActive === 1
              ? "standby"
              : "offline",
        };
      })
    );
  }, [sessionVehicleIds]);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }
  }, [isAuthenticated, router]);

  const selectedSession = useMemo(() => {
    if (ignoreVehicleFilter) return sessions[0];
    if (!selectedVehicleId) return undefined;
    return sessions.find((session) => {
      if (!selectedVehicleId) return true;
      return session.vehicleKey === selectedVehicleId;
    });
  }, [ignoreVehicleFilter, sessions, selectedVehicleId]);

  useEffect(() => {
    setLiveVehicleLocation(undefined);
    setLiveNavigation(null);
  }, [selectedSession?.sessionId]);

  useEffect(() => {
    if (!isMqttConfigured) {
      console.info("MQTT is not configured yet. Select a vehicle and set NEXT_PUBLIC_MQTT_BROKER_URL / NEXT_PUBLIC_MQTT_TOPIC_PREFIX to enable live updates.");
    }
  }, [isMqttConfigured]);

  useEffect(() => {
    if (!mqttError) return;
    console.error(mqttError);
  }, [mqttError]);

  useEffect(() => {
    if (!latestMessage) return;

    if (
      latestMessage.location &&
      Number.isFinite(latestMessage.location.lat) &&
      Number.isFinite(latestMessage.location.lng)
    ) {
      setLiveVehicleLocation({
        lat: latestMessage.location.lat,
        lng: latestMessage.location.lng,
        bearing: latestMessage.bearing ? Number(latestMessage.bearing) : undefined,
      });
    }

    const selectedSessionId = selectedSession?.sessionId ? String(selectedSession.sessionId) : undefined;
    const messageSessionId = latestMessage.session_id ? String(latestMessage.session_id) : undefined;
    if (selectedSessionId && messageSessionId && selectedSessionId !== messageSessionId) {
      return;
    }

    setLiveNavigation({
      originLabel: coordinateLabel(latestMessage.navigation?.origin),
      targetLabel: coordinateLabel(latestMessage.navigation?.target),
    });

    const controllerId = String(latestMessage.controller_id ?? "").trim();
    if (!controllerId) return;

    const nextStatus = mapMqttEventToControllerStatus(latestMessage.event);
    setControllers((prev) => {
      const existing = prev.find((controller) => controller.id === controllerId);
      if (!existing) {
        return [
          ...prev,
          {
            id: controllerId,
            location: controllerId,
            status: nextStatus,
            distance: latestMessage.navigation?.distance || "-",
            eta: latestMessage.navigation?.eta || "-",
          },
        ];
      }

      return prev.map((controller) =>
        controller.id === controllerId
          ? {
              ...controller,
              status: nextStatus,
              distance: latestMessage.navigation?.distance || controller.distance,
              eta: latestMessage.navigation?.eta || controller.eta,
            }
          : controller
      );
    });
  }, [latestMessage, selectedSession?.sessionId]);

  useEffect(() => {
    const fetchControllers = async () => {
      const emergencyId = selectedSession?.emergencyId;
      const issuedBy = currentUser?.id;
      if (!emergencyId || !issuedBy) {
        setControllers([]);
        return;
      }

      try {
        const data = await apiRequest<ControllerItem[]>(
          `/emergency-session/active-controllers/${emergencyId}/${issuedBy}`,
          { method: "GET" }
        );

        const mapped = Array.isArray(data)
          ? data.map((controller) => {
              const isActive = Number(controller.isactive ?? 0) === 1;
              const isAlarm = Number(controller.alarm ?? 0) === 1;
              return {
                id: String(controller.cId ?? controller.controllerId ?? "Controller"),
                location: controller.desc || String(controller.cId ?? "Controller"),
                status: isAlarm ? "pending" : isActive ? "green" : "inactive",
                distance: "-",
                eta: "-",
                lat: Number(controller.x),
                lng: Number(controller.y),
              } as LiveController;
            })
          : [];

        setControllers(mapped);
      } catch (err) {
        handleError(err);
        setControllers([]);
      }
    };

    fetchControllers();
  }, [selectedSession?.emergencyId, currentUser?.id]);

  useEffect(() => {
    const publishPolylineForSelectedVehicle = async () => {
      if (!isAuthenticated) return;
      if (!selectedVehicleId || assignedHospitalId === undefined) return;
      if (!selectedSession?.polyline) return;

      const coordinates = decodePolylineToCoordinates(selectedSession.polyline);
      if (coordinates.length === 0) return;

      const publishKey = `${assignedHospitalId}:${selectedVehicleId}:${selectedSession.sessionId ?? ""}:${selectedSession.polyline}`;
      if (lastPublishedPolylineRef.current === publishKey) return;

      try {
        await apiRequestWithBase(
          POLYLINE_API_BASE_URL,
          `/polyline/start/publisher/${assignedHospitalId}/${selectedVehicleId}`,
          {
          method: "POST",
          body: JSON.stringify({ coordinates }),
          }
        );
        lastPublishedPolylineRef.current = publishKey;
      } catch (error) {
        handleError(error);
      }
    };

    publishPolylineForSelectedVehicle();
  }, [isAuthenticated, assignedHospitalId, selectedVehicleId, selectedSession?.sessionId, selectedSession?.polyline]);


  // Find the selected ambulance object and map to LiveRoute type
  const selectedAmbulanceBase = mapToLiveRouteAmbulance(ambulances.find(a => a.id === selectedVehicle));
  const selectedAmbulance = selectedAmbulanceBase
    ? {
        ...selectedAmbulanceBase,
        eta: selectedSession?.duration ?? selectedAmbulanceBase.eta,
        distance: (
          typeof selectedSession?.distance === "number" && Number.isFinite(selectedSession.distance)
            ? selectedSession.distance.toFixed(2)
            : selectedAmbulanceBase.distance
        ),
      }
    : undefined;

  if (!isAuthenticated) {
    return null;
  }

  // If showing past reports, render that instead
  if (showPastReports) {
    return (
      <div className="min-h-screen bg-white dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 flex flex-col">
        <AppHeader />
        <div className="flex-1 min-h-0">
          <PastReports
            vehicleId={selectedVehicle}
            onClose={() => setShowPastReports(false)}
            showHospitalFilter={currentUser?.role === "admin"}
            reports={pastReports}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen overflow-hidden bg-white dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 flex flex-col">
      {/* Header - Full Width */}
      <AppHeader />

      {/* Content Area: Sidebar + Main Content */}
      <div className="flex flex-1 min-h-0">
        {/* Sidebar: LiveRoute */}
        <aside className="hidden md:flex flex-shrink-0 w-80 border-r border-slate-200 bg-gradient-to-b from-slate-50 to-slate-100">
          <LiveRoute
            vehicleId={selectedVehicle}
            ambulance={selectedAmbulance}
            originLocation={liveNavigation?.originLabel ?? selectedSession?.originLocation}
            targetLocation={liveNavigation?.targetLabel ?? selectedSession?.targetLocation}
            departedAt={selectedSession?.startTime}
            controllers={controllers}
          />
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

          {/* Map - Main Content */}
          <div className="flex-1 min-h-0">
            <DashboardMap
              onShowPastReports={() => setShowPastReports(true)}
              hospitals={hospitals}
              originMarkers={filteredOriginMarkers}
              routes={filteredRoutes}
              controllers={controllers}
              liveVehicleLocation={liveVehicleLocation}
              routeInfo={{
                duration: selectedSession?.duration,
                distanceKm: selectedSession?.distance,
              }}
            />
          </div>
        </div>
      </div>

      {/* Error Modal */}
      <Dialog open={showError} onOpenChange={setShowError}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Oops! Something went wrong</DialogTitle>
            <DialogDescription>
              {errorMessage}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setShowError(false)} className="w-full">
              Got it
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
