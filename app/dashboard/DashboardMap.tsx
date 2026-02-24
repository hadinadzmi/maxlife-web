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
  status: "green" | "pending" | "inactive";
  distance: string;
  eta: string;
  lat?: number;
  lng?: number;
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

export function DashboardMap({
  onShowPastReports,
  hospitals = [],
  originMarkers = [],
  routes = [],
  controllers = [],
  routeInfo,
}: {
  onShowPastReports?: () => void;
  hospitals?: Hospital[];
  originMarkers?: OriginMarker[];
  routes?: RoutePath[];
  controllers?: ControllerMarker[];
  routeInfo?: RouteInfo;
}) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const markersRef = useRef<CustomMarker[]>([]);
  const originMarkersRef = useRef<google.maps.Marker[]>([]);
  const routePolylinesRef = useRef<google.maps.Polyline[]>([]);
  const controllerMarkersRef = useRef<google.maps.Marker[]>([]);

  const checkpointIcon = {
    url: `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="34" viewBox="0 0 22 34">
        <rect x="1" y="1" width="20" height="32" rx="4" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.5"/>
        <circle cx="11" cy="9" r="4" fill="#ef4444"/>
        <circle cx="11" cy="17" r="4" fill="#f59e0b"/>
        <circle cx="11" cy="25" r="4" fill="#22c55e"/>
      </svg>`
    )}`,
    scaledSize: new google.maps.Size(22, 34),
    anchor: new google.maps.Point(11, 34),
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
      overlay.onAdd = function() {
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
        
        overlay.draw = function() {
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
          path: google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: "#16a34a",
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 2,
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

      const fillColor = origin.kind === "target" ? "#2563eb" : "#db2777";
      const titleFallback = origin.kind === "target" ? "Target Location" : "Origin Location";

      const marker = new google.maps.Marker({
        position: { lat: origin.lat, lng: origin.lng },
        map: mapInstanceRef.current,
        title: origin.label || titleFallback,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 7,
          fillColor,
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 2,
        },
        zIndex: 900,
      });

      if (origin.label) {
        const infoWindow = new google.maps.InfoWindow({
          content: `<div class=\"p-2\"><strong>${origin.label}</strong></div>`,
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

      const polyline = new google.maps.Polyline({
        path,
        geodesic: true,
        strokeColor: "#2563eb",
        strokeOpacity: 0.9,
        strokeWeight: 3,
      });

      polyline.setMap(mapInstanceRef.current);
      routePolylinesRef.current.push(polyline);
    });
  }, [routes, isMapLoaded]);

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
        icon: checkpointIcon,
        zIndex: 880,
      });

      controllerMarkersRef.current.push(marker);
    });
  }, [controllers, isMapLoaded]);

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
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-blue-600 rounded-full"></div>
            <span className="text-xs text-slate-700">Active Ambulance</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-slate-400 rounded-full"></div>
            <span className="text-xs text-slate-700">Inactive Ambulance</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-green-600 rounded-full"></div>
            <span className="text-xs text-slate-700">Hospital</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-pink-500 rounded-full"></div>
            <span className="text-xs text-slate-700">Origin</span>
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
            <div className="w-3 h-5 rounded-sm bg-slate-900 border border-slate-200"></div>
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
