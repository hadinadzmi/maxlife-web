export interface ReportSession {
  sessionId: string;
  incidentId: string;
  vehicleNo: string;
  date: string;
  startTime: string;
  endTime: string;
  totalTime: number; // in minutes
  distance: number; // in km
  sessionType: "response" | "transport"; // response = ambulance to incident, transport = incident to hospital
  startLocation: string;
  endLocation: string;
  hospitalLocation?: string;
}

export interface ReportSummary {
  totalIncidents: number;
  avgTotalTime: number; // in minutes
  avgDistance: number; // in km
  totalDistance: number;
  totalTime: number;
}
