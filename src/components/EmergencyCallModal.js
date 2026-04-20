/**
 * EmergencyCallModal.js
 * ======================
 * A full-screen modal that triggers automatically when the ESP32 sends
 * the 'EMERGENCY_TRIGGERED' payload. Designed to resemble a WhatsApp
 * incoming call screen with:
 *
 *   • Pulsing red emergency indicator at the top
 *   • Call duration timer
 *   • "End Call" button to dismiss
 *   • Scaffolded architecture for two-way audio streaming
 *
 * ────────────────────────────────────────────────────────────────
 * AUDIO STREAMING ARCHITECTURE (Future Implementation)
 * ────────────────────────────────────────────────────────────────
 *
 * Two-way audio between the phone and ESP32 requires:
 *
 * A) PHONE → ESP32 (Microphone capture & send):
 *    ─────────────────────────────────────────────
 *    1. Install a mic capture library:
 *       • Option 1: `expo-av` (Expo managed, records to file, less real-time)
 *       • Option 2: `react-native-audio-record` (bare workflow, raw PCM stream)
 *       • Option 3: WebRTC via `react-native-webrtc` (full duplex, complex)
 *
 *    2. Configure the recorder for low-latency:
 *       ```
 *       AudioRecord.init({
 *         sampleRate: 16000,   // 16 kHz (good balance of quality & bandwidth)
 *         channels: 1,         // Mono
 *         bitsPerSample: 16,   // 16-bit PCM
 *         audioSource: 6,      // VOICE_COMMUNICATION (echo-cancelled)
 *       });
 *       ```
 *
 *    3. Start recording and stream chunks:
 *       ```
 *       AudioRecord.on('data', (base64Chunk) => {
 *         // Convert base64 → ArrayBuffer
 *         const binaryData = base64ToArrayBuffer(base64Chunk);
 *         // Send over WebSocket as binary frame
 *         sendBinary(binaryData);
 *       });
 *       AudioRecord.start();
 *       ```
 *
 *    4. On ESP32 side: Receive binary frames via WebSocket, decode PCM,
 *       and output via I2S DAC to a speaker/amplifier (e.g., MAX98357A).
 *
 * B) ESP32 → PHONE (Receive & play audio):
 *    ─────────────────────────────────────────────
 *    1. ESP32 captures audio via I2S microphone (e.g., INMP441):
 *       ```c
 *       i2s_read(I2S_NUM_0, buffer, bufferLen, &bytesRead, portMAX_DELAY);
 *       webSocket.sendBIN(clientNum, buffer, bytesRead);
 *       ```
 *
 *    2. Phone receives binary data in WebSocketContext.onmessage:
 *       ```
 *       if (data instanceof ArrayBuffer) {
 *         audioBufferQueue.push(data);
 *       }
 *       ```
 *
 *    3. Play buffered audio chunks:
 *       • Option A: `expo-av` Audio.Sound — load from buffer, play sequentially
 *       • Option B: Web Audio API (if using Expo web target)
 *       • Option C: `react-native-audio-api` for low-level PCM playback
 *
 *    4. Implement a small jitter buffer (2-3 chunks ahead) to prevent
 *       choppy playback from network jitter.
 *
 * C) HARDWARE REQUIREMENTS (ESP32 side):
 *    ─────────────────────────────────────────────
 *    • I2S Microphone: INMP441 (connected to ESP32 I2S input)
 *    • I2S Amplifier:  MAX98357A + small speaker (connected to I2S output)
 *    • Wiring: See ESP32 I2S pinout documentation
 *    • ESP32 pins in your code: MIC_PIN (32), SPEAKER_PIN (25) are set for
 *      analog - you'll need to switch to I2S for quality audio.
 *
 * ────────────────────────────────────────────────────────────────
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  Animated,
  Dimensions,
} from 'react-native';
import { useWebSocket } from '../context/WebSocketContext';
import { COLORS, SPACING, FONT_SIZES, BORDER_RADIUS } from '../theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const EmergencyCallModal = () => {
  const { emergencyActive, dismissEmergency } = useWebSocket();

  // ── Call Timer ──────────────────────────────────────────────
  const [callDuration, setCallDuration] = useState(0);

  // Reset and start timer when emergency becomes active
  useEffect(() => {
    if (!emergencyActive) {
      setCallDuration(0);
      return;
    }

    // Start counting seconds
    const timer = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [emergencyActive]);

  /**
   * Format seconds into MM:SS display string.
   * @param {number} totalSeconds
   * @returns {string} e.g. "01:23"
   */
  const formatTime = (totalSeconds) => {
    const mins = Math.floor(totalSeconds / 60)
      .toString()
      .padStart(2, '0');
    const secs = (totalSeconds % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  };

  // ── Pulsing Ring Animation ──────────────────────────────────
  const pulseScale = useRef(new Animated.Value(1)).current;
  const pulseOpacity = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    if (!emergencyActive) return;

    const pulse = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(pulseScale, {
            toValue: 1.6,
            duration: 1200,
            useNativeDriver: true,
          }),
          Animated.timing(pulseScale, {
            toValue: 1,
            duration: 1200,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(pulseOpacity, {
            toValue: 0,
            duration: 1200,
            useNativeDriver: true,
          }),
          Animated.timing(pulseOpacity, {
            toValue: 0.6,
            duration: 1200,
            useNativeDriver: true,
          }),
        ]),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [emergencyActive, pulseScale, pulseOpacity]);

  // ── Audio Streaming Scaffold ────────────────────────────────
  /**
   * TODO: When implementing audio, initialize here:
   *
   * useEffect(() => {
   *   if (!emergencyActive) return;
   *
   *   // ── Start Microphone Capture ──
   *   // AudioRecord.init({ sampleRate: 16000, channels: 1, bitsPerSample: 16 });
   *   // AudioRecord.on('data', (base64Chunk) => {
   *   //   const binary = base64ToArrayBuffer(base64Chunk);
   *   //   sendBinary(binary);
   *   // });
   *   // AudioRecord.start();
   *
   *   // ── Start Audio Playback Buffer ──
   *   // Initialize a playback queue that consumes incoming binary
   *   // audio chunks from the WebSocket and plays them sequentially
   *   // using expo-av or react-native-audio-api.
   *
   *   return () => {
   *     // ── Cleanup ──
   *     // AudioRecord.stop();
   *     // Clear playback buffer
   *   };
   * }, [emergencyActive]);
   */

  // ── Handle End Call ─────────────────────────────────────────
  const handleEndCall = () => {
    // Stop any audio streams here when implemented
    dismissEmergency();
  };

  return (
    <Modal
      visible={emergencyActive}
      animationType="slide"
      transparent={false}
      statusBarTranslucent
      onRequestClose={handleEndCall}
    >
      <View style={styles.modalContainer}>
        {/* ── Top Section: Emergency Indicator ────────────────── */}
        <View style={styles.topSection}>
          {/* Pulsing ring behind the icon */}
          <View style={styles.iconContainer}>
            <Animated.View
              style={[
                styles.pulseRing,
                {
                  transform: [{ scale: pulseScale }],
                  opacity: pulseOpacity,
                },
              ]}
            />
            {/* Emergency icon (exclamation mark) */}
            <View style={styles.emergencyIcon}>
              <Text style={styles.emergencyIconText}>!</Text>
            </View>
          </View>

          {/* Emergency Title */}
          <Text style={styles.emergencyTitle}>EMERGENCY</Text>
          <Text style={styles.emergencySubtitle}>
            Physical emergency stop triggered on wheelchair
          </Text>
        </View>

        {/* ── Middle Section: Call Info ───────────────────────── */}
        <View style={styles.middleSection}>
          {/* Call Timer */}
          <Text style={styles.timerLabel}>Emergency Active</Text>
          <Text style={styles.timer}>{formatTime(callDuration)}</Text>

          {/* Audio status placeholder */}
          <View style={styles.audioStatusContainer}>
            <View style={styles.audioIndicator} />
            <Text style={styles.audioStatusText}>
              Audio channel ready (VoIP coming soon)
            </Text>
          </View>

          {/* Waveform placeholder — future: animated audio visualizer */}
          <View style={styles.waveformContainer}>
            {[...Array(20)].map((_, i) => (
              <View
                key={i}
                style={[
                  styles.waveformBar,
                  {
                    height: 8 + Math.random() * 24,
                    opacity: 0.3 + Math.random() * 0.5,
                  },
                ]}
              />
            ))}
          </View>
        </View>

        {/* ── Bottom Section: End Call Button ─────────────────── */}
        <View style={styles.bottomSection}>
          {/* Mute & Speaker buttons — future functionality */}
          <View style={styles.controlRow}>
            <Pressable style={styles.secondaryButton} disabled>
              <Text style={styles.secondaryButtonIcon}>🔇</Text>
              <Text style={styles.secondaryButtonLabel}>Mute</Text>
            </Pressable>

            <Pressable style={styles.secondaryButton} disabled>
              <Text style={styles.secondaryButtonIcon}>🔊</Text>
              <Text style={styles.secondaryButtonLabel}>Speaker</Text>
            </Pressable>
          </View>

          {/* End Call Button */}
          <Pressable
            onPress={handleEndCall}
            style={({ pressed }) => [
              styles.endCallButton,
              pressed && styles.endCallButtonPressed,
            ]}
          >
            <Text style={styles.endCallIcon}>✕</Text>
          </Pressable>
          <Text style={styles.endCallLabel}>End Emergency</Text>
        </View>
      </View>
    </Modal>
  );
};

