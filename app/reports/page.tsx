"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest } from "@/lib/api";
import { AppHeader } from "@/components/AppHeader";
import { ReportSession, ReportSummary } from "@/types/report";
import { Hospital } from "@/types/hospital";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, MapPin, TrendingUp, BarChart3, Download, Search } from "lucide-react";
import * as XLSX from "xlsx";

export default function ReportsPage() {
  const router = useRouter();
  const { isAuthenticated, isInitializing, user: currentUser } = useAuth();
  const [reports, setReports] = useState<ReportSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [vehicleMap, setVehicleMap] = useState<Record<string, string>>({});
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedVehicle, setSelectedVehicle] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 5;

  useEffect(() => {
    if (isInitializing) return;
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }
    fetchReports();
  }, [isInitializing, isAuthenticated, router, vehicleMap, currentUser?.id]);

  useEffect(() => {
    if (isInitializing || !isAuthenticated) return;
    fetchVehicles();
  }, [isInitializing, isAuthenticated, currentUser?.id]);

  const fetchVehicles = async () => {
    try {
      const userId = currentUser?.id;
      if (!userId) {
        setVehicleMap({});
        return;
      }

      const response = await apiRequest<any[]>(`/vehicle/getAll/${userId}`, {
        method: "GET",
      });

      const nextMap: Record<string, string> = {};
      if (Array.isArray(response)) {
        response.forEach((vehicle: any) => {
          const id = vehicle.vehicleId ?? vehicle.id;
          if (id === undefined || id === null) return;
          const key = String(id);
          const vehicleNo = String(vehicle.vehicleNo ?? "").trim();
          if (vehicleNo) nextMap[key] = vehicleNo;
        });
      }

      setVehicleMap(nextMap);
    } catch (err) {
      console.error("Failed to fetch vehicles:", err);
      setVehicleMap({});
    }
  };

  const fetchReports = async () => {
    try {
      setIsLoading(true);
      const issuedBy = currentUser?.id;
      if (!issuedBy) {
        setReports([]);
        return;
      }

      const data = await apiRequest<any[]>(`/emergency-session/getAllEmergencySessions/${issuedBy}`, {
        method: "GET",
      });
      const hospitalsData = await apiRequest<Hospital[]>(`/hospital/getAllActive/${issuedBy}`, {
        method: "GET",
      });

      const normalizeDate = (value?: string) => {
        if (!value) return new Date().toISOString().slice(0, 10);
        const isoMatch = value.match(/^\d{4}-\d{2}-\d{2}/);
        if (isoMatch) return isoMatch[0];
        const parsed = new Date(value);
        if (!Number.isNaN(parsed.getTime())) {
          return parsed.toISOString().slice(0, 10);
        }
        return new Date().toISOString().slice(0, 10);
      };

      const parseDurationToMinutes = (value?: string) => {
        if (!value) return 0;
        const match = value.match(/(\d+(?:\.\d+)?)/);
        if (!match) return 0;
        return Number(match[1]);
      };

      const formatTime = (value?: string) => {
        if (!value) return "-";
        const hhmmss = value.match(/\b\d{2}:\d{2}:\d{2}\b/);
        if (hhmmss) return hhmmss[0];
        const parsed = new Date(value);
        if (!Number.isNaN(parsed.getTime())) {
          return parsed.toTimeString().slice(0, 8);
        }
        return value;
      };

      const TRANSPORT_MATCH_THRESHOLD_METERS = 100;

      const toFiniteNumber = (value: unknown) => {
        const num = Number(value);
        return Number.isFinite(num) ? num : undefined;
      };

      const hospitalsWithCoords = (Array.isArray(hospitalsData) ? hospitalsData : [])
        .map((hospital) => {
          const lat = toFiniteNumber((hospital as any).latitude ?? (hospital as any).lat);
          const lng = toFiniteNumber((hospital as any).longitude ?? (hospital as any).lng);
          if (lat === undefined || lng === undefined) return null;
          return {
            hospitalName: hospital.hospitalName,
            lat,
            lng,
          };
        })
        .filter(Boolean) as { hospitalName: string; lat: number; lng: number }[];

      const getDistanceMeters = (lat1: number, lng1: number, lat2: number, lng2: number) => {
        const toRad = (deg: number) => (deg * Math.PI) / 180;
        const earthRadiusMeters = 6371000;
        const dLat = toRad(lat2 - lat1);
        const dLng = toRad(lng2 - lng1);
        const a =
          Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return earthRadiusMeters * c;
      };

      const isTransportSession = (targetLat?: number, targetLng?: number) => {
        if (targetLat === undefined || targetLng === undefined) return false;
        return hospitalsWithCoords.some((hospital) => {
          const distance = getDistanceMeters(targetLat, targetLng, hospital.lat, hospital.lng);
          return distance <= TRANSPORT_MATCH_THRESHOLD_METERS;
        });
      };

      const mappedDataBase: ReportSession[] = Array.isArray(data)
        ? data.map((session: any) => {
            const sessionId = String(session.sessionId ?? session.emergencyId ?? session.id ?? "");
            const vehicleId = session.vehicleId ?? session.vehicle_id;
            const vehicleKey = vehicleId !== undefined && vehicleId !== null ? String(vehicleId) : "";
            const vehicleNo =
              session.vehicleNo ??
              (vehicleKey ? vehicleMap[vehicleKey] : undefined) ??
              (vehicleKey ? vehicleKey : undefined) ??
              "Unknown";
            const date = normalizeDate(session.date);
            const targetLat = toFiniteNumber(session.targetLatitude ?? session.targetLat);
            const targetLng = toFiniteNumber(session.targetLongitude ?? session.targetLng);
            const sessionType = isTransportSession(targetLat, targetLng) ? "transport" : "response";
            return {
              sessionId,
              incidentId: sessionId || "-",
              vehicleNo,
              date,
              startTime: formatTime(session.startTime ?? session.start_time),
              endTime: formatTime(session.endTime ?? session.end_time),
              totalTime: Number(session.totalTime ?? parseDurationToMinutes(session.duration) ?? 0),
              distance: Number(session.distance ?? 0),
              sessionType,
              startLocation: session.originLocation ?? "-",
              endLocation: session.targetLocation ?? "-",
              hospitalLocation: session.targetLocation ?? "-",
            };
          })
        : [];

      setReports(mappedDataBase);
    } catch (err) {
      console.error("Failed to fetch reports:", err);
      setReports([]);
    } finally {
      setIsLoading(false);
    }
  };

  // Filter and search
  const filteredReports = useMemo(() => {
    return reports.filter((report) => {
      const matchesSearch =
        report.incidentId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        report.vehicleNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
        report.startLocation.toLowerCase().includes(searchQuery.toLowerCase()) ||
        report.endLocation.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesVehicle = selectedVehicle === "all" || report.vehicleNo === selectedVehicle;
      
      const matchesDateFrom = !dateFrom || report.date >= dateFrom;
      const matchesDateTo = !dateTo || report.date <= dateTo;
      
      return matchesSearch && matchesVehicle && matchesDateFrom && matchesDateTo;
    });
  }, [reports, searchQuery, selectedVehicle, dateFrom, dateTo]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedVehicle, dateFrom, dateTo]);

  const totalPages = useMemo(() => {
    return Math.max(1, Math.ceil(filteredReports.length / pageSize));
  }, [filteredReports.length]);

  const pagedReports = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredReports.slice(start, start + pageSize);
  }, [filteredReports, currentPage]);

  // Calculate summary statistics
  const summary: ReportSummary = useMemo(() => {
    const uniqueIncidents = new Set(filteredReports.map(r => r.incidentId)).size;
    const totalTime = filteredReports.reduce((sum, r) => sum + r.totalTime, 0);
    const totalDistance = filteredReports.reduce((sum, r) => sum + r.distance, 0);
    
    return {
      totalIncidents: uniqueIncidents,
      avgTotalTime: uniqueIncidents > 0 ? totalTime / uniqueIncidents : 0,
      avgDistance: uniqueIncidents > 0 ? totalDistance / uniqueIncidents : 0,
      totalDistance,
      totalTime,
    };
  }, [filteredReports]);

  const sessionTypeCounts = useMemo(() => {
    const responseCount = filteredReports.filter((report) => report.sessionType === "response").length;
    const transportCount = filteredReports.filter((report) => report.sessionType === "transport").length;
    return { responseCount, transportCount };
  }, [filteredReports]);

  // Get unique vehicles for filter
  const uniqueVehicles = useMemo(() => {
    return Array.from(new Set(reports.map(r => r.vehicleNo)));
  }, [reports]);

  const handleExport = () => {
    if (filteredReports.length === 0) return;

    const rows = filteredReports.map((report) => ({
      "Incident ID": report.incidentId,
      Vehicle: report.vehicleNo,
      "Session Type": report.sessionType === "response" ? "Response" : "Transport",
      Date: report.date,
      "Start Time": report.startTime,
      "End Time": report.endTime,
      "Duration (min)": report.totalTime,
      "Distance (km)": report.distance,
      "Start Location": report.startLocation,
      "End Location": report.endLocation,
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Reports");

    const rangeLabel = `${dateFrom || "all"}_${dateTo || "all"}`.replace(/[^0-9A-Za-z_-]/g, "");
    XLSX.writeFile(workbook, `reports_${rangeLabel}.xlsx`);
  };

  if (isInitializing || !isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <AppHeader />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Page Header */}
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Reports Dashboard</h1>
          <p className="text-gray-600 mt-1">Track and analyze ambulance incident sessions</p>
        </div>

        {/* Summary Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Incidents</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summary.totalIncidents}</div>
              <p className="text-xs text-muted-foreground">
                Response: {sessionTypeCounts.responseCount} • Transport: {sessionTypeCounts.transportCount}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Session Time</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summary.avgTotalTime.toFixed(1)} min</div>
              <p className="text-xs text-muted-foreground">Average across response + transport</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Distance</CardTitle>
              <MapPin className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summary.avgDistance.toFixed(1)} km</div>
              <p className="text-xs text-muted-foreground">Average per incident</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Distance</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summary.totalDistance.toFixed(1)} km</div>
              <p className="text-xs text-muted-foreground">All sessions combined</p>
            </CardContent>
          </Card>
        </div>

        {/* Filters and Search */}
        <Card>
          <CardHeader>
            <CardTitle>Past Reports</CardTitle>
            <CardDescription>View and filter incident session history</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col md:flex-row gap-4 mb-6">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by incident ID, vehicle, location..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>

              {/* Vehicle Filter */}
              <select
                value={selectedVehicle}
                onChange={(e) => setSelectedVehicle(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Vehicles</option>
                {uniqueVehicles.map((vehicle) => (
                  <option key={vehicle} value={vehicle}>{vehicle}</option>
                ))}
              </select>

              {/* Date From */}
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <Input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-40"
                />
              </div>

              {/* Date To */}
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">to</span>
                <Input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-40"
                />
              </div>

              {/* Export Button */}
              <Button
                variant="outline"
                className="whitespace-nowrap"
                onClick={handleExport}
                disabled={filteredReports.length === 0}
              >
                <Download className="h-4 w-4 mr-2" />
                Export
              </Button>
            </div>

            {/* Reports Table */}
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader className="bg-muted">
                  <TableRow>
                    <TableHead>Incident ID</TableHead>
                    <TableHead>Vehicle</TableHead>
                    <TableHead>Session Type</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Start Time</TableHead>
                    <TableHead>End Time</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Distance</TableHead>
                    <TableHead>Route</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    <TableRow>
                      <TableCell colSpan={9} className="h-24 text-center">
                        <div className="flex items-center justify-center">
                          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                          <span className="ml-2">Loading reports...</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : filteredReports.length > 0 ? (
                    pagedReports.map((report, index) => (
                      <TableRow key={`${report.sessionId}-${index}`}>
                        <TableCell className="font-medium">{report.incidentId}</TableCell>
                        <TableCell>{report.vehicleNo}</TableCell>
                        <TableCell>
                          <Badge variant={report.sessionType === "response" ? "default" : "secondary"}>
                            {report.sessionType === "response" ? "Response" : "Transport"}
                          </Badge>
                        </TableCell>
                        <TableCell>{report.date}</TableCell>
                        <TableCell>{report.startTime}</TableCell>
                        <TableCell>{report.endTime}</TableCell>
                        <TableCell>{report.totalTime} min</TableCell>
                        <TableCell>{report.distance} km</TableCell>
                        <TableCell className="text-sm">
                          <div className="flex items-center gap-1">
                            <span className="truncate max-w-[120px]" title={report.startLocation}>
                              {report.startLocation}
                            </span>
                            <span>→</span>
                            <span className="truncate max-w-[120px]" title={report.endLocation}>
                              {report.endLocation}
                            </span>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={9} className="h-24 text-center text-muted-foreground">
                        No reports found
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <div className="text-sm text-muted-foreground">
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
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
