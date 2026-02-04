import { MapPin, Navigation, Hospital, Zap, Clock, AlertCircle } from 'lucide-react';

interface AmbulanceData {
  id: string;
  status: "en-route" | "at-scene" | "offline" | "standby";
  eta?: string;
  distance?: string;
  location?: string;
}

interface LiveRouteProps {
  vehicleId: string;
  ambulance?: AmbulanceData;
}

interface TrafficLight {
  id: string;
  location: string;
  status: 'green' | 'pending' | 'inactive';
  distance: string;
  eta: string;
}

const trafficLights: TrafficLight[] = [
  { id: 'TL-001', location: 'Jln Sultan Ismail', status: 'green', distance: '0.2 km', eta: 'Passed' },
  { id: 'TL-002', location: 'Jln Ampang', status: 'green', distance: '0.5 km', eta: 'Passed' },
  { id: 'TL-003', location: 'Jln Raja Chulan', status: 'green', distance: '1.1 km', eta: '1:30' },
  { id: 'TL-004', location: 'Jln Tun Razak', status: 'pending', distance: '1.8 km', eta: '2:45' },
  { id: 'TL-005', location: 'Jln Pahang', status: 'pending', distance: '2.3 km', eta: '3:40' },
  { id: 'TL-006', location: 'Jln Tunku Abdul Rahman', status: 'inactive', distance: '2.8 km', eta: '4:32' },
];

