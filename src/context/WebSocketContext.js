/**
 * WebSocketContext.js
 * ===================
 * Central WebSocket management for the Wheelchair Controller app.
 *
 * Responsibilities:
 *  1. Establish & maintain a persistent WebSocket connection to the ESP32
 *     at ws://192.168.1.200:81
 *  2. Auto-reconnect with exponential back-off (1s → 2s → 4s → max 10s)
 *  3. Expose connection state (`isConnected`) and a `sendMessage()` helper
 *  4. Listen for the "EMERGENCY_TRIGGERED" payload and set an
 *     `emergencyActive` flag that the EmergencyCallModal consumes
 *  5. Provide `dismissEmergency()` to reset the emergency state
 *
 * Usage:
 *   Wrap your root component in <WebSocketProvider> and access the context
 *   with useWebSocket() in any child component.
 */

import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
} from 'react';

// ────────────────────────────────────────────────────────────────
// CONFIGURATION — Change this if your ESP32 has a different IP/port
// ────────────────────────────────────────────────────────────────
const WS_URL = 'ws://192.168.1.200:81';

// Reconnection timing (milliseconds)
const INITIAL_RECONNECT_DELAY = 1000;   // 1 second
const MAX_RECONNECT_DELAY = 10000;      // 10 seconds cap
const RECONNECT_BACKOFF_FACTOR = 2;     // Double delay each retry

// ────────────────────────────────────────────────────────────────
// CONTEXT
// ────────────────────────────────────────────────────────────────
const WebSocketContext = createContext(null);

/**
 * Custom hook — easy access to WebSocket context from any component.
 * Throws if used outside of <WebSocketProvider>.
 */
export const useWebSocket = () => {
  const ctx = useContext(WebSocketContext);
  if (!ctx) {
    throw new Error('useWebSocket must be used within a <WebSocketProvider>');
  }
  return ctx;
};

// ────────────────────────────────────────────────────────────────
// PROVIDER
// ────────────────────────────────────────────────────────────────
export const WebSocketProvider = ({ children }) => {
  // ── State ──────────────────────────────────────────────────
  const [isConnected, setIsConnected] = useState(false);
  const [emergencyActive, setEmergencyActive] = useState(false);
  const [lastMessage, setLastMessage] = useState(null);

  // ── Refs (persist across renders without triggering re-render) ──
  const wsRef = useRef(null);                       // The WebSocket instance
  const reconnectTimerRef = useRef(null);           // setTimeout handle
  const reconnectDelayRef = useRef(INITIAL_RECONNECT_DELAY); // Current backoff
  const isMountedRef = useRef(true);                // Guard for cleanup
  const manualCloseRef = useRef(false);             // True when we intentionally disconnect

  // ── Connect Function ───────────────────────────────────────
  const connect = useCallback(() => {
    // Prevent opening a new socket if one already exists
    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    console.log(`[WS] Connecting to ${WS_URL}…`);
    const ws = new WebSocket(WS_URL);

    // ── onopen ─────────────────────────────────────────────
    ws.onopen = () => {
      if (!isMountedRef.current) return;
      console.log('[WS] ✓ Connected');
      setIsConnected(true);
      reconnectDelayRef.current = INITIAL_RECONNECT_DELAY; // Reset backoff
    };

    // ── onmessage ──────────────────────────────────────────
    ws.onmessage = (event) => {
      if (!isMountedRef.current) return;

      const data = event.data;
      console.log(`[WS] ← ${data}`);
      setLastMessage(data);

      // ── Emergency Payload Detection ────────────────────
      if (typeof data === 'string' && data === 'EMERGENCY_TRIGGERED') {
        console.log('[WS] 🚨 EMERGENCY received from ESP32!');
        setEmergencyActive(true);
      }

      /**
       * ── Future: Binary Audio Data ─────────────────────
       * When the ESP32 sends binary audio frames, they will
       * arrive here as an ArrayBuffer/Blob. Handle them like:
       *
       *   if (data instanceof ArrayBuffer || data instanceof Blob) {
       *     // Push into an audio playback buffer
       *     // See EmergencyCallModal.js for the playback scaffold
       *   }
       */
    };

    // ── onclose ────────────────────────────────────────────
    ws.onclose = (event) => {
      if (!isMountedRef.current) return;
      console.log(`[WS] ✕ Closed (code ${event.code})`);
      setIsConnected(false);

      // Only auto-reconnect if we didn't close on purpose
      if (!manualCloseRef.current) {
        scheduleReconnect();
      }
    };

    // ── onerror ────────────────────────────────────────────
    ws.onerror = (error) => {
      console.warn('[WS] Error:', error.message || error);
      // onclose will fire immediately after onerror — reconnect logic lives there
    };

    wsRef.current = ws;
  }, []);

  // ── Reconnect Scheduler (exponential back-off) ─────────────
  const scheduleReconnect = useCallback(() => {
    if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);

    const delay = reconnectDelayRef.current;
    console.log(`[WS] Reconnecting in ${delay / 1000}s…`);

    reconnectTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) {
        // Increase delay for next attempt (capped at MAX)
        reconnectDelayRef.current = Math.min(
          reconnectDelayRef.current * RECONNECT_BACKOFF_FACTOR,
          MAX_RECONNECT_DELAY
        );
        connect();
      }
    }, delay);
  }, [connect]);

  // ── Send Message Helper ────────────────────────────────────
  /**
   * Sends a text payload to the ESP32 if the socket is open.
   * @param {string} message - e.g. 'FORWARD', 'STOP', etc.
   */
  const sendMessage = useCallback((message) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(message);
      // Uncomment for verbose logging:
      // console.log(`[WS] → ${message}`);
    } else {
      console.warn(`[WS] Cannot send "${message}" — not connected`);
    }
  }, []);

  /**
   * Sends binary data over the WebSocket (for future audio streaming).
   * @param {ArrayBuffer|Uint8Array} binaryData
   */
  const sendBinary = useCallback((binaryData) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(binaryData);
    }
  }, []);

  // ── Dismiss Emergency ──────────────────────────────────────
  /**
   * Called when the caretaker/user ends the emergency call.
   * Resets the emergencyActive flag so the modal closes.
   */
  const dismissEmergency = useCallback(() => {
    console.log('[WS] Emergency dismissed by user');
    setEmergencyActive(false);
    // Optionally notify the ESP32 that the call ended:
    sendMessage('EMERGENCY_DISMISSED');
  }, [sendMessage]);

  // ── Lifecycle: Connect on mount, cleanup on unmount ────────
  useEffect(() => {
    isMountedRef.current = true;
    manualCloseRef.current = false;
    connect();

    return () => {
      // Cleanup on unmount
      isMountedRef.current = false;
      manualCloseRef.current = true;

      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connect]);

  // ── Context Value ──────────────────────────────────────────
  const contextValue = {
    isConnected,        // boolean — is the WS currently open?
    emergencyActive,    // boolean — has ESP32 sent EMERGENCY_TRIGGERED?
    lastMessage,        // string | null — last text payload received
    sendMessage,        // (msg: string) => void
    sendBinary,         // (data: ArrayBuffer) => void — future audio
    dismissEmergency,   // () => void — close emergency modal
  };

  return (
    <WebSocketContext.Provider value={contextValue}>
      {children}
    </WebSocketContext.Provider>
  );
};

export default WebSocketContext;
