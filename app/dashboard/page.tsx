"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest } from "@/lib/api";
import { AppHeader } from "@/components/AppHeader";
import { SearchFilters } from "./SearchFilters";
import { LiveRoute } from "../../components/LiveRoute";
import { DashboardMap } from "./DashboardMap";
import { PastReports } from "./PastReports";
import { Hospital } from "@/types/hospital";
import { useLiveVehicleUpdates } from "@/lib/mqtt/useLiveVehicleUpdates";
import { MqttControllerTarget, MqttEvent, MqttLiveUpdatePayload } from "@/types/mqtt";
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
  status: "green" | "arriving" | "pending" | "inactive" | "passed";
  statusLabel?: string;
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

function coordinateLabel(point?: { lat: number; lng: number }): string | undefined {
  if (!point) return undefined;
  if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return undefined;
  return `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`;
}

function mapMqttEventToControllerStatus(event: MqttEvent): LiveController["status"] {
  switch (event) {
    case "LEAVING":
    case "LEFT":
    case "PASS":
      return "passed";
    case "COMPLETED":
    case "END":
      return "green";
    case "ARRIVING":
      return "arriving";
    case "START":
    case "LIVE":
    case "MOVING":
      return "pending";
    default:
      return "inactive";
  }
}

function mapControllerStatusLabel(input?: string): LiveController["status"] {
  const normalized = String(input ?? "").trim().toUpperCase();
  switch (normalized) {
    case "LEAVING":
    case "LEFT":
    case "PASS":
    case "PASSED":
      return "passed";
    case "END":
    case "COMPLETED":
    case "GREEN":
      return "green";
    case "ARRIVING":
      return "arriving";
    case "START":
    case "MOVING":
    case "LIVE":
    case "PENDING":
    case "ACTIVATING":
      return "pending";
    default:
      return "inactive";
  }
}

function formatControllerDistance(distance?: number): string {
  if (distance === undefined || !Number.isFinite(distance)) return "-";
  return `${Math.round(distance)} m`;
}

function formatControllerEta(etaSeconds?: number): string {
  if (etaSeconds === undefined || !Number.isFinite(etaSeconds)) return "-";
  if (etaSeconds <= 0) return "0 sec";
  return `${Math.round(etaSeconds)} sec`;
}

function formatRouteEta(etaSeconds?: number): string | undefined {
  if (etaSeconds === undefined || !Number.isFinite(etaSeconds)) return undefined;
  if (etaSeconds <= 0) return "0";

  const minutes = etaSeconds / 60;
  return String(Math.max(1, Math.round(minutes)));
}

function formatRouteDistanceKm(distanceMeters?: number): string | undefined {
  if (distanceMeters === undefined || !Number.isFinite(distanceMeters)) return undefined;
  return (distanceMeters / 1000).toFixed(1);
}

function isSessionClosedEvent(event?: MqttEvent, status?: string): boolean {
  const normalizedStatus = String(status ?? "").trim().toUpperCase();
  return event === "END" || event === "COMPLETED" || normalizedStatus === "END" || normalizedStatus === "COMPLETED";
}

