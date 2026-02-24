"use client";

import { useState, useMemo, useEffect } from 'react';
import { FileText, Download, Calendar, Filter, X } from 'lucide-react';
import * as XLSX from 'xlsx';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { apiRequest } from '@/lib/api';

interface PastReportsProps {
  vehicleId: string;
  onClose: () => void;
  showHospitalFilter?: boolean;
  reports?: ConsolidatedReport[];
}

interface ReportLeg {
  id: string;
  vehicleId: string;
  missionId: string;
  date: string;
  startTime: string;
  endTime: string;
  totalTime: string;
  distance: string;
  hospital: string;
  legType: 'to-scene' | 'to-hospital';
}

interface ConsolidatedReport {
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

function timeToMinutes(timeStr: string): number {
  const [minutes, seconds] = timeStr.split(':').map(Number);
  return minutes + seconds / 60;
}

function minutesToTimeString(minutes: number): string {
  const mins = Math.floor(minutes);
  const secs = Math.round((minutes - mins) * 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function distanceToKm(distStr: string): number {
  return parseFloat(distStr.replace(' km', ''));
}

function normalizeDate(value?: string): string {
  if (!value) return new Date().toISOString().slice(0, 10);
  const isoMatch = value.match(/^\d{4}-\d{2}-\d{2}/);
  if (isoMatch) return isoMatch[0];
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

export function PastReports({ vehicleId, onClose, showHospitalFilter = true, reports = [] }: PastReportsProps) {
  const { isAuthenticated, user: currentUser } = useAuth();
  const [fetchedReports, setFetchedReports] = useState<ConsolidatedReport[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [dateFilter, setDateFilter] = useState('');
  const [hospitalFilter, setHospitalFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  const allConsolidatedReports = useMemo(() => {
    if (reports.length > 0) {
      return reports;
    }
    return fetchedReports;
  }, [reports, fetchedReports]);

  useEffect(() => {
    const fetchReports = async () => {
      if (!isAuthenticated) return;
      const issuedBy = currentUser?.id;
      if (!issuedBy) {
        setFetchedReports([]);
        return;
      }

      try {
        setIsLoading(true);
        const data = await apiRequest<any[]>(`/emergency-session/getAllEmergencySessions/${issuedBy}`, {
          method: 'GET',
        });

        const parseDurationToMinutes = (value?: string) => {
          if (!value) return 0;
          const match = value.match(/(\d+(?:\.\d+)?)/);
          if (!match) return 0;
          return Number(match[1]);
        };

        const formatTime = (value?: string) => {
          if (!value) return '-';
          const hhmmss = value.match(/\b\d{2}:\d{2}:\d{2}\b/);
          if (hhmmss) return hhmmss[0];
          const parsed = new Date(value);
          if (!Number.isNaN(parsed.getTime())) {
            return parsed.toTimeString().slice(0, 8);
          }
          return value;
        };

        const mapped: ConsolidatedReport[] = Array.isArray(data)
          ? data.map((session: any) => {
              const sessionId = String(session.sessionId ?? session.emergencyId ?? session.id ?? '-');
              const vehicleKey = String(session.vehicleId ?? session.vehicle_id ?? session.vehicleNo ?? '').trim();
              const date = normalizeDate(session.date);
              const durationMinutes = Number(session.totalTime ?? parseDurationToMinutes(session.duration) ?? 0);
              const distance = Number(session.distance ?? 0);
              return {
                missionId: sessionId,
                incidentId: sessionId,
                vehicleId: vehicleKey,
                date,
                startTime: formatTime(session.startTime ?? session.start_time),
                endTime: formatTime(session.endTime ?? session.end_time),
                totalTime: minutesToTimeString(durationMinutes),
                distance: Number.isFinite(distance) ? `${distance.toFixed(1)} km` : '0.0 km',
                hospital: session.targetLocation ?? '-',
              };
            })
          : [];

        setFetchedReports(mapped);
      } catch (err) {
        console.error('Failed to fetch past reports:', err);
        setFetchedReports([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchReports();
  }, [isAuthenticated, currentUser?.id]);

  const uniqueDates = useMemo(() => {
    const dates = Array.from(new Set(allConsolidatedReports.map(r => r.date))).sort().reverse();
    return dates;
  }, [allConsolidatedReports]);

  const uniqueHospitals = useMemo(() => {
    const hospitals = Array.from(new Set(allConsolidatedReports.map(r => r.hospital))).sort();
    return hospitals;
  }, [allConsolidatedReports]);

  const filteredReports = useMemo(() => {
    return allConsolidatedReports.filter((report) => {
      const matchesVehicle = !vehicleId || report.vehicleId === vehicleId;
      const matchesDate = !dateFilter || report.date === dateFilter;
      const matchesHospital = !showHospitalFilter || !hospitalFilter || report.hospital === hospitalFilter;
      return matchesVehicle && matchesDate && matchesHospital;
    });
  }, [allConsolidatedReports, vehicleId, dateFilter, hospitalFilter, showHospitalFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [vehicleId, dateFilter, hospitalFilter, showHospitalFilter, allConsolidatedReports.length]);

  const totalPages = useMemo(() => {
    return Math.max(1, Math.ceil(filteredReports.length / pageSize));
  }, [filteredReports.length]);

  const pagedReports = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredReports.slice(start, start + pageSize);
  }, [filteredReports, currentPage]);

  const stats = useMemo(() => {
    if (filteredReports.length === 0) {
      return {
        avgTotalTime: '0:00',
        avgDistance: '0.0',
        totalIncidents: 0,
      };
    }

    const totalMinutes = filteredReports.reduce((sum, report) => {
      return sum + timeToMinutes(report.totalTime);
    }, 0);

    const totalDistance = filteredReports.reduce((sum, report) => {
      return sum + distanceToKm(report.distance);
    }, 0);

    const avgMinutes = totalMinutes / filteredReports.length;
    const avgDist = (totalDistance / filteredReports.length).toFixed(1);

    return {
      avgTotalTime: minutesToTimeString(avgMinutes),
      avgDistance: avgDist,
      totalIncidents: filteredReports.length,
    };
  }, [filteredReports]);

  const handleExport = () => {
    if (filteredReports.length === 0) return;

    const rows = filteredReports.map((report) => ({
      'Incident ID': report.incidentId,
      Date: report.date,
      'Start Time': report.startTime,
      'End Time': report.endTime,
      'Total Time': report.totalTime,
      Distance: report.distance,
      Hospital: report.hospital,
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Past Reports');

    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `past-reports-${dateStamp}.xlsx`;
    XLSX.writeFile(workbook, filename, { bookType: 'xlsx' });
  };

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Header */}
      <div className="flex-shrink-0 p-4 border-b border-slate-200 bg-gradient-to-r from-blue-50 to-white">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-bold text-slate-900">Past Reports</h2>
            <span className="text-sm text-slate-600">({filteredReports.length} incidents)</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="default"
              size="sm"
              className="bg-blue-600 hover:bg-blue-700 text-white"
              onClick={handleExport}
              disabled={filteredReports.length === 0}
            >
              <Download className="w-4 h-4 mr-2" />
              Export Excel
            </Button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              title="Close"
            >
              <X className="w-5 h-5 text-slate-600" />
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-500" />
            <span className="text-sm font-medium text-slate-700">Filters:</span>
          </div>

          {/* Date Filter */}
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none z-10" />
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="bg-white border border-slate-300 rounded-lg pl-9 pr-8 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none cursor-pointer shadow-sm"
            >
              <option value="">All Dates</option>
              {uniqueDates.map((date) => (
                <option key={date} value={date}>
                  {date}
                </option>
              ))}
            </select>
          </div>

          {/* Hospital Filter */}
          {showHospitalFilter && (
            <div className="relative">
              <select
                value={hospitalFilter}
                onChange={(e) => setHospitalFilter(e.target.value)}
                className="bg-white border border-slate-300 rounded-lg px-3 pr-8 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none cursor-pointer shadow-sm"
              >
                <option value="">All Hospitals</option>
                {uniqueHospitals.map((hospital) => (
                  <option key={hospital} value={hospital}>
                    {hospital}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Clear Filters */}
          {(dateFilter || (showHospitalFilter && hospitalFilter)) && (
            <button
              onClick={() => {
                setDateFilter('');
                setHospitalFilter('');
              }}
              className="text-sm text-blue-600 hover:text-blue-700 font-medium transition-colors"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto bg-slate-50">
        <table className="w-full">
          <thead className="bg-white border-b-2 border-slate-300 sticky top-0 z-10">
            <tr>
              <th className="text-left px-4 py-3 text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                Incident ID
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                Date
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                Start Time
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                End Time
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                Total Time
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                Distance
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                Hospital
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-500">
                  Loading reports...
                </td>
              </tr>
            ) : filteredReports.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-500">
                  No reports found for the selected filters
                </td>
              </tr>
            ) : (
              pagedReports.map((report) => (
                <tr key={report.incidentId} className="hover:bg-blue-50 transition-colors">
                  <td className="px-4 py-3 text-sm">
                    <span className="font-mono text-blue-600 font-semibold">{report.incidentId}</span>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-700 whitespace-nowrap">{report.date}</td>
                  <td className="px-4 py-3 text-sm text-slate-700 whitespace-nowrap font-medium">{report.startTime}</td>
                  <td className="px-4 py-3 text-sm text-slate-700 whitespace-nowrap font-medium">{report.endTime}</td>
                  <td className="px-4 py-3 text-sm">
                    <span className="text-green-600 font-semibold whitespace-nowrap">{report.totalTime}</span>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-700 whitespace-nowrap font-medium">{report.distance}</td>
                  <td className="px-4 py-3 text-sm text-slate-700 whitespace-nowrap">{report.hospital}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Summary Footer */}
      <div className="border-t-2 border-slate-300 bg-gradient-to-r from-slate-50 to-white p-4 flex-shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div className="text-sm text-slate-600">
            Page {currentPage} of {totalPages}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              Next
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center bg-white rounded-lg p-3 border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-600 mb-1 font-medium uppercase tracking-wide">Avg Total Time</div>
            <div className="text-xl font-bold text-green-600">{stats.avgTotalTime}</div>
          </div>
          <div className="text-center bg-white rounded-lg p-3 border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-600 mb-1 font-medium uppercase tracking-wide">Avg Distance</div>
            <div className="text-xl font-bold text-blue-600">{stats.avgDistance} km</div>
          </div>
          <div className="text-center bg-white rounded-lg p-3 border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-600 mb-1 font-medium uppercase tracking-wide">Total Incidents</div>
            <div className="text-xl font-bold text-slate-900">{stats.totalIncidents}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