// ────────────────────────────────────────────────────────────────
// STYLES — Designed to resemble a WhatsApp call screen, dark themed
// ────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    backgroundColor: '#0D0D12',
    justifyContent: 'space-between',
    paddingTop: 60,
    paddingBottom: 50,
  },

  // ── Top: Emergency Indicator ─────────────────────────────
  topSection: {
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
  },
  iconContainer: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },
  pulseRing: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: COLORS.danger,
  },
  emergencyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
    // Glow effect
    shadowColor: COLORS.danger,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
    elevation: 15,
  },
  emergencyIconText: {
    color: COLORS.text,
    fontSize: 40,
    fontWeight: '900',
  },
  emergencyTitle: {
    color: COLORS.danger,
    fontSize: FONT_SIZES.xxl,
    fontWeight: '800',
    letterSpacing: 4,
    marginBottom: SPACING.sm,
  },
  emergencySubtitle: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZES.md,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: SPACING.xl,
  },

  // ── Middle: Call Timer & Audio Status ────────────────────
  middleSection: {
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
  },
  timerLabel: {
    color: COLORS.textDim,
    fontSize: FONT_SIZES.sm,
    textTransform: 'uppercase',
    letterSpacing: 2,
    marginBottom: SPACING.xs,
  },
  timer: {
    color: COLORS.text,
    fontSize: 56,
    fontWeight: '200',
    fontVariant: ['tabular-nums'], // Fixed-width digits for smooth counting
    marginBottom: SPACING.lg,
  },
  audioStatusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: BORDER_RADIUS.xl,
    marginBottom: SPACING.lg,
  },
  audioIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.warning,
    marginRight: SPACING.sm,
  },
  audioStatusText: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZES.xs,
  },

  // ── Waveform Visualizer (placeholder) ────────────────────
  waveformContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
    gap: 3,
  },
  waveformBar: {
    width: 3,
    backgroundColor: COLORS.danger,
    borderRadius: 2,
  },

  // ── Bottom: Controls & End Call ──────────────────────────
  bottomSection: {
    alignItems: 'center',
  },
  controlRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: SPACING.xxl,
    marginBottom: SPACING.xl,
  },
  secondaryButton: {
    alignItems: 'center',
    opacity: 0.4, // Disabled look — will be enabled when audio is implemented
  },
  secondaryButtonIcon: {
    fontSize: 28,
    marginBottom: SPACING.xs,
  },
  secondaryButtonLabel: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZES.xs,
  },
  endCallButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
    // Glow
    shadowColor: COLORS.danger,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 10,
  },
  endCallButtonPressed: {
    backgroundColor: COLORS.dangerDark,
    transform: [{ scale: 0.9 }],
  },
  endCallIcon: {
    color: COLORS.text,
    fontSize: 28,
    fontWeight: '700',
  },
  endCallLabel: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZES.xs,
    marginTop: SPACING.sm,
  },
});

export default EmergencyCallModal;