function toFiniteNumber(value: unknown): number | undefined {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function toPositiveFiniteNumber(value: unknown): number | undefined {
  const parsed = toFiniteNumber(value);
  return parsed !== undefined && parsed > 0 ? parsed : undefined;
}

function compareTargetsByDistanceEta(a: MqttControllerTarget, b: MqttControllerTarget): number {
  const distanceA = toFiniteNumber(a.distance ?? a.dist);
  const distanceB = toFiniteNumber(b.distance ?? b.dist);
  const etaA = toFiniteNumber(a.eta);
  const etaB = toFiniteNumber(b.eta);

  const distanceScoreA = distanceA ?? Number.POSITIVE_INFINITY;
  const distanceScoreB = distanceB ?? Number.POSITIVE_INFINITY;
  if (distanceScoreA !== distanceScoreB) return distanceScoreA - distanceScoreB;

  const etaScoreA = etaA ?? Number.POSITIVE_INFINITY;
  const etaScoreB = etaB ?? Number.POSITIVE_INFINITY;
  if (etaScoreA !== etaScoreB) return etaScoreA - etaScoreB;

  return String(a.cid).localeCompare(String(b.cid));
}

function isMessageRelevant(
  message: MqttLiveUpdatePayload | null,
  selectedSessionId?: string,
  selectedVehicleId?: string,
  assignedHospitalId?: number
) {
  if (!message) return false;

  const messageVehicleId = String(message.vehicle_id ?? "").trim();
  if (selectedVehicleId && messageVehicleId && messageVehicleId !== selectedVehicleId) {
    return false;
  }

  const messageSessionId = String(message.session_id ?? "").trim();
  const shouldCheckSession = !messageVehicleId;
  if (shouldCheckSession && selectedSessionId && messageSessionId && messageSessionId !== selectedSessionId) {
    return false;
  }

  if (assignedHospitalId !== undefined && message.hospital_id !== undefined) {
    const numericHospitalId = Number(message.hospital_id);
    if (Number.isFinite(numericHospitalId)) {
      if (numericHospitalId !== assignedHospitalId) return false;
    } else {
      const normalizedHospitalId = String(message.hospital_id).trim();
      if (normalizedHospitalId && normalizedHospitalId !== String(assignedHospitalId)) return false;
    }
  }

  return true;
}

function buildSequenceStatusFromEvent(event: MqttEvent, index: number): LiveController["status"] {
  if (event === "ARRIVING") {
    return index === 0 ? "arriving" : "inactive";
  }

  if (event === "MOVING" || event === "LIVE" || event === "START") {
    return index === 0 ? "pending" : "inactive";
  }

  if (event === "LEAVING" || event === "LEFT" || event === "PASS") {
    if (index === 0) return "passed";
    if (index === 1) return "arriving";
    return "inactive";
  }

  if (event === "COMPLETED" || event === "END") {
    return "green";
  }

  return "inactive";
}

function getCurrentTargetId(message: MqttLiveUpdatePayload): string | undefined {
  const explicit = String(message.controller_id ?? "").trim();
  if (explicit) return explicit;

  const targetWithStatus = message.targets?.find((target) => String(target.status ?? "").trim());
  if (targetWithStatus) return targetWithStatus.cid;

  return undefined;
}

function mapTargetsToControllers(
  targets: MqttControllerTarget[],
  previousControllers: LiveController[],
  message: MqttLiveUpdatePayload,
  activeControllerId?: string,
  markAbsentAsPassed = false
): LiveController[] {
  const previousById = new Map(previousControllers.map((controller) => [controller.id, controller]));
  const orderedTargets = [...targets].sort(compareTargetsByDistanceEta);
  const currentTargetId = activeControllerId || getCurrentTargetId(message);
  const incomingTargetIds = new Set(orderedTargets.map((target) => target.cid));
  const isLeavingEvent = message.event === "LEAVING";

  const updatedControllers = orderedTargets.map((target, index) => {
    const previous = previousById.get(target.cid);
    const isLeavingTarget = isLeavingEvent && index === 0;
    const statusLabel = String(target.status ?? (currentTargetId === target.cid ? message.status ?? message.event : ""))
      .trim()
      .toUpperCase();

    const sequenceStatus = buildSequenceStatusFromEvent(message.event, index);
    const fallbackStatus =
      currentTargetId === target.cid
        ? mapMqttEventToControllerStatus(message.event)
        : previous?.status ?? sequenceStatus;

    return {
      id: target.cid,
      location: previous?.location ?? target.cid,
      status: isLeavingTarget ? "passed" : statusLabel ? mapControllerStatusLabel(statusLabel) : fallbackStatus,
      statusLabel: isLeavingTarget ? "LEAVING" : statusLabel || (currentTargetId === target.cid ? message.event : undefined),
      distance: formatControllerDistance(target.distance ?? target.dist),
      eta: formatControllerEta(target.eta),
      lat: previous?.lat,
      lng: previous?.lng,
    } as LiveController;
  });

  // Keep non-target controllers visible so partial MQTT updates do not collapse the list.
  const updatedIds = new Set(updatedControllers.map((controller) => controller.id));
  const untouchedControllers = previousControllers
    .filter((controller) => !updatedIds.has(controller.id))
    .map((controller) =>
      // If this is a full-sequence update (seq topic), any controller absent from the
      // incoming list has already been passed by the ambulance — mark it as such.
      markAbsentAsPassed && controller.status !== "passed"
        ? { ...controller, status: "passed" as const, statusLabel: "LEAVING" }
        : controller
    );

  return [...updatedControllers, ...untouchedControllers];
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
  const { isAuthenticated, isInitializing, user: currentUser } = useAuth();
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

  const clearEndedSessionState = useCallback(
    (endedSessionIdRaw?: string, endedVehicleIdRaw?: string) => {
      const endedSessionId = String(endedSessionIdRaw ?? "").trim();
      const endedVehicleId = String(endedVehicleIdRaw ?? "").trim();

      if (!endedSessionId && !endedVehicleId) {
        return;
      }

      const vehicleKeysToRemove = new Set<string>();
      if (endedVehicleId) {
        vehicleKeysToRemove.add(endedVehicleId);
      }

      sessions.forEach((session) => {
        const sessionId = String(session.sessionId ?? "").trim();
        const isSameSession = endedSessionId && sessionId && sessionId === endedSessionId;
        const isSameVehicle = endedVehicleId && session.vehicleKey === endedVehicleId;

        if (isSameSession || isSameVehicle) {
          if (session.vehicleKey) {
            vehicleKeysToRemove.add(session.vehicleKey);
          }
        }
      });

      setSessions((prev) =>
        prev.filter((session) => {
          const sessionId = String(session.sessionId ?? "").trim();
          const matchesSession = endedSessionId && sessionId && sessionId === endedSessionId;
          const matchesVehicle = endedVehicleId && session.vehicleKey === endedVehicleId;
          return !(matchesSession || matchesVehicle);
        })
      );

      if (vehicleKeysToRemove.size > 0) {
        setSessionVehicleIds((prev) => {
          const next = new Set(prev);
          vehicleKeysToRemove.forEach((vehicleKey) => next.delete(vehicleKey));
          return next;
        });

        setOriginMarkers((prev) => prev.filter((marker) => !marker.vehicleKey || !vehicleKeysToRemove.has(marker.vehicleKey)));
        setRoutes((prev) => prev.filter((route) => !route.vehicleKey || !vehicleKeysToRemove.has(route.vehicleKey)));

        if (selectedVehicle && vehicleKeysToRemove.has(selectedVehicle)) {
          setSelectedVehicle("");
        }
      }

      setControllers([]);
      setLiveVehicleLocation(undefined);
      setLiveNavigation(null);
    },
    [sessions, selectedVehicle]
  );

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

  const {
    latestTelemetryMessage,
    latestEventMessage,
    latestSequenceMessage,
    error: mqttError,
    isConfigured: isMqttConfigured,
  } = useLiveVehicleUpdates({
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

      const refreshInterval = window.setInterval(() => {
        fetchEmergencySessions();
      }, 15000);

      return () => {
        window.clearInterval(refreshInterval);
      };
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
    if (isInitializing) return;
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }
  }, [isInitializing, isAuthenticated, router]);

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
    if (!latestSequenceMessage) return;

    const selectedSessionId = selectedSession?.sessionId ? String(selectedSession.sessionId) : undefined;
    if (!isMessageRelevant(latestSequenceMessage, selectedSessionId, selectedVehicleId, assignedHospitalId)) {
      return;
    }

    if (latestSequenceMessage.targets && latestSequenceMessage.targets.length > 0) {
      setControllers((prev) =>
        mapTargetsToControllers(latestSequenceMessage.targets ?? [], prev, latestSequenceMessage, undefined, true)
      );
    }
  }, [latestSequenceMessage, assignedHospitalId, selectedSession?.sessionId, selectedVehicleId]);

  useEffect(() => {
    if (!latestTelemetryMessage) return;

    const selectedSessionId = selectedSession?.sessionId ? String(selectedSession.sessionId) : undefined;
    if (!isMessageRelevant(latestTelemetryMessage, selectedSessionId, selectedVehicleId, assignedHospitalId)) {
      return;
    }

    if (isSessionClosedEvent(latestTelemetryMessage.event, latestTelemetryMessage.status)) {
      clearEndedSessionState(latestTelemetryMessage.session_id, latestTelemetryMessage.vehicle_id ?? selectedVehicleId);
      return;
    }

    if (
      latestTelemetryMessage?.location &&
      Number.isFinite(latestTelemetryMessage.location.lat) &&
      Number.isFinite(latestTelemetryMessage.location.lng)
    ) {
      setLiveVehicleLocation({
        lat: latestTelemetryMessage.location.lat,
        lng: latestTelemetryMessage.location.lng,
        bearing: typeof latestTelemetryMessage.bearing === "number" ? latestTelemetryMessage.bearing : undefined,
      });
    }

    const controllerId = String(latestTelemetryMessage?.controller_id ?? "").trim();
    if (!controllerId) return;

    const nextStatus = mapMqttEventToControllerStatus(latestTelemetryMessage.event);
    setControllers((prev) =>
      prev.map((controller) =>
        controller.id === controllerId
          ? {
              ...controller,
              status: nextStatus,
              statusLabel: latestTelemetryMessage.event,
            }
          : controller
      )
    );
  }, [latestTelemetryMessage, assignedHospitalId, selectedSession?.sessionId, selectedVehicleId, clearEndedSessionState]);

  useEffect(() => {
    if (!latestEventMessage) return;

    const selectedSessionId = selectedSession?.sessionId ? String(selectedSession.sessionId) : undefined;
    if (!isMessageRelevant(latestEventMessage, selectedSessionId, selectedVehicleId, assignedHospitalId)) {
      return;
    }

    if (isSessionClosedEvent(latestEventMessage.event, latestEventMessage.status)) {
      clearEndedSessionState(latestEventMessage.session_id, latestEventMessage.vehicle_id ?? selectedVehicleId);
      return;
    }

    const activeControllerId =
      latestTelemetryMessage &&
      isMessageRelevant(latestTelemetryMessage, selectedSessionId, selectedVehicleId, assignedHospitalId)
        ? String(latestTelemetryMessage.controller_id ?? "").trim() || undefined
        : undefined;

    setLiveNavigation({
      originLabel: latestEventMessage.origin || coordinateLabel(latestEventMessage.navigation?.origin),
      targetLabel: coordinateLabel(latestEventMessage.navigation?.target),
    });

    if (
      latestEventMessage.location &&
      Number.isFinite(latestEventMessage.location.lat) &&
      Number.isFinite(latestEventMessage.location.lng)
    ) {
      setLiveVehicleLocation((previous) => ({
        lat: latestEventMessage.location!.lat,
        lng: latestEventMessage.location!.lng,
        bearing:
          typeof latestEventMessage.bearing === "number"
            ? latestEventMessage.bearing
            : previous?.bearing,
      }));
    }

    if (latestEventMessage.targets && latestEventMessage.targets.length > 0) {
      setControllers((prev) =>
        mapTargetsToControllers(latestEventMessage.targets ?? [], prev, latestEventMessage, activeControllerId)
      );
      return;
    }

    const controllerId = String(getCurrentTargetId(latestEventMessage) ?? "").trim();
    if (!controllerId) return;

    const nextStatus = mapControllerStatusLabel(latestEventMessage.status ?? latestEventMessage.event);
    setControllers((prev) =>
      prev.map((controller) =>
        controller.id === controllerId
          ? {
              ...controller,
              status: nextStatus,
              statusLabel: String(latestEventMessage.status ?? latestEventMessage.event).toUpperCase(),
              distance: controller.distance,
              eta: controller.eta,
            }
          : controller
      )
    );
  }, [latestEventMessage, latestTelemetryMessage, assignedHospitalId, selectedSession?.sessionId, selectedVehicleId, clearEndedSessionState]);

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
                status: isAlarm ? "arriving" : "inactive",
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

  // Find the selected ambulance object and map to LiveRoute type
  const selectedAmbulanceBase = mapToLiveRouteAmbulance(ambulances.find(a => a.id === selectedVehicle));
  const selectedSessionId = selectedSession?.sessionId ? String(selectedSession.sessionId) : undefined;
  const relevantEventMessage = isMessageRelevant(latestEventMessage, selectedSessionId, selectedVehicleId, assignedHospitalId)
    ? latestEventMessage
    : null;
  const liveEtaMinutes = toPositiveFiniteNumber(relevantEventMessage?.eta);
  const liveDistanceMeters = toPositiveFiniteNumber(relevantEventMessage?.dist);
  const sessionDistanceKm =
    typeof selectedSession?.distance === "number" && Number.isFinite(selectedSession.distance)
      ? selectedSession.distance
      : undefined;

  const selectedAmbulance = selectedAmbulanceBase
    ? {
        ...selectedAmbulanceBase,
        eta:
          formatRouteEta(liveEtaMinutes) ??
          selectedSession?.duration ??
          selectedAmbulanceBase.eta,
        distance:
          formatRouteDistanceKm(liveDistanceMeters) ??
          (sessionDistanceKm !== undefined ? sessionDistanceKm.toFixed(2) : selectedAmbulanceBase.distance),
      }
    : undefined;

  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
          <span className="text-sm text-slate-500">Loading dashboard…</span>
        </div>
      </div>
    );
  }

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
            originLocation={selectedSession?.originLocation ?? liveNavigation?.originLabel}
            targetLocation={selectedSession?.targetLocation ?? liveNavigation?.targetLabel}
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
                duration: formatRouteEta(liveEtaMinutes) ?? selectedSession?.duration,
                distanceKm:
                  liveDistanceMeters !== undefined
                    ? liveDistanceMeters / 1000
                    : sessionDistanceKm,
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
