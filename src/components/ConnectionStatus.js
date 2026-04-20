/**
 * ConnectionStatus.js
 * ====================
 * A small top-banner component that displays the current WebSocket
 * connection state. Shows a colored dot and label:
 *
 *   🟢  Connected           — green, when WS is open
 *   🔴  Reconnecting…       — red pulsing, when WS is closed
 *
 * Automatically reads state from WebSocketContext.
 */

import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { useWebSocket } from '../context/WebSocketContext';
import { COLORS, SPACING, FONT_SIZES, BORDER_RADIUS } from '../theme';

const ConnectionStatus = () => {
  // ── Consume connection state from context ────────────────
  const { isConnected } = useWebSocket();

  // ── Pulse animation for "Reconnecting" dot ──────────────
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!isConnected) {
      // Create a looping pulse when disconnected
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 0.3,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      // Reset to full opacity when connected
      pulseAnim.setValue(1);
    }
  }, [isConnected, pulseAnim]);

  return (
    <View style={styles.container}>
      {/* Status indicator dot */}
      <Animated.View
        style={[
          styles.dot,
          {
            backgroundColor: isConnected ? COLORS.success : COLORS.danger,
            opacity: isConnected ? 1 : pulseAnim,
          },
        ]}
      />

      {/* Status label */}
      <Text style={styles.label}>
        {isConnected ? 'Connected' : 'Reconnecting…'}
      </Text>

      {/* IP address hint */}
      <Text style={styles.ipHint}>
        {isConnected ? '192.168.1.200:81' : ''}
      </Text>
    </View>
  );
};

// ────────────────────────────────────────────────────────────────
// STYLES
// ────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    marginHorizontal: SPACING.md,
    marginTop: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: SPACING.sm,
  },
  label: {
    color: COLORS.text,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
  },
  ipHint: {
    color: COLORS.textDim,
    fontSize: FONT_SIZES.xs,
    marginLeft: SPACING.sm,
  },
});

export default ConnectionStatus;
