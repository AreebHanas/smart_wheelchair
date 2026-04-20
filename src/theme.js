/**
 * theme.js
 * ========
 * Centralized dark-theme color palette and spacing constants for the
 * Wheelchair Controller application. All UI components import from here
 * so that a single change propagates across the entire app.
 */

export const COLORS = {
  // ─── Core Surfaces ───────────────────────────────────────────
  background: '#0A0A0F',    // Deep dark background (almost black)
  surface: '#161622',       // Elevated card / container surface
  surfaceLight: '#1E1E2E',  // Slightly lighter surface variant

  // ─── Brand / Accent ──────────────────────────────────────────
  primary: '#4FC3F7',       // Calm blue — connection indicators, headers
  primaryDark: '#0288D1',   // Darker blue for pressed states

  // ─── Danger / Emergency ──────────────────────────────────────
  danger: '#FF1744',        // Bright red — emergency states & stop button
  dangerDark: '#D50000',    // Darker red for pressed states
  dangerGlow: 'rgba(255, 23, 68, 0.3)', // Glow / shadow effect

  // ─── Status ──────────────────────────────────────────────────
  success: '#00E676',       // Green — connected indicator
  warning: '#FFD600',       // Yellow — reconnecting indicator

  // ─── Text ────────────────────────────────────────────────────
  text: '#FFFFFF',          // Primary text color
  textSecondary: '#9E9E9E', // Muted / secondary text
  textDim: '#616161',       // Very dim text for hints

  // ─── Misc ────────────────────────────────────────────────────
  border: '#2A2A3E',        // Subtle borders for containers
  overlay: 'rgba(0, 0, 0, 0.85)', // Modal overlay
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const FONT_SIZES = {
  xs: 10,
  sm: 12,
  md: 14,
  lg: 18,
  xl: 24,
  xxl: 32,
  title: 42,
};

export const BORDER_RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 999, // Fully rounded (circle)
};
