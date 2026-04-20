/**
 * DPadController.js
 * ==================
 * A directional-pad (D-Pad) control interface for driving the wheelchair.
 *
 * Layout:
 *          [ ▲ Forward ]
 *   [ ◄ Left ] [ ■ Stop ] [ ► Right ]
 *          [ ▼ Backward ]
 *
 * Behavior:
 *  • onPressIn  → Starts a repeating interval (every 100ms) that sends
 *                 the corresponding command string to the ESP32 via WebSocket
 *  • onPressOut → Clears the interval and sends 'STOP' immediately
 *
 * This "press-and-hold" pattern matches the ESP32's APP_TIMEOUT of 500ms —
 * sending every 100ms keeps the connection active and the motors responsive.
 *
 * Commands sent: 'FORWARD', 'BACKWARD', 'LEFT', 'RIGHT', 'STOP'
 */

import React, { useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Vibration,
} from 'react-native';
import { useWebSocket } from '../context/WebSocketContext';
import { COLORS, SPACING, FONT_SIZES, BORDER_RADIUS } from '../theme';

// How frequently to repeat the command while holding the button (ms)
const SEND_INTERVAL = 100;

// ────────────────────────────────────────────────────────────────
// SINGLE D-PAD BUTTON
// ────────────────────────────────────────────────────────────────
/**
 * A single directional button. Handles press-and-hold behavior internally.
 *
 * @param {string} command  - Payload to send ('FORWARD', 'LEFT', etc.)
 * @param {string} label    - Display text / symbol on the button
 * @param {object} style    - Additional style overrides
 * @param {boolean} isStop  - If true, renders as the center stop button
 */
const DPadButton = ({ command, label, style, isStop = false }) => {
  const { sendMessage, isConnected } = useWebSocket();
  const intervalRef = useRef(null);

  // ── Start repeating send on press-in ─────────────────────
  const handlePressIn = useCallback(() => {
    if (!isConnected) return;

    // Haptic feedback on press
    Vibration.vibrate(30);

    // Send the command immediately
    sendMessage(command);

    // Then repeat at SEND_INTERVAL while held
    intervalRef.current = setInterval(() => {
      sendMessage(command);
    }, SEND_INTERVAL);
  }, [command, sendMessage, isConnected]);

  // ── Stop and send 'STOP' on release ──────────────────────
  const handlePressOut = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    // Always send STOP when releasing a directional button
    if (isConnected && !isStop) {
      sendMessage('STOP');
    }
  }, [sendMessage, isConnected, isStop]);

  // ── Handle center STOP button (single press, no repeat) ──
  const handleStopPress = useCallback(() => {
    if (!isConnected) return;
    Vibration.vibrate(50);
    sendMessage('STOP');
  }, [sendMessage, isConnected]);

  return (
    <Pressable
      onPressIn={isStop ? undefined : handlePressIn}
      onPressOut={isStop ? undefined : handlePressOut}
      onPress={isStop ? handleStopPress : undefined}
      style={({ pressed }) => [
        styles.button,
        isStop ? styles.stopButton : styles.directionButton,
        pressed && (isStop ? styles.stopButtonPressed : styles.directionButtonPressed),
        !isConnected && styles.buttonDisabled,
        style,
      ]}
      disabled={!isConnected}
    >
      <Text
        style={[
          styles.buttonText,
          isStop && styles.stopButtonText,
          !isConnected && styles.buttonTextDisabled,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
};

// ────────────────────────────────────────────────────────────────
// D-PAD CONTROLLER (MAIN EXPORT)
// ────────────────────────────────────────────────────────────────
const DPadController = () => {
  const { isConnected } = useWebSocket();

  return (
    <View style={styles.container}>
      {/* Title */}
      <Text style={styles.title}>Wheelchair Control</Text>
      <Text style={styles.subtitle}>
        {isConnected
          ? 'Hold a direction to move • Release to stop'
          : 'Waiting for connection…'}
      </Text>

      {/* D-Pad Grid */}
      <View style={styles.dpadContainer}>
        {/* Row 1: Forward */}
        <View style={styles.row}>
          <DPadButton command="FORWARD" label="▲" style={styles.topButton} />
        </View>

        {/* Row 2: Left | Stop | Right */}
        <View style={styles.row}>
          <DPadButton command="LEFT" label="◄" style={styles.sideButton} />
          <DPadButton command="STOP" label="■" isStop />
          <DPadButton command="RIGHT" label="►" style={styles.sideButton} />
        </View>

        {/* Row 3: Backward */}
        <View style={styles.row}>
          <DPadButton command="BACKWARD" label="▼" style={styles.bottomButton} />
        </View>
      </View>

      {/* Command legend */}
      <View style={styles.legendContainer}>
        <Text style={styles.legendItem}>▲ FORWARD</Text>
        <Text style={styles.legendItem}>◄ LEFT</Text>
        <Text style={styles.legendItem}>► RIGHT</Text>
        <Text style={styles.legendItem}>▼ BACKWARD</Text>
      </View>
    </View>
  );
};

// ────────────────────────────────────────────────────────────────
// STYLES
// ────────────────────────────────────────────────────────────────
const BUTTON_SIZE = 80;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
  },
  title: {
    color: COLORS.text,
    fontSize: FONT_SIZES.xl,
    fontWeight: '700',
    marginBottom: SPACING.xs,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZES.sm,
    marginBottom: SPACING.xl,
    textAlign: 'center',
  },

  // ── D-Pad Layout ─────────────────────────────────────────
  dpadContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Button Base ──────────────────────────────────────────
  button: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    margin: SPACING.xs,
  },

  // ── Direction Buttons ────────────────────────────────────
  directionButton: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    // Elevation / shadow
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  directionButtonPressed: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.primary,
    transform: [{ scale: 0.93 }],
  },

  // ── Stop Button ──────────────────────────────────────────
  stopButton: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.full,
    borderWidth: 2,
    borderColor: COLORS.danger,
    shadowColor: COLORS.danger,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  stopButtonPressed: {
    backgroundColor: COLORS.dangerDark,
    transform: [{ scale: 0.9 }],
  },

  // ── Button Text ──────────────────────────────────────────
  buttonText: {
    color: COLORS.primary,
    fontSize: FONT_SIZES.xxl,
    fontWeight: '700',
  },
  stopButtonText: {
    color: COLORS.danger,
    fontSize: FONT_SIZES.xl,
  },

  // ── Disabled State ───────────────────────────────────────
  buttonDisabled: {
    opacity: 0.3,
    borderColor: COLORS.textDim,
  },
  buttonTextDisabled: {
    color: COLORS.textDim,
  },

  // ── Positional tweaks (subtle offsets for visual cross) ──
  topButton: {},
  bottomButton: {},
  sideButton: {},

  // ── Legend ────────────────────────────────────────────────
  legendContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginTop: SPACING.xl,
    gap: SPACING.md,
  },
  legendItem: {
    color: COLORS.textDim,
    fontSize: FONT_SIZES.xs,
    fontWeight: '500',
  },
});

export default DPadController;
