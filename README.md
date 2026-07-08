# منجد — Monjed

> A trilingual AI-powered patient health companion for Algeria — book doctors, track medications, and call for help, all in Arabic, English, or French.

<p align="left">
  <img src="https://img.shields.io/badge/React_Native-0.81-61DAFB?style=flat-square&logo=react&logoColor=white" alt="React Native" />
  <img src="https://img.shields.io/badge/Expo-SDK_54-000020?style=flat-square&logo=expo&logoColor=white" alt="Expo" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Google_Gemini-2.5_Flash-4285F4?style=flat-square&logo=google&logoColor=white" alt="Gemini AI" />
  <img src="https://img.shields.io/badge/Platform-Android_|_iOS-lightgrey?style=flat-square" alt="Platform" />
</p>

---

## Features

- **AI Doctor Assistant** — conversational triage powered by Gemini 2.5 Flash; recommends doctors from the live catalog and links directly to their booking page
- **Doctor Discovery** — searchable, filterable list and interactive map of clinics across Algeria; filter by specialty, availability, and location
- **Appointment Booking** — pick a date and time slot, see only slots that are actually open (vacation windows and existing bookings are blocked in real time)
- **Medication Tracker** — schedule doses with intervals (daily, twice, thrice, every N hours), track taken/missed history, and get dose reminders
- **Emergency SOS** — draggable floating button; tap to open emergency contacts, long-press to send an SMS with live GPS location to all emergency contacts and dial 1548
- **Trilingual & RTL** — full Arabic (default), English, and French support with automatic RTL layout switching
- **Profile & Health Record** — blood type, chronic conditions, allergies, past surgeries, insurance ID, and more
- **Real-time Updates** — appointment status changes (confirmed / cancelled / rejected) push instantly via Supabase Realtime

---

## Screenshots

| Home | AI Assistant | Map | Booking |
|------|-------------|-----|---------|
| _coming soon_ | _coming soon_ | _coming soon_ | _coming soon_ |

| Medications | Appointments | Doctor Profile | Emergency |
|-------------|-------------|----------------|-----------|
| _coming soon_ | _coming soon_ | _coming soon_ | _coming soon_ |

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | React Native 0.81 + Expo SDK 54 |
| Routing | Expo Router v6 (file-based) |
| Language | TypeScript 5.9 (strict) |
| Backend & Auth | Supabase (PostgreSQL + Row-Level Security) |
| AI | Google Gemini 2.5 Flash |
| Maps | react-native-maps |
| Styling | NativeWind (Tailwind CSS) + StyleSheet |
| Icons | Lucide React Native |
| Fonts | Cairo & Tajawal (Google Fonts — Arabic-optimised) |
| Animations | React Native Reanimated 4 + Animated API |
| Location | expo-location |
| Haptics | expo-haptics |

---

## Getting Started

### Prerequisites

- Node.js 18+
- [Expo CLI](https://docs.expo.dev/get-started/installation/) (`npm install -g expo-cli`)
- Android Studio (for Android emulator) or Xcode (for iOS simulator)
- A Supabase project with the schema applied (see `services/supabase.ts` for the expected table structure)
- A Google Gemini API key

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/your-username/sahti.git
cd sahti

# 2. Install dependencies
npm install

# 3. Configure environment
#    Open services/supabase.ts and replace SUPABASE_URL + SUPABASE_ANON_KEY
#    Open services/gemini.ts and replace the GEMINI_API_KEY value

# 4. Start the development server
npm start
```

Then press **a** to open on Android, **i** for iOS, or scan the QR code with the Expo Go app.

### Building an APK

```bash
# Development build (local)
expo run:android

# Production APK via EAS Build
eas build --platform android --profile preview
```

---

## Folder Structure

```
sahti/
├── app/                        # Expo Router screens (file-based routes)
│   ├── _layout.tsx             # Root layout — fonts, auth gate, SOS overlay
│   ├── index.tsx               # Splash / landing screen
│   ├── (auth)/
│   │   ├── login.tsx
│   │   └── signup.tsx
│   └── (patient)/
│       ├── (tabs)/
│       │   ├── _layout.tsx     # Custom tab bar
│       │   └── index.tsx       # Home dashboard
│       ├── ai.tsx              # AI doctor chat
│       ├── appointments.tsx
│       ├── booking/[id].tsx    # Date & slot picker
│       ├── doctor/[id].tsx     # Doctor profile & reviews
│       ├── doctors.tsx         # Doctor search & filter
│       ├── emergency.tsx       # Emergency contacts manager
│       ├── map.tsx             # Interactive clinic map
│       ├── medications.tsx     # Medication scheduler & history
│       ├── notifications.tsx
│       ├── profile.tsx
│       └── settings.tsx
│
├── assets/fonts/               # Cairo & Tajawal font files
│
├── components/ui/              # Reusable UI components
│   ├── CustomTabBar.tsx        # Notched SVG tab bar with centre search button
│   ├── FloatingSOS.tsx         # Draggable SOS button with countdown
│   └── WaveBottom.tsx          # Decorative SVG wave
│
├── constants/
│   ├── appointmentStatus.ts    # Shared status colours, icons, dot colours
│   ├── colors.ts               # Single source of truth for the colour palette
│   └── fonts.ts                # Font family names
│
├── data/
│   └── localDoctors.ts         # Locally-seeded doctor records (offline fallback)
│
├── hooks/
│   ├── useAuth.tsx             # Supabase session management
│   └── useI18n.tsx             # Translations + RTL direction + language switcher
│
├── services/
│   ├── aiDoctor.ts             # Doctor scoring & recommendation logic
│   ├── gemini.ts               # Gemini API client & chat history management
│   ├── notifications.ts        # Dose reminder scheduling (stub for Expo Go)
│   └── supabase.ts             # Supabase client, types, and query helpers
│
└── utils/
    ├── doctorUtils.ts          # getAvatarColor, getInitials (shared across screens)
    ├── responsive.ts           # rs() — scale helper for different screen sizes
    └── scheduleUtils.ts        # Slot generation & vacation-window blocking
```

---

## License

MIT © 2025 Pearl

---

<p align="center">Built with ❤️ for better healthcare access in Algeria</p>
