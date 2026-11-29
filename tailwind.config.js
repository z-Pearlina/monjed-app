/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        // ── Primary Palette ──────────────────
        primary:        "#38C7B5",  // Primary Teal
        "primary-soft": "#7BE3D4",  // Soft Mint
        "primary-dark": "#29B6A5",  // Secondary Teal

        // ── Backgrounds ──────────────────────
        "bg-mint":      "#E8F7F4",  // Background Mint
        "bg-light":     "#F4FBF9",  // Light Background

        // ── Text ─────────────────────────────
        "text-dark":    "#1F2937",  // Dark Text
        "text-muted":   "#6B7280",  // Secondary Text

        // ── Emergency ────────────────────────
        "sos":          "#FF6B6B",  // Emergency Accent (coral)
        "sos-dark":     "#DC2626",  // Emergency Dark (red)

        // ── Base ─────────────────────────────
        card:           "#FFFFFF",
      },
      fontFamily: {
        cairo:   ["Cairo_400Regular", "Cairo_700Bold"],
        tajawal: ["Tajawal_400Regular", "Tajawal_700Bold"],
      },
    },
  },
  plugins: [],
};