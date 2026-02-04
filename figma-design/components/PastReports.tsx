import { FileText, Download, Eye, Calendar, Clock, MapPin, X } from 'lucide-react';

interface PastReportsProps {
  vehicleId: string;
  onClose: () => void;
}

interface Report {
  id: string;
  vehicleId: string;
  incidentType: string;
  startTime: string;
  arrivalAtScene: string;
  arrivalAtHospital: string;
  responseTime: string;
  transportTime: string;
  totalTime: string;
  distance: string;
  patientStatus: string;
  hospital: string;
  date: string;
}

const mockReports: Report[] = [
  {
    id: 'INC-2026-0123',
    vehicleId: 'AMB-001',
    incidentType: 'Cardiac Arrest',
    startTime: '14:23:15',
    arrivalAtScene: '14:31:42',
    arrivalAtHospital: '14:45:18',
    responseTime: '8:27',
    transportTime: '13:36',
    totalTime: '22:03',
    distance: '4.2 km',
    patientStatus: 'Stable',
    hospital: 'Hospital Kuala Lumpur',
    date: '2026-01-23',
  },
  {
    id: 'INC-2026-0122',
    vehicleId: 'AMB-001',
    incidentType: 'Vehicle Accident',
    startTime: '11:15:30',
    arrivalAtScene: '11:22:45',
    arrivalAtHospital: '11:38:20',
    responseTime: '7:15',
    transportTime: '15:35',
    totalTime: '22:50',
    distance: '3.8 km',
    patientStatus: 'Critical',
    hospital: 'Gleneagles Hospital KL',
    date: '2026-01-23',
  },
  {
    id: 'INC-2026-0121',
    vehicleId: 'AMB-001',
    incidentType: 'Fall Injury',
    startTime: '08:45:12',
    arrivalAtScene: '08:51:30',
    arrivalAtHospital: '09:08:45',
    responseTime: '6:18',
    transportTime: '17:15',
    totalTime: '23:33',
    distance: '5.1 km',
    patientStatus: 'Moderate',
    hospital: 'Pantai Hospital KL',
    date: '2026-01-23',
  },
  {
    id: 'INC-2026-0120',
    vehicleId: 'AMB-001',
    incidentType: 'Respiratory Distress',
    startTime: '22:30:45',
    arrivalAtScene: '22:38:20',
    arrivalAtHospital: '22:52:10',
    responseTime: '7:35',
    transportTime: '13:50',
    totalTime: '21:25',
    distance: '3.9 km',
    patientStatus: 'Stable',
    hospital: 'Hospital Kuala Lumpur',
    date: '2026-01-22',
  },
  {
    id: 'INC-2026-0119',
    vehicleId: 'AMB-001',
    incidentType: 'Stroke',
    startTime: '19:12:00',
    arrivalAtScene: '19:18:42',
    arrivalAtHospital: '19:34:15',
    responseTime: '6:42',
    transportTime: '15:33',
    totalTime: '22:15',
    distance: '4.5 km',
    patientStatus: 'Critical',
    hospital: 'Gleneagles Hospital KL',
    date: '2026-01-22',
  },
];

