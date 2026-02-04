import { Search, Truck } from 'lucide-react';
import type { AmbulanceData } from '../App';

interface SearchFiltersProps {
  selectedVehicle: string;
  setSelectedVehicle: (value: string) => void;
  dateFilter: string;
  setDateFilter: (value: string) => void;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  ambulances: AmbulanceData[];
}

export function SearchFilters({
  selectedVehicle,
  setSelectedVehicle,
  dateFilter,
  setDateFilter,
  searchQuery,
  setSearchQuery,
  ambulances
}: SearchFiltersProps) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'en-route':
        return 'text-green-600';
      case 'at-scene':
        return 'text-yellow-600';
      case 'standby':
        return 'text-blue-600';
      case 'offline':
        return 'text-slate-500';
      default:
        return 'text-slate-600';
    }
  };

  const getStatusDot = (status: string) => {
    switch (status) {
      case 'en-route':
        return 'bg-green-500';
      case 'at-scene':
        return 'bg-yellow-500';
      case 'standby':
        return 'bg-blue-500';
      case 'offline':
        return 'bg-slate-400';
      default:
        return 'bg-slate-400';
    }
  };

  return (
    <div className="bg-white border-b border-slate-300 px-6 py-3 shadow-md">
      <div className="flex items-center gap-3">
        {/* Search Bar */}
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search incidents, locations, or reports..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-10 pr-4 py-2 text-sm text-slate-900 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm"
          />
        </div>

        {/* Vehicle ID Filter */}
        <div className="relative">
          <Truck className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none z-10" />
          <select
            value={selectedVehicle}
            onChange={(e) => setSelectedVehicle(e.target.value)}
            className="bg-slate-50 border border-slate-300 rounded-lg pl-10 pr-8 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none cursor-pointer shadow-sm"
          >
            {ambulances.map((ambulance) => (
              <option key={ambulance.id} value={ambulance.id}>
                {ambulance.id} • {ambulance.status === 'en-route' ? 'En Route' : ambulance.status === 'at-scene' ? 'At Scene' : ambulance.status === 'standby' ? 'Standby' : 'Offline'}
              </option>
            ))}
          </select>
        </div>

        {/* Fleet Status Summary */}
        <div className="flex items-center gap-3 pl-3 border-l border-slate-300">
          <div className="flex items-center gap-1.5 bg-green-50 px-2 py-1 rounded">
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            <span className="text-xs text-green-700 font-medium">
              {ambulances.filter(a => a.status === 'en-route').length} En Route
            </span>
          </div>
          <div className="flex items-center gap-1.5 bg-blue-50 px-2 py-1 rounded">
            <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
            <span className="text-xs text-blue-700 font-medium">
              {ambulances.filter(a => a.status === 'standby').length} Standby
            </span>
          </div>
          <div className="flex items-center gap-1.5 bg-slate-100 px-2 py-1 rounded">
            <div className="w-2 h-2 bg-slate-400 rounded-full"></div>
            <span className="text-xs text-slate-600 font-medium">
              {ambulances.filter(a => a.status === 'offline').length} Offline
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
