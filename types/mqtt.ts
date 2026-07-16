export type MqttEvent = "START" | "SEQUENCE" | "LIVE" | "MOVING" | "ARRIVING" | "LEAVING" | "LEFT" | "PASS" | "COMPLETED" | "END";

export type MqttTopicType = "telemetry" | "event" | "seq";

export interface MqttLatLng {
  lat: number;
  lng: number;
}

export interface MqttNavigationPayload {
  origin?: MqttLatLng;
  target?: MqttLatLng;
  distance?: string;
  eta?: string;
}

export interface MqttControllerTarget {
  cid: string;
  distance?: number;
  eta?: number;
  status?: string;
  dist?: number;
  turn?: string;
  google_turn?: string;
  next_turn_distance?: number;
  speed_mps?: number;
  turn_threshold?: number;
  type?: number;
}

export interface MqttLiveUpdatePayload {
  topicType: MqttTopicType;
  user_id: string;
  session_id: string;
  hospital_id?: string;
  vehicle_id?: string;
  event: MqttEvent;
  timestamp: string;
  location?: MqttLatLng;
  lat?: number;
  lng?: number;
  bearing?: number;
  navigation?: MqttNavigationPayload;
  controller_id?: string;
  origin?: string;
  targets?: MqttControllerTarget[];
  status?: string;
  dist?: number;
  eta?: number;
  turn?: string;
  type?: number;
}
