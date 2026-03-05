"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import mqtt from "mqtt";
import type { MqttClient } from "mqtt";
import { MqttLiveUpdatePayload } from "@/types/mqtt";

const MQTT_BROKER_URL = process.env.NEXT_PUBLIC_MQTT_BROKER_URL ?? "ws://192.168.1.137:8083/mqtt";
const MQTT_TOPIC_PREFIX = process.env.NEXT_PUBLIC_MQTT_TOPIC_PREFIX ?? "maxlife/v1";
const MQTT_USERNAME = process.env.NEXT_PUBLIC_MQTT_USERNAME;
const MQTT_PASSWORD = process.env.NEXT_PUBLIC_MQTT_PASSWORD;
const MQTT_CLIENT_ID = process.env.NEXT_PUBLIC_MQTT_CLIENT_ID;
const MQTT_DEBUG = process.env.NEXT_PUBLIC_MQTT_DEBUG === "true";

function mqttDebugLog(...args: unknown[]) {
  if (!MQTT_DEBUG) return;
  console.log("[MQTT]", ...args);
}

function isValidLatLng(input: unknown): input is { lat: number; lng: number } {
  if (!input || typeof input !== "object") return false;
  const lat = Number((input as { lat?: unknown }).lat);
  const lng = Number((input as { lng?: unknown }).lng);
  return Number.isFinite(lat) && Number.isFinite(lng);
}

function extractLatLng(input: unknown): { lat: number; lng: number } | undefined {
  if (!input || typeof input !== "object") return undefined;

  const latCandidate = Number(
    (input as { lat?: unknown; latitude?: unknown }).lat ??
      (input as { lat?: unknown; latitude?: unknown }).latitude
  );
  const lngCandidate = Number(
    (input as { lng?: unknown; lon?: unknown; longitude?: unknown }).lng ??
      (input as { lng?: unknown; lon?: unknown; longitude?: unknown }).lon ??
      (input as { lng?: unknown; lon?: unknown; longitude?: unknown }).longitude
  );

  if (!Number.isFinite(latCandidate) || !Number.isFinite(lngCandidate)) {
    return undefined;
  }

  return { lat: latCandidate, lng: lngCandidate };
}

function parseLiveUpdatePayload(rawPayload: string): MqttLiveUpdatePayload | null {
  try {
    const parsed = JSON.parse(rawPayload) as Partial<MqttLiveUpdatePayload>;

    if (!parsed || typeof parsed !== "object") return null;

    const directLocation = extractLatLng(parsed);
    const nestedLocation = isValidLatLng(parsed.location)
      ? parsed.location
      : extractLatLng(parsed.location);
    const resolvedLocation = nestedLocation ?? directLocation;

    const hasStructuredFields =
      Boolean(parsed.user_id) && Boolean(parsed.session_id) && Boolean(parsed.event) && Boolean(parsed.timestamp);

    if (!hasStructuredFields && !resolvedLocation) return null;

    return {
      user_id: parsed.user_id ? String(parsed.user_id) : "telemetry",
      session_id: parsed.session_id ? String(parsed.session_id) : "telemetry",
      event: parsed.event ?? "MOVING",
      timestamp: parsed.timestamp ? String(parsed.timestamp) : String(Date.now()),
      location: resolvedLocation,
      bearing: parsed.bearing ? Number(parsed.bearing) : undefined,
      navigation: {
        origin: isValidLatLng(parsed.navigation?.origin) ? parsed.navigation?.origin : undefined,
        target: isValidLatLng(parsed.navigation?.target) ? parsed.navigation?.target : undefined,
        distance: parsed.navigation?.distance ? String(parsed.navigation.distance) : undefined,
        eta: parsed.navigation?.eta ? String(parsed.navigation.eta) : undefined,
      },
      controller_id: parsed.controller_id ? String(parsed.controller_id) : undefined,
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

  const resolvedTopic = useMemo(() => {
    if (!normalizedHospitalId || !normalizedVehicleId) return "";
    return `${MQTT_TOPIC_PREFIX}/${normalizedHospitalId}/${normalizedVehicleId}/telemetry`;
  }, [normalizedHospitalId, normalizedVehicleId]);

  const isConfigured = useMemo(() => {
    const hasPlaceholderBroker =
      !MQTT_BROKER_URL ||
      MQTT_BROKER_URL.includes("<") ||
      MQTT_BROKER_URL.includes("replace");

    const hasPlaceholderTopicPrefix =
      !MQTT_TOPIC_PREFIX || MQTT_TOPIC_PREFIX.includes("<") || MQTT_TOPIC_PREFIX.includes("replace");

    const hasTargetTopic = Boolean(resolvedTopic);

    return !hasPlaceholderBroker && !hasPlaceholderTopicPrefix && hasTargetTopic;
  }, [resolvedTopic]);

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
  }, [resolvedTopic]);

  useEffect(() => {
    if (!isConfigured) return;

    manualDisconnectRef.current = false;

    setError(null);
    mqttDebugLog("Connecting", { broker: MQTT_BROKER_URL, topic: resolvedTopic, clientId: resolvedClientId });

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
      nextClient.subscribe(resolvedTopic, { qos: 0 }, (subscriptionError) => {
        if (subscriptionError) {
          setError(`MQTT subscribe failed: ${subscriptionError.message}`);
          mqttDebugLog("Subscribe failed", subscriptionError.message);
          return;
        }
        setIsSubscribed(true);
        mqttDebugLog("Subscribed", { topic: resolvedTopic, qos: 0 });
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

    const handleMessage = (_topic: string, payloadBuffer: Buffer) => {
      const rawPayload = payloadBuffer.toString();
      mqttDebugLog("Message received", rawPayload);
      const parsed = parseLiveUpdatePayload(rawPayload);
      if (!parsed) return;
      setLatestMessage(parsed);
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
  }, [isConfigured, resolvedClientId, resolvedTopic]);

  useEffect(() => {
    if (isConfigured) return;
    disconnectClient(true);
  }, [isConfigured]);

  return {
    latestMessage,
    isConnected,
    isSubscribed,
    error,
    isConfigured,
    config: {
      brokerUrl: MQTT_BROKER_URL,
      topic: resolvedTopic,
    },
  };
}