export function LiveRoute({ vehicleId, ambulance }: LiveRouteProps) {
  const isEnRoute = ambulance?.status === 'en-route';

  return (
    <div className="w-80 bg-gradient-to-b from-slate-50 to-slate-100 border-r border-slate-300 flex flex-col overflow-hidden shadow-lg">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 border-b border-blue-800 p-2.5 flex-shrink-0 shadow-md">
        <div className="flex items-center gap-2 mb-1">
          <Navigation className="w-4 h-4 text-white" />
          <h2 className="text-sm font-bold text-white">Live Route</h2>
        </div>
        <div className="text-xs text-blue-100">
          Vehicle: <span className="text-white font-semibold">{vehicleId}</span>
        </div>
      </div>

      {/* Route Timeline - no scroll */}
      {isEnRoute ? (
        <div className="flex-1 p-2.5 bg-gradient-to-b from-slate-50 to-slate-100 overflow-hidden flex flex-col">
          {/* Start Point */}
          <div className="flex gap-2 mb-2 flex-shrink-0">
            <div className="flex flex-col items-center">
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-pink-400 to-pink-600 border-2 border-pink-700 flex items-center justify-center flex-shrink-0 shadow-md">
                <MapPin className="w-3.5 h-3.5 text-white" />
              </div>
              <div className="w-0.5 h-6 bg-gradient-to-b from-pink-400 to-slate-300"></div>
            </div>
            <div className="flex-1 pt-0.5">
              <div className="text-xs font-semibold text-slate-900">Incident Location</div>
              <div className="text-xs text-slate-600">Jln Bukit Bintang, KL</div>
              <div className="text-xs text-green-600 font-medium">Departed at 14:23</div>
            </div>
          </div>

          {/* Traffic Light Controllers */}
          <div className="mb-2 flex-shrink-0">
            <div className="flex items-center gap-1.5 mb-2 bg-yellow-50 px-2 py-1 rounded border border-yellow-200">
              <Zap className="w-3 h-3 text-yellow-600" />
              <h3 className="text-xs font-semibold text-yellow-900 uppercase tracking-wide">Traffic Light Controllers</h3>
            </div>

            <div className="space-y-1.5">
              {trafficLights.map((light, index) => (
                <div key={light.id} className="flex gap-2">
                  <div className="flex flex-col items-center">
                    {/* Traffic Light Icon */}
                    <div
                      className={`w-5 h-5 rounded flex items-center justify-center border-2 flex-shrink-0 shadow-sm ${
                        light.status === 'green'
                          ? 'bg-green-100 border-green-600'
                          : light.status === 'pending'
                          ? 'bg-yellow-100 border-yellow-600 animate-pulse'
                          : 'bg-slate-200 border-slate-400'
                      }`}
                    >
                      <div
                        className={`w-1.5 h-1.5 rounded-full ${
                          light.status === 'green'
                            ? 'bg-green-600'
                            : light.status === 'pending'
                            ? 'bg-yellow-600'
                            : 'bg-slate-500'
                        }`}
                      ></div>
                    </div>
                    {index < trafficLights.length - 1 && (
                      <div
                        className={`w-0.5 h-4 ${
                          light.status === 'green'
                            ? 'bg-green-500'
                            : 'bg-slate-300'
                        }`}
                      ></div>
                    )}
                  </div>

                  <div className="flex-1 bg-white rounded px-2 py-1 border border-slate-200 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-medium text-slate-900">{light.id}</div>
                      <div
                        className={`text-xs px-1 py-0.5 rounded font-medium ${
                          light.status === 'green'
                            ? 'bg-green-100 text-green-700'
                            : light.status === 'pending'
                            ? 'bg-yellow-100 text-yellow-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {light.status === 'green'
                          ? 'GREEN'
                          : light.status === 'pending'
                          ? 'ACTIVATING'
                          : 'STANDBY'}
                      </div>
                    </div>
                    <div className="text-xs text-slate-600">{light.location}</div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500">{light.distance}</span>
                      <span className="text-xs text-slate-500 flex items-center gap-0.5">
                        <Clock className="w-2.5 h-2.5" />
                        {light.eta}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* End Point */}
          <div className="flex gap-2 flex-shrink-0">
            <div className="flex flex-col items-center">
              <div className="w-0.5 h-4 bg-slate-300"></div>
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-green-400 to-green-600 border-2 border-green-700 flex items-center justify-center flex-shrink-0 shadow-md">
                <Hospital className="w-3.5 h-3.5 text-white" />
              </div>
            </div>
            <div className="flex-1 pt-4">
              <div className="text-xs font-semibold text-slate-900">Hospital Kuala Lumpur</div>
              <div className="text-xs text-slate-600">Jln Pahang, Kuala Lumpur</div>
              <div className="text-xs text-blue-600 font-medium">ETA: {ambulance?.eta || '4:32'} minutes</div>
            </div>
          </div>
        </div>
      ) : (
        // Offline/Standby/At Scene view
        <div className="flex-1 p-4 bg-gradient-to-b from-slate-100 to-slate-200 flex items-center justify-center">
          <div className="text-center bg-white rounded-xl p-4 border border-slate-300 shadow-lg">
            <div className="inline-flex items-center justify-center w-12 h-12 bg-slate-200 rounded-full mb-3">
              <AlertCircle className="w-6 h-6 text-slate-500" />
            </div>
            <div className="text-sm font-semibold text-slate-900 mb-1">No Active Route</div>
            <div className="text-xs text-slate-600 mb-3">
              {ambulance?.status === 'offline' && 'This ambulance is currently offline'}
              {ambulance?.status === 'standby' && 'This ambulance is on standby'}
              {ambulance?.status === 'at-scene' && 'This ambulance is at the scene'}
            </div>
            {ambulance?.location && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs">
                <div className="text-slate-600 mb-0.5">Current Location:</div>
                <div className="text-slate-900 font-medium">{ambulance.location}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Route Stats */}
      <div className="border-t border-slate-300 p-2.5 flex-shrink-0 bg-white shadow-inner">
        {isEnRoute ? (
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-300 rounded-lg p-1.5 shadow-sm">
              <div className="text-xs text-slate-600 mb-0.5">Total Distance</div>
              <div className="text-sm font-bold text-slate-900">{ambulance?.distance || '2.8'} km</div>
            </div>
            <div className="bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-300 rounded-lg p-1.5 shadow-sm">
              <div className="text-xs text-slate-600 mb-0.5">Avg Speed</div>
              <div className="text-sm font-bold text-slate-900">65 km/h</div>
            </div>
            <div className="bg-gradient-to-br from-green-50 to-green-100 border border-green-300 rounded-lg p-1.5 shadow-sm">
              <div className="text-xs text-green-700 mb-0.5">Lights Passed</div>
              <div className="text-sm font-bold text-green-700">3/6</div>
            </div>
            <div className="bg-gradient-to-br from-green-50 to-green-100 border border-green-300 rounded-lg p-1.5 shadow-sm">
              <div className="text-xs text-green-700 mb-0.5">Time Saved</div>
              <div className="text-sm font-bold text-green-700">~2 min</div>
            </div>
          </div>
        ) : (
          <div className="bg-slate-100 border border-slate-300 rounded-lg p-2 text-center shadow-sm">
            <div className="text-xs text-slate-600">
              Status: <span className="font-semibold text-slate-800">
                {ambulance?.status === 'offline' && 'Offline'}
                {ambulance?.status === 'standby' && 'On Standby'}
                {ambulance?.status === 'at-scene' && 'At Scene'}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
