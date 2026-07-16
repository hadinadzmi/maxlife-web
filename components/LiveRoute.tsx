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
  originLocation?: string;
  targetLocation?: string;
  departedAt?: string;
  controllers?: TrafficLight[];
}

interface TrafficLight {
  id: string;
  location: string;
  status: 'green' | 'arriving' | 'pending' | 'inactive' | 'passed';
  statusLabel?: string;
  distance: string;
  eta: string;
}

export function LiveRoute({ vehicleId, ambulance, originLocation, targetLocation, departedAt, controllers = [] }: LiveRouteProps) {
  const isEnRoute = ambulance?.status === 'en-route';
  const totalControllers = controllers.length;
  const passedControllers = controllers.filter((controller) => controller.status === "green" || controller.status === "passed").length;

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
        <div className="flex-1 min-h-0 p-2.5 bg-gradient-to-b from-slate-50 to-slate-100 overflow-hidden flex flex-col">
          {/* Start Point */}
          <div className="flex gap-2 mb-2 flex-shrink-0">
            <div className="flex flex-col items-center">
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-pink-400 to-pink-600 border-2 border-pink-700 flex items-center justify-center flex-shrink-0 shadow-md">
                <MapPin className="w-3.5 h-3.5 text-white" />
              </div>
              <div className="w-0.5 h-6 bg-gradient-to-b from-pink-400 to-slate-300"></div>
            </div>
            <div className="flex-1 pt-0.5">
              <div className="text-xs font-semibold text-slate-900">Origin Location</div>
              <div className="text-xs text-slate-600">{originLocation || "-"}</div>
              <div className="text-xs text-green-600 font-medium">
                Departed at {departedAt || "-"}
              </div>
            </div>
          </div>

          {/* Traffic Light Controllers */}
          <div className="mb-2 flex-1 min-h-0 flex flex-col">
            <div className="flex items-center gap-1.5 mb-2 bg-yellow-50 px-2 py-1 rounded border border-yellow-200">
              <Zap className="w-3 h-3 text-yellow-600" />
              <h3 className="text-xs font-semibold text-yellow-900 uppercase tracking-wide">Traffic Light Controllers</h3>
            </div>

            <div className="flex-1 min-h-0 space-y-1.5 overflow-y-auto pr-1">
              {controllers.length === 0 ? (
                <div className="text-xs text-slate-500 bg-white rounded px-2 py-1 border border-slate-200 shadow-sm">
                  No controllers available
                </div>
              ) : (
                controllers.map((light, index) => (
                <div key={light.id} className="flex gap-2">
                  <div className="flex flex-col items-center">
                    {/* Traffic Light Icon */}
                    <div
                      className={`w-5 h-5 rounded flex items-center justify-center border-2 flex-shrink-0 shadow-sm ${
                        light.status === 'green'
                          ? 'bg-green-100 border-green-600'
                          : light.status === 'passed'
                          ? 'bg-slate-100 border-slate-400'
                          : light.status === 'arriving'
                          ? 'bg-orange-100 border-orange-500 animate-pulse'
                          : light.status === 'pending'
                          ? 'bg-yellow-100 border-yellow-500 animate-pulse'
                          : 'bg-slate-200 border-slate-400'
                      }`}
                    >
                      <div
                        className={`w-1.5 h-1.5 rounded-full ${
                          light.status === 'green'
                            ? 'bg-green-600'
                            : light.status === 'passed'
                            ? 'bg-slate-400'
                            : light.status === 'arriving'
                            ? 'bg-orange-500'
                            : light.status === 'pending'
                            ? 'bg-yellow-500'
                            : 'bg-slate-500'
                        }`}
                      ></div>
                    </div>
                    {index < controllers.length - 1 && (
                      <div
                        className={`w-0.5 h-4 ${
                          light.status === 'green' || light.status === 'passed'
                            ? 'bg-slate-300'
                            : 'bg-slate-300'
                        }`}
                      ></div>
                    )}
                  </div>

                  <div className="flex-1 bg-white rounded px-2 py-1 border border-slate-200 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div className={`text-xs font-medium ${ light.status === 'passed' ? 'text-slate-400' : 'text-slate-900' }`}>{light.id}</div>
                      <div
                        className={`text-xs px-1 py-0.5 rounded font-medium ${
                          light.status === 'green'
                            ? 'bg-green-100 text-green-700'
                            : light.status === 'passed'
                            ? 'bg-slate-100 text-slate-400'
                            : light.status === 'arriving'
                            ? 'bg-orange-100 text-orange-700'
                            : light.status === 'pending'
                            ? 'bg-yellow-100 text-yellow-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {light.statusLabel ||
                          (light.status === 'green'
                            ? 'GREEN'
                            : light.status === 'passed'
                            ? 'LEAVING'
                            : light.status === 'arriving'
                            ? 'ARRIVING'
                            : light.status === 'pending'
                            ? 'ACTIVATING'
                            : 'STANDBY')}
                      </div>
                    </div>
                    <div className={`text-xs ${ light.status === 'passed' ? 'text-slate-400' : 'text-slate-600' }`}>{light.location}</div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs ${ light.status === 'passed' ? 'text-slate-400' : 'text-slate-500' }`}>{light.distance}</span>
                      <span className={`text-xs flex items-center gap-0.5 ${ light.status === 'passed' ? 'text-slate-400' : 'text-slate-500' }`}>
                        <Clock className="w-2.5 h-2.5" />
                        {light.eta}
                      </span>
                    </div>
                  </div>
                </div>
              ))
              )}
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
              <div className="text-xs font-semibold text-slate-900">Target Location</div>
              <div className="text-xs text-slate-600">{targetLocation || "-"}</div>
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
            <div className="bg-gradient-to-br from-green-50 to-green-100 border border-green-300 rounded-lg p-1.5 shadow-sm">
              <div className="text-xs text-green-700 mb-0.5">Lights Passed</div>
              <div className="text-sm font-bold text-green-700">{passedControllers}/{totalControllers}</div>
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
