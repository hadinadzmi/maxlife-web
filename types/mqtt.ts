export type MqttEvent = "MOVING" | "ARRIVING" | "PASS" | "COMPLETED";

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

export interface MqttLiveUpdatePayload {
  user_id: string;
  session_id: string;
  event: MqttEvent;
  timestamp: string;
  location?: MqttLatLng;
  bearing?: number;
  navigation?: MqttNavigationPayload;
  controller_id?: string;
}
