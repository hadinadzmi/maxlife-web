"use client";

import { useEffect, useRef, useState } from "react";
import { Hospital } from "@/types/hospital";

interface OriginMarker {
  lat: number;
  lng: number;
  label?: string;
  kind?: "origin" | "target";
}

interface RoutePath {
  origin: { lat: number; lng: number };
  target: { lat: number; lng: number };
  encodedPolyline?: string;
}

interface RouteInfo {
  distanceKm?: number;
  duration?: string;
}

interface ControllerMarker {
  id: string;
  location: string;
  status: "green" | "arriving" | "pending" | "inactive" | "passed";
  statusLabel?: string;
  distance: string;
  eta: string;
  lat?: number;
  lng?: number;
}

interface LiveVehicleLocation {
  lat: number;
  lng: number;
  bearing?: number;
}

// Light theme map styles
const lightMapStyles = [
  { elementType: "geometry", stylers: [{ color: "#f5f5f5" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#ffffff" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#616161" }] },
  {
    featureType: "administrative.locality",
    elementType: "labels.text.fill",
    stylers: [{ color: "#424242" }]
  },
  {
    featureType: "poi",
    elementType: "labels.text.fill",
    stylers: [{ color: "#757575" }]
  },
  {
    featureType: "poi.park",
    elementType: "geometry",
    stylers: [{ color: "#e5f3e5" }]
  },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#ffffff" }]
  },
  {
    featureType: "road.highway",
    elementType: "geometry",
    stylers: [{ color: "#fef8e1" }]
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#c9e6f5" }]
  },
  {
    featureType: "poi",
    elementType: "labels",
    stylers: [{ visibility: "off" }],
  },
  {
    featureType: "transit",
    stylers: [{ visibility: "off" }],
  },
  {
    featureType: "road",
    elementType: "labels.icon",
    stylers: [{ visibility: "off" }],
  }
];

// Custom marker wrapper interface
interface CustomMarker {
  marker: google.maps.Marker;
  pulseElement?: HTMLElement;
}

// rotate angle (degrees) must be relative to north and within 0‑360
function shortestAngleDiff(from: number, to: number) {
  // normalize between -180..180
  let diff = ((to - from + 540) % 360) - 180;
  return diff;
}

function easeOutQuad(t: number) {
  return t * (2 - t);
}

const hospitalSvg = `
  <svg width="40" height="40" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
    <rect x="5" y="10" width="30" height="25" rx="2" fill="#ffffff" stroke="#16a34a" stroke-width="2"/>
    <rect x="12" y="5" width="16" height="5" rx="1" fill="#16a34a" />
    <rect x="17" y="28" width="6" height="7" fill="#334155" />
    <rect x="9" y="15" width="4" height="4" rx="0.5" fill="#94a3b8" />
    <rect x="27" y="15" width="4" height="4" rx="0.5" fill="#94a3b8" />
    <rect x="9" y="22" width="4" height="4" rx="0.5" fill="#94a3b8" />
    <rect x="27" y="22" width="4" height="4" rx="0.5" fill="#94a3b8" />
    <rect x="16" y="15" width="8" height="10" rx="1" fill="#16a34a" />
    <path d="M18 18 v4 M22 18 v4 M18 20 h4" stroke="white" stroke-width="1.5" fill="none" />
  </svg>
`;

export function DashboardMap({
  onShowPastReports,
  hospitals = [],
  originMarkers = [],
  routes = [],
  controllers = [],
  liveVehicleLocation,
  routeInfo,
}: {
  onShowPastReports?: () => void;
  hospitals?: Hospital[];
  originMarkers?: OriginMarker[];
  routes?: RoutePath[];
  controllers?: ControllerMarker[];
  liveVehicleLocation?: LiveVehicleLocation;
  routeInfo?: RouteInfo;
}) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const markersRef = useRef<CustomMarker[]>([]);
  const originMarkersRef = useRef<google.maps.Marker[]>([]);
  const routePolylinesRef = useRef<google.maps.Polyline[]>([]);
  const controllerMarkersRef = useRef<google.maps.Marker[]>([]);
  const liveVehicleMarkerRef = useRef<google.maps.Marker | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const animationStateRef = useRef<{
    startLat: number;
    startLng: number;
    startBearing: number;
    targetLat: number;
    targetLng: number;
    targetBearing: number;
    startTime: number;
    duration: number;
    currentBearing?: number;
  } | null>(null);

  const createAmbulanceIcon = (bearing: number) => {
    const svg = `
      <svg width="40" height="80" viewBox="0 0 40 80" xmlns="http://www.w3.org/2000/svg">
        <g transform="rotate(${bearing} 20 40)">
          <rect x="4" y="6" width="32" height="70" rx="6" fill="rgba(0,0,0,0.2)" />
          <rect x="5" y="5" width="30" height="65" rx="4" fill="#ffffff" stroke="#cbd5e1" stroke-width="1"/>
          <path d="M8 20 L32 20 L30 12 L10 12 Z" fill="#334155" />
          <rect x="8" y="22" width="11" height="4" fill="#ef4444" />
          <rect x="21" y="22" width="11" height="4" fill="#2563eb" />
          <g transform="translate(15, 35) scale(0.5)">
             <rect x="8" y="0" width="4" height="20" fill="#ef4444" />
             <rect x="0" y="8" width="20" height="4" fill="#ef4444" />
          </g>
        </g>
      </svg>
    `;
    return {
      url: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`,
      scaledSize: new google.maps.Size(90, 90),
      anchor: new google.maps.Point(45, 45),
    };
  };

  const createCheckpointIcon = (status: ControllerMarker["status"]) => {
    // Passed: all lights grey (ambulance already went through)
    if (status === "passed") {
      const grey = "#94a3b8";
      return {
        url: `data:image/svg+xml;utf8,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="34" viewBox="0 0 22 34">
            <rect x="1" y="1" width="20" height="32" rx="4" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.5"/>
            <circle cx="11" cy="9" r="4" fill="${grey}"/>
            <circle cx="11" cy="17" r="4" fill="${grey}"/>
            <circle cx="11" cy="25" r="4" fill="${grey}"/>
          </svg>`
        )}`,
        scaledSize: new google.maps.Size(22, 34),
        anchor: new google.maps.Point(11, 34),
      };
    }

    const red = "#fca5a5";
    // arriving: bright orange amber; pending (activating): standard amber; else dim
    const amber =
      status === "arriving" ? "#f97316"
      : status === "pending" ? "#f59e0b"
      : "#fde68a";
    const green = status === "green" ? "#22c55e" : "#bbf7d0";

    return {
      url: `data:image/svg+xml;utf8,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="34" viewBox="0 0 22 34">
          <rect x="1" y="1" width="20" height="32" rx="4" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.5"/>
          <circle cx="11" cy="9" r="4" fill="${red}"/>
          <circle cx="11" cy="17" r="4" fill="${amber}"/>
          <circle cx="11" cy="25" r="4" fill="${green}"/>
        </svg>`
      )}`,
      scaledSize: new google.maps.Size(22, 34),
      anchor: new google.maps.Point(11, 34),
    };
  };

  const splitPathAtVehicle = (
    path: google.maps.LatLng[] | google.maps.LatLngLiteral[],
    vehicle?: LiveVehicleLocation
  ) => {
    if (!vehicle || path.length < 2) {
      return {
        completedPath: [] as google.maps.LatLng[] | google.maps.LatLngLiteral[],
        remainingPath: path,
      };
    }

    const vehiclePoint = { lat: Number(vehicle.lat), lng: Number(vehicle.lng) };
    if (!Number.isFinite(vehiclePoint.lat) || !Number.isFinite(vehiclePoint.lng)) {
      return {
        completedPath: [] as google.maps.LatLng[] | google.maps.LatLngLiteral[],
        remainingPath: path,
      };
    }

    const points = path.map((point) => ({
      lat: typeof point.lat === "function" ? point.lat() : point.lat,
      lng: typeof point.lng === "function" ? point.lng() : point.lng,
    }));

    let nearestIndex = 0;
    let nearestDistance = Number.POSITIVE_INFINITY;

    points.forEach((point, index) => {
      const latDiff = point.lat - vehiclePoint.lat;
      const lngDiff = point.lng - vehiclePoint.lng;
      const distance = latDiff * latDiff + lngDiff * lngDiff;
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestIndex = index;
      }
    });

    const completedPath = [...points.slice(0, nearestIndex + 1), vehiclePoint];
    const remainingTail = points.slice(nearestIndex + 1);
    const remainingPath = [vehiclePoint, ...remainingTail];

    return { completedPath, remainingPath };
  };

  // Initialize map
  useEffect(() => {
    if (!mapRef.current || !window.google || mapInstanceRef.current) return;

    const defaultCenter = { lat: 3.1502, lng: 101.7077 }; // Kuala Lumpur
    const map = new google.maps.Map(mapRef.current, {
      center: defaultCenter,
      zoom: 13,
      styles: lightMapStyles,
      disableDefaultUI: true,
      zoomControl: false,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      scaleControl: false,
      rotateControl: false,
      panControl: false,
    });

    mapInstanceRef.current = map;
    setIsMapLoaded(true);
  }, []);

  // Add hospital markers
  useEffect(() => {
    if (!mapInstanceRef.current || !window.google || !isMapLoaded) return;

    // Clear existing markers
    markersRef.current.forEach(({ marker, pulseElement }) => {
      marker.setMap(null);
      if (pulseElement && pulseElement.parentNode) {
        pulseElement.parentNode.removeChild(pulseElement);
      }
    });
    markersRef.current = [];

    // Add new markers for each hospital
    hospitals.forEach((hospital) => {
      const lat = Number(hospital.latitude);
      const lng = Number(hospital.longitude);

      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return;
      }

      // Create pulsing effect overlay
      const overlay = new google.maps.OverlayView();
      overlay.onAdd = function () {
        const div = document.createElement('div');
        div.style.position = 'absolute';
        div.style.width = '40px';
        div.style.height = '40px';
        div.style.marginLeft = '-20px';
        div.style.marginTop = '-20px';
        div.innerHTML = `
          <style>
            @keyframes pulse-ring {
              0% {
                transform: scale(0.5);
                opacity: 1;
              }
              100% {
                transform: scale(2);
                opacity: 0;
              }
            }
            .hospital-pulse {
              position: absolute;
              width: 100%;
              height: 100%;
              border-radius: 50%;
              background-color: rgba(22, 163, 74, 0.4);
              animation: pulse-ring 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
            }
          </style>
          <div class="hospital-pulse"></div>
        `;

        const panes = this.getPanes();
        panes!.overlayLayer.appendChild(div);

        overlay.draw = function () {
          const projection = this.getProjection();
          const position = projection.fromLatLngToDivPixel(new google.maps.LatLng(lat, lng));
          if (position) {
            div.style.left = position.x + 'px';
            div.style.top = position.y + 'px';
          }
        };
      };
      overlay.setMap(mapInstanceRef.current);

      // Create the main marker
      const marker = new google.maps.Marker({
        position: { lat, lng },
        map: mapInstanceRef.current,
        title: hospital.hospitalName,
        icon: {
          url: `data:image/svg+xml;utf8,${encodeURIComponent(hospitalSvg)}`,
          scaledSize: new google.maps.Size(32, 32),
          anchor: new google.maps.Point(16, 32), // Anchored at bottom center
        },
        zIndex: 1000,
      });

      // Add info window
      const infoWindow = new google.maps.InfoWindow({
        content: `<div class="p-2"><strong>${hospital.hospitalName}</strong><br/><span class="text-sm">Status: ${hospital.isActive === 1 ? "Active" : "Inactive"}</span></div>`,
      });

      marker.addListener("click", () => {
        infoWindow.open(mapInstanceRef.current, marker);
      });

      markersRef.current.push({ marker, pulseElement: undefined });
    });
  }, [hospitals, isMapLoaded]);

  // Add origin location markers
  useEffect(() => {
    if (!mapInstanceRef.current || !window.google || !isMapLoaded) return;

    originMarkersRef.current.forEach(marker => marker.setMap(null));
    originMarkersRef.current = [];

    originMarkers.forEach((origin) => {
      if (!Number.isFinite(origin.lat) || !Number.isFinite(origin.lng)) return;

      // Use Blue for Target, Pink/Magenta for Origin
      const fillColor = origin.kind === "target" ? "#2563eb" : "#db2777";
      const titleFallback = origin.kind === "target" ? "Target Location" : "Origin Location";

      const marker = new google.maps.Marker({
        position: { lat: origin.lat, lng: origin.lng },
        map: mapInstanceRef.current,
        title: origin.label || titleFallback,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 8, // Slightly larger for visibility
          fillColor,
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 2,
        },
        zIndex: 950, // Higher than polylines
      });

      if (origin.label) {
        const infoWindow = new google.maps.InfoWindow({
          content: `<div class="p-2"><strong>${origin.label}</strong></div>`,
        });
        marker.addListener("click", () => {
          infoWindow.open(mapInstanceRef.current, marker);
        });
      }

      originMarkersRef.current.push(marker);
    });
  }, [originMarkers, isMapLoaded]);

  // Add route polylines (origin to target)
  useEffect(() => {
    if (!mapInstanceRef.current || !window.google || !isMapLoaded) return;

    routePolylinesRef.current.forEach((polyline) => polyline.setMap(null));
    routePolylinesRef.current = [];

    routes.forEach((route) => {
      const hasOriginTarget =
        Number.isFinite(route.origin.lat) &&
        Number.isFinite(route.origin.lng) &&
        Number.isFinite(route.target.lat) &&
        Number.isFinite(route.target.lng);

      if (!hasOriginTarget && !route.encodedPolyline) {
        return;
      }

      let path: google.maps.LatLngLiteral[] | google.maps.LatLng[] = [];
      if (route.encodedPolyline && window.google?.maps?.geometry?.encoding) {
        path = google.maps.geometry.encoding.decodePath(route.encodedPolyline);
      } else if (hasOriginTarget) {
        path = [route.origin, route.target];
      } else {
        return;
      }

      const { completedPath, remainingPath } = splitPathAtVehicle(path, liveVehicleLocation);

      if (completedPath.length > 1) {
        const completedPolyline = new google.maps.Polyline({
          path: completedPath,
          geodesic: true,
          strokeColor: "#16a34a",
          strokeOpacity: 0.95,
          strokeWeight: 4,
        });

        completedPolyline.setMap(mapInstanceRef.current);
        routePolylinesRef.current.push(completedPolyline);
      }

      if (remainingPath.length > 1) {
        const plannedPolyline = new google.maps.Polyline({
          path: remainingPath,
          geodesic: true,
          strokeColor: "#2563eb",
          strokeOpacity: 0.9,
          strokeWeight: 3,
        });

        plannedPolyline.setMap(mapInstanceRef.current);
        routePolylinesRef.current.push(plannedPolyline);
      }
    });
  }, [routes, isMapLoaded, liveVehicleLocation]);

  useEffect(() => {
    if (!mapInstanceRef.current || !window.google || !isMapLoaded) return;

    const bounds = new google.maps.LatLngBounds();

    routes.forEach((route) => {
      let routePointsAdded = false;

      if (route.encodedPolyline && window.google?.maps?.geometry?.encoding) {
        const decodedPath = google.maps.geometry.encoding.decodePath(route.encodedPolyline);
        if (decodedPath.length > 0) {
          decodedPath.forEach((point) => {
            bounds.extend(point);
          });
          routePointsAdded = true;
        }
      }

      // Fallback to origin/target for routes without valid polyline geometry.
      if (!routePointsAdded) {
        if (Number.isFinite(route.origin.lat) && Number.isFinite(route.origin.lng)) {
          bounds.extend(route.origin);
        }
        if (Number.isFinite(route.target.lat) && Number.isFinite(route.target.lng)) {
          bounds.extend(route.target);
        }
      }
    });

    if (
      liveVehicleLocation &&
      Number.isFinite(liveVehicleLocation.lat) &&
      Number.isFinite(liveVehicleLocation.lng)
    ) {
      bounds.extend({ lat: liveVehicleLocation.lat, lng: liveVehicleLocation.lng });
    }

    if (bounds.isEmpty()) {
      if (
        liveVehicleLocation &&
        Number.isFinite(liveVehicleLocation.lat) &&
        Number.isFinite(liveVehicleLocation.lng)
      ) {
        mapInstanceRef.current.setCenter({ lat: liveVehicleLocation.lat, lng: liveVehicleLocation.lng });
        mapInstanceRef.current.setZoom(16);
      }
      return;
    }

    mapInstanceRef.current.fitBounds(bounds, 80);
  }, [routes, isMapLoaded, liveVehicleLocation]);

  // Add controller markers (traffic light)
  useEffect(() => {
    if (!mapInstanceRef.current || !window.google || !isMapLoaded) return;

    controllerMarkersRef.current.forEach((marker) => marker.setMap(null));
    controllerMarkersRef.current = [];

    controllers.forEach((controller) => {
      const lat = Number(controller.lat);
      const lng = Number(controller.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      const marker = new google.maps.Marker({
        position: { lat, lng },
        map: mapInstanceRef.current,
        title: controller.location || "Controller",
        icon: createCheckpointIcon(controller.status),
        zIndex: 880,
      });

      controllerMarkersRef.current.push(marker);
    });
  }, [controllers, isMapLoaded]);

  // Animate the live vehicle marker (Ambulance Icon)
  useEffect(() => {
    if (!mapInstanceRef.current || !window.google || !isMapLoaded) return;
    if (!liveVehicleLocation) return;

    const lat = Number(liveVehicleLocation.lat);
    const lng = Number(liveVehicleLocation.lng);
    const bearing = Number(liveVehicleLocation.bearing) || 0;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    if (!liveVehicleMarkerRef.current) {
      liveVehicleMarkerRef.current = new google.maps.Marker({
        position: { lat, lng },
        map: mapInstanceRef.current,
        icon: createAmbulanceIcon(bearing),
        zIndex: 1000,
      });
      animationStateRef.current = {
        startLat: lat,
        startLng: lng,
        startBearing: bearing,
        targetLat: lat,
        targetLng: lng,
        targetBearing: bearing,
        startTime: performance.now(),
        duration: 0,
        currentBearing: bearing,
      };
      return;
    }

    const pos = liveVehicleMarkerRef.current.getPosition();
    const currentLat = pos?.lat() ?? lat;
    const currentLng = pos?.lng() ?? lng;
    const currentBearing = animationStateRef.current?.currentBearing ?? 0;

    animationStateRef.current = {
      startLat: currentLat,
      startLng: currentLng,
      startBearing: currentBearing,
      targetLat: lat,
      targetLng: lng,
      targetBearing: bearing,
      startTime: performance.now(),
      duration: 500,
      currentBearing,
    };

    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }

    const step = (timestamp: number) => {
      const state = animationStateRef.current;
      const marker = liveVehicleMarkerRef.current;
      if (!state || !marker) return;

      const elapsed = timestamp - state.startTime;
      const t = Math.min(elapsed / state.duration, 1);
      const easeT = easeOutQuad(t);

      const newLat = state.startLat + (state.targetLat - state.startLat) * easeT;
      const newLng = state.startLng + (state.targetLng - state.startLng) * easeT;
      marker.setPosition({ lat: newLat, lng: newLng });

      const diff = shortestAngleDiff(state.startBearing, state.targetBearing);
      const interpolated = state.startBearing + diff * easeT;
      const normalized = ((interpolated % 360) + 360) % 360;
      state.currentBearing = normalized;
      marker.setIcon(createAmbulanceIcon(normalized));

      if (t < 1) {
        animationFrameRef.current = requestAnimationFrame(step);
      }
    };

    animationFrameRef.current = requestAnimationFrame(step);
  }, [liveVehicleLocation, isMapLoaded]);

  return (
    <div className="w-full h-full relative bg-slate-100">
      <div ref={mapRef} className="w-full h-full" />

      {!isMapLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <div className="text-slate-600">Loading Map...</div>
          </div>
        </div>
      )}

      {/* Map Legend */}
      <div className="absolute top-4 left-4 bg-white border border-slate-300 rounded-xl p-4 shadow-xl z-10">
        <div className="text-sm font-semibold text-slate-900 mb-3">Map Legend</div>
        <div className="space-y-3">
          {/* Realistic Ambulance Legend Item */}
          <div className="flex items-center gap-3">
            <div className="w-5 flex justify-center">
              <svg width="16" height="32" viewBox="0 0 40 80" xmlns="http://www.w3.org/2000/svg">
                <rect x="4" y="6" width="32" height="70" rx="6" fill="rgba(0,0,0,0.2)" />
                <rect x="5" y="5" width="30" height="65" rx="4" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
                <path d="M8 20 L32 20 L30 12 L10 12 Z" fill="#334155" />
                <rect x="8" y="50" width="10" height="12" rx="1" fill="#94a3b8" />
                <rect x="22" y="50" width="10" height="12" rx="1" fill="#94a3b8" />
                <rect x="8" y="22" width="11" height="4" fill="#ef4444" />
                <rect x="21" y="22" width="11" height="4" fill="#2563eb" />
                <g transform="translate(15, 35) scale(0.5)">
                  <rect x="8" y="0" width="4" height="20" fill="#ef4444" />
                  <rect x="0" y="8" width="20" height="4" fill="#ef4444" />
                </g>
              </svg>
            </div>
            <span className="text-xs text-slate-700 font-medium">Active Ambulance</span>
          </div>
          {/* Inactive Ambulance Legend Item */}
          <div className="flex items-center gap-3">
            <div className="w-5 flex justify-center">
              <svg width="16" height="32" viewBox="0 0 40 80" xmlns="http://www.w3.org/2000/svg">
                <rect x="4" y="6" width="32" height="70" rx="6" fill="rgba(0,0,0,0.1)" />
                <rect x="5" y="5" width="30" height="65" rx="4" fill="#e2e8f0" stroke="#cbd5e1" strokeWidth="1" />
                <path d="M8 20 L32 20 L30 12 L10 12 Z" fill="#94a3b8" />
                <rect x="8" y="22" width="11" height="4" fill="#64748b" />
                <rect x="21" y="22" width="11" height="4" fill="#64748b" />
                <g transform="translate(15, 35) scale(0.5)">
                  <rect x="8" y="0" width="4" height="20" fill="#94a3b8" />
                  <rect x="0" y="8" width="20" height="4" fill="#94a3b8" />
                </g>
              </svg>
            </div>
            <span className="text-xs text-slate-500 italic">Inactive Ambulance</span>
          </div>
          {/* Hospital Legend Item */}
          <div className="flex items-center gap-3">
            <div className="w-5 flex justify-center">
              {/* Scaled version of your custom hospitalSvg */}
              <svg width="22" height="22" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
                {/* Main Building Body */}
                <rect x="5" y="10" width="30" height="25" rx="2" fill="#ffffff" stroke="#16a34a" strokeWidth="2" />
                {/* Top Roof Tier */}
                <rect x="12" y="5" width="16" height="5" rx="1" fill="#16a34a" />
                {/* Entrance Door */}
                <rect x="17" y="28" width="6" height="7" fill="#334155" />
                {/* Windows */}
                <rect x="9" y="15" width="4" height="4" rx="0.5" fill="#94a3b8" />
                <rect x="27" y="15" width="4" height="4" rx="0.5" fill="#94a3b8" />
                <rect x="9" y="22" width="4" height="4" rx="0.5" fill="#94a3b8" />
                <rect x="27" y="22" width="4" height="4" rx="0.5" fill="#94a3b8" />
                {/* Medical Sign (Green Box + White H) */}
                <rect x="16" y="15" width="8" height="10" rx="1" fill="#16a34a" />
                <path d="M18 18 v4 M22 18 v4 M18 20 h4" stroke="white" strokeWidth="1.5" fill="none" />
              </svg>
            </div>
            <span className="text-xs text-slate-700">Medical Center / Hospital</span>
          </div>
          {/* Origin Legend Item */}
          <div className="flex items-center gap-3">
            <div className="w-5 flex justify-center">
              <div className="w-3.5 h-3.5 bg-pink-500 rounded-full border-2 border-white shadow-sm"></div>
            </div>
            <span className="text-xs text-slate-700">Origin / Incident</span>
          </div>

          {/* Target Legend Item */}
          <div className="flex items-center gap-3">
            <div className="w-5 flex justify-center">
              <div className="w-3.5 h-3.5 bg-blue-600 rounded-full border-2 border-white shadow-sm"></div>
            </div>
            <span className="text-xs text-slate-700">Target / Destination</span>
          </div>
          {/* <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-blue-600 rounded-full"></div>
            <span className="text-xs text-slate-700">Target</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-amber-500 rounded-full"></div>
            <span className="text-xs text-slate-700">Controller</span>
          </div> */}
          <div className="flex items-center gap-2">
            <div className="w-[15px] h-[34px] flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="34" viewBox="0 0 22 34">
                <rect x="1" y="1" width="20" height="32" rx="4" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.5" />
                <circle cx="11" cy="9" r="4" fill="#ef4444" />
                <circle cx="11" cy="17" r="4" fill="#f59e0b" />
                <circle cx="11" cy="25" r="4" fill="#22c55e" />
              </svg>
            </div>
            <span className="text-xs text-slate-700">Controller</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-0.5 bg-green-600"></div>
            <span className="text-xs text-slate-700">Completed Route</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-0.5 border-t-2 border-blue-500"></div>
            <span className="text-xs text-slate-700">Planned Route</span>
          </div>
        </div>
      </div>

      {/* Route Info */}
      <div className="absolute top-4 right-4 z-10 space-y-3">
        <div className="bg-emerald-600 text-white rounded-xl shadow-xl px-4 py-3 min-w-[140px]">
          <div className="text-[10px] font-semibold uppercase tracking-wide opacity-90">ETA</div>
          <div className="text-2xl font-bold leading-tight">{routeInfo?.duration || "-"}</div>
          <div className="text-[11px] opacity-90">Minutes</div>
        </div>
        <div className="bg-blue-600 text-white rounded-xl shadow-xl px-4 py-3 min-w-[140px]">
          <div className="text-[10px] font-semibold uppercase tracking-wide opacity-90">Distance</div>
          <div className="text-2xl font-bold leading-tight">
            {typeof routeInfo?.distanceKm === "number" && Number.isFinite(routeInfo.distanceKm)
              ? routeInfo.distanceKm.toFixed(1)
              : "-"}
          </div>
          <div className="text-[11px] opacity-90">Kilometers</div>
        </div>
      </div>

      {/* Status Guide */}
      <div className="absolute bottom-4 left-4 bg-blue-600 text-white rounded-lg p-4 shadow-xl z-10 max-w-xs">
        <div className="text-sm font-semibold mb-2">Status Guide:</div>
        <div className="space-y-1.5 text-xs">
          <div><strong>En Route:</strong> Vehicle traveling to destination</div>
          {/* <div><strong>At Scene:</strong> Arrived at incident location</div> */}
          <div><strong>Standby:</strong> Ready and waiting for dispatch</div>
          <div><strong>Offline:</strong> Not operational (maintenance/off-duty)</div>
        </div>
      </div>

      {/* Show Past Reports Button */}
      <button
        onClick={onShowPastReports}
        className="absolute bottom-4 right-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-3 rounded-lg shadow-xl z-10 transition-colors">
        Show Past Reports
      </button>
    </div>
  );
}
