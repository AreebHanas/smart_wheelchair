/**
 * App.js
 * ======
 * Root component of the Wheelchair Controller application.
 *
 * Architecture:
 *   <WebSocketProvider>          ← Persistent WS connection to ESP32
 *     <SafeAreaView>
 *       <ConnectionStatus />    ← Green/red connection banner
 *       <DPadController />      ← Directional pad for movement
 *       <EmergencyCallModal />  ← Full-screen modal on e-stop
 *     </SafeAreaView>
 *   </WebSocketProvider>
 *
 * The WebSocketProvider wraps everything so that any child component
 * can call useWebSocket() to send messages or read connection state.
 */

import React from 'react';
import { SafeAreaView, StyleSheet, StatusBar, View, Text } from 'react-native';
import { WebSocketProvider } from './src/context/WebSocketContext';
import ConnectionStatus from './src/components/ConnectionStatus';
import DPadController from './src/components/DPadController';
import EmergencyCallModal from './src/components/EmergencyCallModal';
import { COLORS, SPACING, FONT_SIZES } from './src/theme';

export default function App() {
  return (
    <WebSocketProvider>
      {/* Status bar — light text on dark background */}
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      <SafeAreaView style={styles.safeArea}>
        {/* ── Header ──────────────────────────────────────────── */}
        <View style={styles.header}>
          <Text style={styles.appTitle}>♿ WheelChair Controller</Text>
          <Text style={styles.appVersion}>ESP32 • WebSocket • v1.0</Text>
        </View>

        {/* ── Connection Indicator ─────────────────────────────── */}
        <ConnectionStatus />

        {/* ── Main Control Area ────────────────────────────────── */}
        <DPadController />

        {/* ── Footer ───────────────────────────────────────────── */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            IOT Final Assignment • NSBM Y2S1
          </Text>
        </View>

        {/* ── Emergency Modal (renders on top when triggered) ──── */}
        <EmergencyCallModal />
      </SafeAreaView>
    </WebSocketProvider>
  );
}

// ────────────────────────────────────────────────────────────────
// STYLES
// ────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    alignItems: 'center',
    paddingTop: SPACING.xl,
    paddingBottom: SPACING.sm,
  },
  appTitle: {
    color: COLORS.text,
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
  },
  appVersion: {
    color: COLORS.textDim,
    fontSize: FONT_SIZES.xs,
    marginTop: SPACING.xs,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: SPACING.md,
  },
  footerText: {
    color: COLORS.textDim,
    fontSize: FONT_SIZES.xs,
  },
});
