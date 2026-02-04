import { useEffect, useRef, useState } from 'react';
import type { AmbulanceData } from '../App';

interface MapProps {
  vehicleId: string;
  ambulance?: AmbulanceData;
}

// KL, Malaysia coordinates
const ambulancePosition = { lat: 3.1502, lng: 101.7077 };
const incidentPosition = { lat: 3.1390, lng: 101.6869 };
const hospitalPosition = { lat: 3.1725, lng: 101.7123 };

const hospitals = [
  { id: 1, name: 'Hospital Kuala Lumpur', lat: 3.1725, lng: 101.7123, beds: 12 },
  { id: 2, name: 'Gleneagles Hospital KL', lat: 3.1550, lng: 101.6800, beds: 8 },
  { id: 3, name: 'Pantai Hospital KL', lat: 3.1280, lng: 101.6590, beds: 5 },
];

const routePath = [
  { lat: 3.1390, lng: 101.6869 }, // Start at incident
  { lat: 3.1420, lng: 101.6920 },
  { lat: 3.1460, lng: 101.7000 },
  { lat: 3.1502, lng: 101.7077 }, // Current position
  { lat: 3.1580, lng: 101.7090 },
  { lat: 3.1650, lng: 101.7105 },
  { lat: 3.1725, lng: 101.7123 }, // End at hospital
];

const GOOGLE_MAPS_API_KEY = 'AIzaSyBdnzEU349KfA_UsAenKPrR4Wkb5T0babY';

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
    featureType: "poi.park",
    elementType: "labels.text.fill",
    stylers: [{ color: "#6b9a76" }]
  },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#ffffff" }]
  },
  {
    featureType: "road",
    elementType: "geometry.stroke",
    stylers: [{ color: "#d9d9d9" }]
  },
  {
    featureType: "road",
    elementType: "labels.text.fill",
    stylers: [{ color: "#757575" }]
  },
  {
    featureType: "road.highway",
    elementType: "geometry",
    stylers: [{ color: "#fef8e1" }]
  },
  {
    featureType: "road.highway",
    elementType: "geometry.stroke",
    stylers: [{ color: "#f5e5b8" }]
  },
  {
    featureType: "road.highway",
    elementType: "labels.text.fill",
    stylers: [{ color: "#616161" }]
  },
  {
    featureType: "transit",
    elementType: "geometry",
    stylers: [{ color: "#e5e5e5" }]
  },
  {
    featureType: "transit.station",
    elementType: "labels.text.fill",
    stylers: [{ color: "#757575" }]
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#c9e6f5" }]
  },
  {
    featureType: "water",
    elementType: "labels.text.fill",
    stylers: [{ color: "#5a9db8" }]
  },
  {
    featureType: "water",
    elementType: "labels.text.stroke",
    stylers: [{ color: "#ffffff" }]
  }
];

