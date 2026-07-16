"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import mqtt from "mqtt";
import type { MqttClient } from "mqtt";
import { MqttControllerTarget, MqttEvent, MqttLiveUpdatePayload, MqttTopicType } from "@/types/mqtt";

const MQTT_BROKER_URL = process.env.NEXT_PUBLIC_MQTT_BROKER_URL ?? "ws://192.168.4.85:8083/mqtt";
const MQTT_TOPIC_PREFIX = process.env.NEXT_PUBLIC_MQTT_TOPIC_PREFIX ?? "maxlife/v1";
const MQTT_USERNAME = process.env.NEXT_PUBLIC_MQTT_USERNAME;
const MQTT_PASSWORD = process.env.NEXT_PUBLIC_MQTT_PASSWORD;
const MQTT_CLIENT_ID = process.env.NEXT_PUBLIC_MQTT_CLIENT_ID;
const MQTT_DEBUG = process.env.NEXT_PUBLIC_MQTT_DEBUG === "true";

function mqttDebugLog(...args: unknown[]) {
  if (!MQTT_DEBUG) return;
  console.log("[MQTT]", ...args);
}

function unwrapQuotedString(input: unknown): string | undefined {
  if (input === undefined || input === null) return undefined;
  let value = String(input).trim();

  // Some production payloads include nested quotes, e.g. "\"1\"".
  for (let i = 0; i < 3; i += 1) {
    const wrappedInDouble = value.startsWith('"') && value.endsWith('"');
    const wrappedInSingle = value.startsWith("'") && value.endsWith("'");
    if (!wrappedInDouble && !wrappedInSingle) break;
    value = value.slice(1, -1).trim();
  }

  return value || undefined;
}

function getAnyProp(input: unknown, keys: string[]): unknown {
  if (!input || typeof input !== "object") return undefined;
  const source = input as Record<string, unknown>;

  for (const key of keys) {
    if (source[key] !== undefined) return source[key];
  }

  return undefined;
}

function isValidLatLng(input: unknown): input is { lat: number; lng: number } {
  const lat = parseNumber(getAnyProp(input, ["lat", "latitude", "Lat", "LAT", "Latitude"]));
  const lng = parseNumber(getAnyProp(input, ["lng", "lon", "longitude", "Lng", "LNG", "Longitude", "Lon", "_g"]));
  if (lat === undefined || lng === undefined) return false;
  return Number.isFinite(lat) && Number.isFinite(lng);
}

function extractLatLng(input: unknown): { lat: number; lng: number } | undefined {
  if (!input || typeof input !== "object") return undefined;

  const latCandidate = parseNumber(getAnyProp(input, ["lat", "latitude", "Lat", "LAT", "Latitude"]));
  const lngCandidate = parseNumber(getAnyProp(input, ["lng", "lon", "longitude", "Lng", "LNG", "Longitude", "Lon", "_g"]));

  if (latCandidate === undefined || lngCandidate === undefined) {
    return undefined;
  }

  return { lat: latCandidate, lng: lngCandidate };
}

function parseTopicType(topic: string): MqttTopicType | null {
  if (topic.endsWith("/telemetry")) return "telemetry";
  if (topic.endsWith("/event")) return "event";
  if (topic.endsWith("/seq")) return "seq";
  return null;
}

function parseNumber(input: unknown): number | undefined {
  const normalized = unwrapQuotedString(input);
  if (normalized === undefined) return undefined;
  const next = Number(normalized);
  return Number.isFinite(next) ? next : undefined;
}