export function PastReports({ vehicleId, onClose }: PastReportsProps) {
  const filteredReports = mockReports.filter((report) => report.vehicleId === vehicleId);

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-slate-200 flex-shrink-0 bg-gradient-to-r from-blue-50 to-white">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-blue-600" />
          <h2 className="text-base font-bold text-slate-900">Past Reports</h2>
          <span className="text-sm text-slate-600">({filteredReports.length} records)</span>
        </div>
        <div className="flex items-center gap-2">
          <button className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors text-white shadow-md">
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button 
            onClick={onClose}
            className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-slate-600" />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto bg-slate-50">
        <table className="w-full">
          <thead className="bg-white border-b border-slate-200 sticky top-0 z-10">
            <tr>
              <th className="text-left px-3 py-2 text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                Incident ID
              </th>
              <th className="text-left px-3 py-2 text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                Type
              </th>
              <th className="text-left px-3 py-2 text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                <div className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  Start Time
                </div>
              </th>
              <th className="text-left px-3 py-2 text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                <div className="flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  Arrival at Scene
                </div>
              </th>
              <th className="text-left px-3 py-2 text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                <div className="flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  Arrival at Hospital
                </div>
              </th>
              <th className="text-left px-3 py-2 text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                Response Time
              </th>
              <th className="text-left px-3 py-2 text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                Transport Time
              </th>
              <th className="text-left px-3 py-2 text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                Total Time
              </th>
              <th className="text-left px-3 py-2 text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                Distance
              </th>
              <th className="text-left px-3 py-2 text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                Patient Status
              </th>
              <th className="text-left px-3 py-2 text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                Hospital
              </th>
              <th className="text-left px-3 py-2 text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                Date
              </th>
              <th className="text-left px-3 py-2 text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {filteredReports.map((report) => (
              <tr key={report.id} className="hover:bg-blue-50 transition-colors">
                <td className="px-3 py-2 text-sm">
                  <span className="font-mono text-blue-600 font-medium">{report.id}</span>
                </td>
                <td className="px-3 py-2 text-sm text-slate-700">
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-slate-100 text-slate-700 border border-slate-200">
                    {report.incidentType}
                  </span>
                </td>
                <td className="px-3 py-2 text-sm text-slate-700 whitespace-nowrap">{report.startTime}</td>
                <td className="px-3 py-2 text-sm text-slate-700 whitespace-nowrap">{report.arrivalAtScene}</td>
                <td className="px-3 py-2 text-sm text-slate-700 whitespace-nowrap">{report.arrivalAtHospital}</td>
                <td className="px-3 py-2 text-sm">
                  <span className="text-green-600 font-semibold whitespace-nowrap">{report.responseTime}</span>
                </td>
                <td className="px-3 py-2 text-sm text-slate-700 whitespace-nowrap">{report.transportTime}</td>
                <td className="px-3 py-2 text-sm text-slate-700 whitespace-nowrap">{report.totalTime}</td>
                <td className="px-3 py-2 text-sm text-slate-600 whitespace-nowrap">{report.distance}</td>
                <td className="px-3 py-2 text-sm">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium whitespace-nowrap ${
                      report.patientStatus === 'Critical'
                        ? 'bg-red-100 text-red-700 border border-red-200'
                        : report.patientStatus === 'Stable'
                        ? 'bg-green-100 text-green-700 border border-green-200'
                        : 'bg-yellow-100 text-yellow-700 border border-yellow-200'
                    }`}
                  >
                    {report.patientStatus}
                  </span>
                </td>
                <td className="px-3 py-2 text-sm text-slate-700 whitespace-nowrap">{report.hospital}</td>
                <td className="px-3 py-2 text-sm text-slate-600 whitespace-nowrap">
                  <div className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {report.date}
                  </div>
                </td>
                <td className="px-3 py-2 text-sm">
                  <button className="text-blue-600 hover:text-blue-700 transition-colors">
                    <Eye className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Summary Footer */}
      <div className="border-t border-slate-200 bg-white p-3 flex-shrink-0">
        <div className="grid grid-cols-5 gap-3">
          <div className="text-center bg-slate-50 rounded-lg p-2 border border-slate-200">
            <div className="text-xs text-slate-600 mb-0.5 font-medium">Avg Response Time</div>
            <div className="text-base font-bold text-green-600">7:11</div>
          </div>
          <div className="text-center bg-slate-50 rounded-lg p-2 border border-slate-200">
            <div className="text-xs text-slate-600 mb-0.5 font-medium">Avg Transport Time</div>
            <div className="text-base font-bold text-slate-900">15:10</div>
          </div>
          <div className="text-center bg-slate-50 rounded-lg p-2 border border-slate-200">
            <div className="text-xs text-slate-600 mb-0.5 font-medium">Avg Total Time</div>
            <div className="text-base font-bold text-slate-900">22:25</div>
          </div>
          <div className="text-center bg-slate-50 rounded-lg p-2 border border-slate-200">
            <div className="text-xs text-slate-600 mb-0.5 font-medium">Avg Distance</div>
            <div className="text-base font-bold text-slate-900">4.3 km</div>
          </div>
          <div className="text-center bg-slate-50 rounded-lg p-2 border border-slate-200">
            <div className="text-xs text-slate-600 mb-0.5 font-medium">Total Incidents</div>
            <div className="text-base font-bold text-blue-600">{filteredReports.length}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
