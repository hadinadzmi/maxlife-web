import { useState } from 'react';
import { Map } from './components/Map';
import { LiveRoute } from './components/LiveRoute';
import { PastReports } from './components/PastReports';
import { SearchFilters } from './components/SearchFilters';
import { Login } from './components/Login';
import { Activity, MapPin, Clock, LogOut, AlertCircle } from 'lucide-react';

// Ambulance data with statuses
export interface AmbulanceData {
  id: string;
  status: 'en-route' | 'at-scene' | 'offline' | 'standby';
  eta?: string;
  distance?: string;
  location?: string;
}

export const ambulances: AmbulanceData[] = [
  { id: 'AMB-001', status: 'en-route', eta: '4:32', distance: '2.8', location: 'Heading to Hospital KL' },
  { id: 'AMB-002', status: 'at-scene', location: 'Jln Raja Chulan' },
  { id: 'AMB-003', status: 'standby', location: 'Station Alpha' },
  { id: 'AMB-004', status: 'offline', location: 'Maintenance Bay' },
  { id: 'AMB-005', status: 'en-route', eta: '6:15', distance: '4.1', location: 'Heading to Gleneagles Hospital' },
];

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState('AMB-001');
  const [dateFilter, setDateFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showPastReports, setShowPastReports] = useState(false);

  const handleLogin = () => {
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
  };

  // Get current ambulance data
  const currentAmbulance = ambulances.find(amb => amb.id === selectedVehicle);

  // Show login page if not authenticated
  if (!isAuthenticated) {
    return <Login onLogin={handleLogin} />;
  }

  // Get status display info
  const getStatusInfo = (status: string) => {
    switch (status) {
      case 'en-route':
        return { text: 'En Route to Hospital', color: 'text-green-600', bgColor: 'bg-green-50', borderColor: 'border-green-200' };
      case 'at-scene':
        return { text: 'At Scene', color: 'text-yellow-600', bgColor: 'bg-yellow-50', borderColor: 'border-yellow-200' };
      case 'standby':
        return { text: 'On Standby', color: 'text-blue-600', bgColor: 'bg-blue-50', borderColor: 'border-blue-200' };
      case 'offline':
        return { text: 'Offline', color: 'text-slate-500', bgColor: 'bg-slate-50', borderColor: 'border-slate-300' };
      default:
        return { text: 'Unknown', color: 'text-slate-600', bgColor: 'bg-slate-50', borderColor: 'border-slate-300' };
    }
  };

  const statusInfo = currentAmbulance ? getStatusInfo(currentAmbulance.status) : getStatusInfo('offline');

  // Show dashboard if authenticated
  return (
    <div className="h-screen flex flex-col bg-gradient-to-br from-slate-100 via-slate-50 to-blue-50 text-slate-900 overflow-hidden">
      {/* Header */}
      <header className="bg-gradient-to-r from-blue-600 to-blue-700 border-b border-blue-800 px-6 py-3 flex-shrink-0 shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 backdrop-blur-sm p-2 rounded-lg shadow-md">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">MaxLife</h1>
              <p className="text-xs text-blue-100">Emergency Response Command Center</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 bg-green-500 px-4 py-2 rounded-lg shadow-md">
              <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
              <span className="text-sm text-white font-medium">System Online</span>
            </div>
            <div className="text-right bg-white/10 backdrop-blur-sm px-4 py-2 rounded-lg">
              <div className="text-xs text-blue-200">Current Time</div>
              <div className="text-base font-semibold text-white">
                {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 bg-white/10 hover:bg-white/20 backdrop-blur-sm border border-white/20 px-4 py-2 rounded-lg transition-colors"
              title="Logout"
            >
              <LogOut className="w-4 h-4 text-white" />
              <span className="text-sm text-white font-medium">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Search and Filters */}
      <div className="flex-shrink-0">
        <SearchFilters
          selectedVehicle={selectedVehicle}
          setSelectedVehicle={setSelectedVehicle}
          dateFilter={dateFilter}
          setDateFilter={setDateFilter}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          ambulances={ambulances}
        />
      </div>

      {/* Main Content - fills remaining space */}
      <div className="flex-1 flex min-h-0">
        {/* Live Route Sidebar */}
        <LiveRoute vehicleId={selectedVehicle} ambulance={currentAmbulance} />

        {/* Central Map */}
        <div className="flex-1 relative bg-slate-200">
          <Map vehicleId={selectedVehicle} ambulance={currentAmbulance} />
          
          {/* Stats Overlay */}
          <div className="absolute top-4 right-4 flex flex-col gap-2">
            <div className="bg-white border border-slate-300 rounded-xl p-3 shadow-xl">
              <div className="flex items-center gap-2 mb-1">
                <MapPin className="w-4 h-4 text-blue-600" />
                <span className="text-xs text-slate-600 uppercase tracking-wide font-semibold">
                  {currentAmbulance?.status === 'offline' ? 'Selected Ambulance' : 'Active Ambulance'}
                </span>
              </div>
              <div className="text-xl font-bold text-slate-900">{selectedVehicle}</div>
              <div className={`text-xs mt-1 font-medium ${statusInfo.color}`}>
                {statusInfo.text}
              </div>
              {currentAmbulance?.status === 'offline' && (
                <div className="flex items-center gap-1 mt-2 text-xs text-slate-500">
                  <AlertCircle className="w-3 h-3" />
                  <span>Unit unavailable</span>
                </div>
              )}
            </div>

            {/* Only show ETA and Distance for en-route ambulances */}
            {currentAmbulance?.status === 'en-route' && (
              <>
                <div className="bg-gradient-to-br from-green-500 to-green-600 border border-green-700 rounded-xl p-3 shadow-xl">
                  <div className="flex items-center gap-2 mb-1">
                    <Clock className="w-4 h-4 text-white" />
                    <span className="text-xs text-green-50 uppercase tracking-wide font-semibold">ETA</span>
                  </div>
                  <div className="text-xl font-bold text-white">{currentAmbulance.eta}</div>
                  <div className="text-xs text-green-100 mt-1">Minutes</div>
                </div>

                <div className="bg-gradient-to-br from-blue-500 to-blue-600 border border-blue-700 rounded-xl p-3 shadow-xl">
                  <div className="text-xs text-blue-50 uppercase tracking-wide mb-1 font-semibold">Distance</div>
                  <div className="text-xl font-bold text-white">{currentAmbulance.distance}</div>
                  <div className="text-xs text-blue-100 mt-1">Kilometers</div>
                </div>
              </>
            )}

            {/* Status card for non-en-route ambulances */}
            {currentAmbulance?.status !== 'en-route' && (
              <div className={`bg-white border ${statusInfo.borderColor} rounded-xl p-3 shadow-xl`}>
                <div className="text-xs text-slate-600 uppercase tracking-wide mb-1 font-semibold">Location</div>
                <div className="text-sm font-medium text-slate-900">{currentAmbulance?.location || 'Unknown'}</div>
              </div>
            )}
          </div>

          {/* Info tooltip for "En Route" */}
          <div className="absolute bottom-4 left-4 bg-gradient-to-br from-blue-600 to-blue-700 border border-blue-800 rounded-lg p-3 shadow-xl max-w-xs">
            <div className="flex items-start gap-2">
              <div className="bg-white/20 rounded-full p-1 flex-shrink-0 mt-0.5">
                <Activity className="w-3 h-3 text-white" />
              </div>
              <div>
                <div className="text-xs font-semibold text-white mb-1">Status Guide:</div>
                <div className="text-xs text-blue-100 space-y-1">
                  <div><span className="font-medium text-white">En Route:</span> Vehicle traveling to destination</div>
                  <div><span className="font-medium text-white">At Scene:</span> Arrived at incident location</div>
                  <div><span className="font-medium text-white">Standby:</span> Ready and waiting for dispatch</div>
                  <div><span className="font-medium text-white">Offline:</span> Not operational (maintenance/off-duty)</div>
                </div>
              </div>
            </div>
          </div>

          {/* Past Reports Toggle Button */}
          <button
            onClick={() => setShowPastReports(!showPastReports)}
            className="absolute bottom-4 right-4 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white px-4 py-2 rounded-lg transition-colors text-sm font-medium shadow-xl border border-blue-800"
          >
            {showPastReports ? 'Hide' : 'Show'} Past Reports
          </button>
        </div>
      </div>

      {/* Past Reports Overlay */}
      {showPastReports && (
        <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm flex items-end justify-center z-50">
          <div className="w-full bg-white border-t border-slate-300 shadow-2xl" style={{ height: '60vh' }}>
            <PastReports vehicleId={selectedVehicle} onClose={() => setShowPastReports(false)} />
          </div>
        </div>
      )}
    </div>
  );
}