function parseJsonPayload(rawPayload: string): Record<string, unknown> | null {
  try {
    let parsed: unknown = JSON.parse(rawPayload);

    if (typeof parsed === "string") {
      parsed = JSON.parse(parsed);
    }

    if (!parsed || typeof parsed !== "object") return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function parseControllerTargets(input: unknown): MqttControllerTarget[] | undefined {
  if (!Array.isArray(input)) return undefined;

  const targets: MqttControllerTarget[] = [];

  input.forEach((item) => {
    if (typeof item === "string") {
      const cid = unwrapQuotedString(item);
      if (!cid) return;
      targets.push({ cid });
      return;
    }

    if (!item || typeof item !== "object") return;

    const cid = unwrapQuotedString((item as { cid?: unknown }).cid);
    if (!cid) return;

    targets.push({
      cid,
      distance: parseNumber((item as { distance?: unknown }).distance),
      eta: parseNumber((item as { eta?: unknown }).eta),
      status:
        unwrapQuotedString((item as { status?: unknown }).status),
      dist: parseNumber((item as { dist?: unknown }).dist),
      turn:
        unwrapQuotedString((item as { turn?: unknown }).turn),
      google_turn:
        unwrapQuotedString((item as { google_turn?: unknown }).google_turn),
      next_turn_distance: parseNumber((item as { next_turn_distance?: unknown }).next_turn_distance),
      speed_mps: parseNumber((item as { speed_mps?: unknown }).speed_mps),
      turn_threshold: parseNumber((item as { turn_threshold?: unknown }).turn_threshold),
      type: parseNumber((item as { type?: unknown }).type),
    });
  });

  return targets.length > 0 ? targets : undefined;
}

function parseMqttEvent(input: unknown): MqttEvent {
  const normalized = String(unwrapQuotedString(input) ?? "").trim().toUpperCase();
  switch (normalized) {
    case "START":
      return "START";
    case "SEQUENCE":
      return "SEQUENCE";
    case "LIVE":
      return "LIVE";
    case "MOVING":
      return "MOVING";
    case "ARRIVING":
      return "ARRIVING";
    case "LEAVING":
      return "LEAVING";
    case "LEFT":
      return "LEFT";
    case "PASS":
      return "PASS";
    case "COMPLETED":
      return "COMPLETED";
    case "END":
      return "END";
    default:
      return "MOVING";
  }
}

function parseLiveUpdatePayload(rawPayload: string, topicType: MqttTopicType): MqttLiveUpdatePayload | null {
  try {
    const parsed = parseJsonPayload(rawPayload) as Partial<MqttLiveUpdatePayload> | null;
    if (!parsed) return null;

    const directLocation = extractLatLng(parsed);
    const nestedLocation = isValidLatLng(parsed.location)
      ? parsed.location
      : extractLatLng(parsed.location);
    const resolvedLocation = nestedLocation ?? directLocation;

    const hasStructuredFields =
      Boolean(parsed.user_id) && Boolean(parsed.session_id) && Boolean(parsed.event) && Boolean(parsed.timestamp);

    if (!hasStructuredFields && !resolvedLocation) return null;

    const sequenceTargets = parseControllerTargets(
      getAnyProp(parsed, ["targets", "controllers", "sequence", "controller_sequence"])
    );

    return {
      topicType,
      user_id: unwrapQuotedString(parsed.user_id) ?? "telemetry",
      session_id: unwrapQuotedString(parsed.session_id) ?? "telemetry",
      hospital_id: unwrapQuotedString(parsed.hospital_id),
      vehicle_id: unwrapQuotedString(parsed.vehicle_id),
      event: parseMqttEvent(parsed.event),
      timestamp: unwrapQuotedString(parsed.timestamp) ?? String(Date.now()),
      location: resolvedLocation,
      lat: resolvedLocation?.lat,
      lng: resolvedLocation?.lng,
      bearing: parseNumber(parsed.bearing),
      navigation: {
        origin: extractLatLng(parsed.navigation?.origin),
        target: extractLatLng(parsed.navigation?.target),
        distance:
          parsed.navigation?.distance !== undefined ? unwrapQuotedString(parsed.navigation.distance) : undefined,
        eta: parsed.navigation?.eta !== undefined ? unwrapQuotedString(parsed.navigation.eta) : undefined,
      },
      controller_id: unwrapQuotedString(parsed.controller_id),
      origin: unwrapQuotedString(parsed.origin),
      targets: sequenceTargets,
      status: unwrapQuotedString(parsed.status),
      dist: parseNumber(parsed.dist),
      eta: parseNumber(parsed.eta),
      turn: unwrapQuotedString(parsed.turn),
      type: parseNumber(parsed.type),
    };
  } catch {
    return null;
  }
}

interface UseLiveVehicleUpdatesParams {
  hospitalId?: string | number;
  vehicleId?: string | number;
}

export function useLiveVehicleUpdates(params?: UseLiveVehicleUpdatesParams) {
  const [latestMessage, setLatestMessage] = useState<MqttLiveUpdatePayload | null>(null);
  const [latestTelemetryMessage, setLatestTelemetryMessage] = useState<MqttLiveUpdatePayload | null>(null);
  const [latestEventMessage, setLatestEventMessage] = useState<MqttLiveUpdatePayload | null>(null);
  const [latestSequenceMessage, setLatestSequenceMessage] = useState<MqttLiveUpdatePayload | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clientRef = useRef<MqttClient | null>(null);
  const manualDisconnectRef = useRef(false);

  const normalizedHospitalId = useMemo(() => {
    const raw = params?.hospitalId;
    if (raw === undefined || raw === null) return undefined;
    const next = String(raw).trim();
    return next || undefined;
  }, [params?.hospitalId]);

  const normalizedVehicleId = useMemo(() => {
    const raw = params?.vehicleId;
    if (raw === undefined || raw === null) return undefined;
    const next = String(raw).trim();
    return next || undefined;
  }, [params?.vehicleId]);


  // Vehicle topics:
  // - maxlife/v1/{hospital_id}/{vehicle_id}/telemetry
  // - maxlife/v1/{hospital_id}/{vehicle_id}/event
  // - maxlife/v1/{hospital_id}/{vehicle_id}/seq
  const resolvedTopics = useMemo(() => {
    if (!normalizedHospitalId || !normalizedVehicleId) return [] as string[];
    const base = `${MQTT_TOPIC_PREFIX}/${normalizedHospitalId}/${normalizedVehicleId}`;
    return [`${base}/telemetry`, `${base}/event`, `${base}/seq`];
  }, [normalizedHospitalId, normalizedVehicleId]);

  const isConfigured = useMemo(() => {
    const hasPlaceholderBroker =
      !MQTT_BROKER_URL ||
      MQTT_BROKER_URL.includes("<") ||
      MQTT_BROKER_URL.includes("replace");

    const hasPlaceholderTopicPrefix =
      !MQTT_TOPIC_PREFIX || MQTT_TOPIC_PREFIX.includes("<") || MQTT_TOPIC_PREFIX.includes("replace");

    const hasTargetTopic = resolvedTopics.length > 0;

    return !hasPlaceholderBroker && !hasPlaceholderTopicPrefix && hasTargetTopic;
  }, [resolvedTopics]);

  const resolvedClientId = useMemo(() => {
    const base = (MQTT_CLIENT_ID || "maxlife-web").trim();
    const tabSuffix = Math.random().toString(16).slice(2, 8);
    return `${base}-${tabSuffix}`;
  }, []);

  const disconnectClient = (force = true) => {
    const client = clientRef.current;
    if (!client) return;
    manualDisconnectRef.current = true;
    client.end(force);
    clientRef.current = null;
    setIsConnected(false);
    setIsSubscribed(false);
  };

  useEffect(() => {
    setLatestMessage(null);
    setLatestTelemetryMessage(null);
    setLatestEventMessage(null);
    setLatestSequenceMessage(null);
  }, [resolvedTopics]);

  useEffect(() => {
    if (!isConfigured) return;

    manualDisconnectRef.current = false;

    setError(null);
    mqttDebugLog("Connecting", { broker: MQTT_BROKER_URL, topics: resolvedTopics, clientId: resolvedClientId });

    const nextClient = mqtt.connect(MQTT_BROKER_URL, {
      reconnectPeriod: 1000,
      connectTimeout: 4000,
      clean: true,
      clientId: resolvedClientId,
      username: MQTT_USERNAME,
      password: MQTT_PASSWORD,
    });
    clientRef.current = nextClient;

    const handleConnect = () => {
      setIsConnected(true);
      setError(null);
      mqttDebugLog("Connected");
      nextClient.subscribe(resolvedTopics, { qos: 0 }, (subscriptionError) => {
        if (subscriptionError) {
          setError(`MQTT subscribe failed: ${subscriptionError.message}`);
          mqttDebugLog("Subscribe failed", subscriptionError.message);
          return;
        }
        setIsSubscribed(true);
        mqttDebugLog("Subscribed", { topics: resolvedTopics, qos: 0 });
      });
    };

    const handleReconnect = () => {
      mqttDebugLog("Reconnecting");
    };

    const handleClose = () => {
      setIsConnected(false);
      setIsSubscribed(false);
      mqttDebugLog(manualDisconnectRef.current ? "Disconnected (manual)" : "Disconnected");
    };

    const handleError = (mqttError: Error) => {
      setError(`MQTT error: ${mqttError.message}`);
      mqttDebugLog("Error", mqttError.message);
    };

    const handleMessage = (topic: string, payloadBuffer: Buffer) => {
      const rawPayload = payloadBuffer.toString();
      const topicType = parseTopicType(topic);
      mqttDebugLog("Message received", { topic, payload: rawPayload });
      if (!topicType) return;

      const parsed = parseLiveUpdatePayload(rawPayload, topicType);
      if (!parsed) return;

      setLatestMessage(parsed);
      if (topicType === "telemetry") {
        setLatestTelemetryMessage(parsed);
        return;
      }

      if (topicType === "seq") {
        setLatestSequenceMessage(parsed);
        return;
      }

      setLatestEventMessage(parsed);
    };

    nextClient.on("connect", handleConnect);
    nextClient.on("reconnect", handleReconnect);
    nextClient.on("close", handleClose);
    nextClient.on("error", handleError);
    nextClient.on("message", handleMessage);

    const handleBeforeUnload = () => {
      disconnectClient(true);
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === "maxlife_token" && !event.newValue) {
        mqttDebugLog("Token removed from storage, disconnecting MQTT");
        disconnectClient(true);
      }
    };

    if (typeof window !== "undefined") {
      window.addEventListener("beforeunload", handleBeforeUnload);
      window.addEventListener("storage", handleStorage);
    }

    return () => {
      nextClient.off("connect", handleConnect);
      nextClient.off("reconnect", handleReconnect);
      nextClient.off("close", handleClose);
      nextClient.off("error", handleError);
      nextClient.off("message", handleMessage);
      if (typeof window !== "undefined") {
        window.removeEventListener("beforeunload", handleBeforeUnload);
        window.removeEventListener("storage", handleStorage);
      }
      disconnectClient(true);
    };
  }, [isConfigured, resolvedClientId, resolvedTopics]);

  useEffect(() => {
    if (isConfigured) return;
    disconnectClient(true);
  }, [isConfigured]);

  return {
    latestMessage,
    latestTelemetryMessage,
    latestEventMessage,
    latestSequenceMessage,
    isConnected,
    isSubscribed,
    error,
    isConfigured,
    config: {
      brokerUrl: MQTT_BROKER_URL,
      topic: resolvedTopics[0] ?? "",
      topics: resolvedTopics,
    },
  };
}