export function Map({ vehicleId, ambulance }: MapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const googleMapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<any[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  const isEnRoute = ambulance?.status === 'en-route';

  useEffect(() => {
    // Load Google Maps script
    const existingScript = document.getElementById('google-maps-script');
    
    if (!existingScript) {
      const script = document.createElement('script');
      script.id = 'google-maps-script';
      script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=geometry`;
      script.async = true;
      script.defer = true;
      script.onload = () => setIsLoaded(true);
      document.head.appendChild(script);
    } else {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!isLoaded || !mapRef.current) return;

    // Initialize map
    const map = new google.maps.Map(mapRef.current, {
      center: ambulancePosition,
      zoom: 13,
      styles: lightMapStyles,
      disableDefaultUI: true,
      zoomControl: true,
      zoomControlOptions: {
        position: google.maps.ControlPosition.RIGHT_CENTER,
      },
    });

    googleMapRef.current = map;

    // Clear existing markers
    markersRef.current.forEach(marker => marker.setMap(null));
    markersRef.current = [];

    // Create custom ambulance icon based on status
    const ambulanceIcon = {
      path: google.maps.SymbolPath.CIRCLE,
      fillColor: isEnRoute ? '#2563eb' : '#94a3b8',
      fillOpacity: 1,
      strokeColor: '#ffffff',
      strokeWeight: 2,
      scale: 12,
    };

    // Create ambulance marker with info window
    const ambulanceMarker = new google.maps.Marker({
      position: ambulancePosition,
      map: map,
      icon: ambulanceIcon,
      title: vehicleId,
      animation: isEnRoute ? google.maps.Animation.BOUNCE : undefined,
    });

    const statusText = ambulance?.status === 'en-route' ? 'En Route' 
      : ambulance?.status === 'at-scene' ? 'At Scene'
      : ambulance?.status === 'standby' ? 'Standby'
      : 'Offline';

    const statusColor = ambulance?.status === 'en-route' ? '#16a34a' 
      : ambulance?.status === 'at-scene' ? '#ca8a04'
      : ambulance?.status === 'standby' ? '#2563eb'
      : '#64748b';

    const ambulanceInfo = new google.maps.InfoWindow({
      content: `
        <div style="color: #1e293b; padding: 8px; min-width: 160px;">
          <div style="font-weight: bold; color: #2563eb; margin-bottom: 4px; font-size: 14px;">${vehicleId}</div>
          <div style="font-size: 12px; margin-bottom: 2px;">Status: <span style="color: ${statusColor}; font-weight: 600;">${statusText}</span></div>
          ${isEnRoute ? `
            <div style="font-size: 12px; margin-bottom: 2px;">Speed: <span style="font-weight: 600;">65 km/h</span></div>
            <div style="font-size: 12px;">ETA: <span style="font-weight: 600;">${ambulance?.eta || '4:32'} min</span></div>
          ` : `
            <div style="font-size: 12px; color: #64748b;">${ambulance?.location || 'Location unavailable'}</div>
          `}
        </div>
      `,
    });

    ambulanceMarker.addListener('click', () => {
      ambulanceInfo.open(map, ambulanceMarker);
    });

    // Auto-open ambulance info
    ambulanceInfo.open(map, ambulanceMarker);
    markersRef.current.push(ambulanceMarker);

    // Create pulsing circle around ambulance only if en-route
    if (isEnRoute) {
      const pulseCircle = new google.maps.Circle({
        strokeColor: '#2563eb',
        strokeOpacity: 0.8,
        strokeWeight: 2,
        fillColor: '#2563eb',
        fillOpacity: 0.15,
        map: map,
        center: ambulancePosition,
        radius: 100,
      });
      markersRef.current.push(pulseCircle);
    }

    // Hospital markers
    hospitals.forEach((hospital) => {
      const hospitalIcon = {
        path: google.maps.SymbolPath.CIRCLE,
        fillColor: '#16a34a',
        fillOpacity: 1,
        strokeColor: '#ffffff',
        strokeWeight: 2,
        scale: 10,
      };

      const marker = new google.maps.Marker({
        position: { lat: hospital.lat, lng: hospital.lng },
        map: map,
        icon: hospitalIcon,
        title: hospital.name,
      });

      const infoWindow = new google.maps.InfoWindow({
        content: `
          <div style="color: #1e293b; padding: 8px; min-width: 160px;">
            <div style="font-weight: bold; color: #16a34a; margin-bottom: 4px; font-size: 13px;">${hospital.name}</div>
            <div style="font-size: 12px; margin-bottom: 2px;">Available Beds: <span style="font-weight: 600;">${hospital.beds}</span></div>
            <div style="font-size: 12px;">Status: <span style="color: #16a34a;">Ready</span></div>
          </div>
        `,
      });

      marker.addListener('click', () => {
        infoWindow.open(map, marker);
      });

      markersRef.current.push(marker);
    });

    // Only show incident marker and routes if ambulance is en-route
    if (isEnRoute) {
      // Incident marker
      const incidentIcon = {
        path: google.maps.SymbolPath.CIRCLE,
        fillColor: '#ec4899',
        fillOpacity: 1,
        strokeColor: '#ffffff',
        strokeWeight: 2,
        scale: 10,
      };

      const incidentMarker = new google.maps.Marker({
        position: incidentPosition,
        map: map,
        icon: incidentIcon,
        title: 'Cardiac Arrest',
      });

      const incidentInfo = new google.maps.InfoWindow({
        content: `
          <div style="color: #1e293b; padding: 8px; min-width: 140px;">
            <div style="font-weight: bold; color: #ec4899; margin-bottom: 4px; font-size: 13px;">Cardiac Arrest</div>
            <div style="font-size: 12px; margin-bottom: 2px;">Severity: <span style="color: #dc2626; font-weight: 600;">Critical</span></div>
            <div style="font-size: 12px;">Time: <span style="font-weight: 600;">14:23</span></div>
          </div>
        `,
      });

      incidentMarker.addListener('click', () => {
        incidentInfo.open(map, incidentMarker);
      });

      // Auto-open incident info
      incidentInfo.open(map, incidentMarker);
      markersRef.current.push(incidentMarker);

      // Draw completed route (green solid line)
      const completedPath = new google.maps.Polyline({
        path: routePath.slice(0, 4),
        geodesic: true,
        strokeColor: '#16a34a',
        strokeOpacity: 0.9,
        strokeWeight: 5,
        map: map,
      });
      markersRef.current.push(completedPath);

      // Draw planned route (blue dashed line)
      const plannedPath = new google.maps.Polyline({
        path: routePath,
        geodesic: true,
        strokeColor: '#3b82f6',
        strokeOpacity: 0.7,
        strokeWeight: 4,
        icons: [{
          icon: {
            path: 'M 0,-1 0,1',
            strokeOpacity: 1,
            scale: 2,
          },
          offset: '0',
          repeat: '20px',
        }],
        map: map,
      });
      markersRef.current.push(plannedPath);
    }

    // Cleanup
    return () => {
      markersRef.current.forEach(marker => {
        if (marker.setMap) marker.setMap(null);
      });
    };
  }, [isLoaded, vehicleId, ambulance, isEnRoute]);

  return (
    <div className="w-full h-full relative bg-slate-100">
      <div ref={mapRef} className="w-full h-full" />

      {!isLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <div className="text-slate-600">Loading Map...</div>
          </div>
        </div>
      )}

      {/* Map Legend - repositioned to top-left */}
      <div className="absolute top-4 left-4 bg-white border border-slate-300 rounded-xl p-3 shadow-xl z-10">
        <div className="text-sm font-semibold text-slate-900 mb-2">Map Legend</div>
        <div className="space-y-1.5">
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
            <span className="text-xs text-slate-700">Incident Location</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-0.5 bg-green-600"></div>
            <span className="text-xs text-slate-700">Completed Route</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-0.5 border-t-2 border-dashed border-blue-500"></div>
            <span className="text-xs text-slate-700">Planned Route</span>
          </div>
        </div>
      </div>
    </div>
  );
}
