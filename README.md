<div align="center">

<img src="assets/banner.png" alt="Monjed — AI-powered health companion" width="100%" />

<br/>

<!-- Badges -->
<p>
  <img src="https://img.shields.io/badge/Expo-SDK_54-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo" />
  <img src="https://img.shields.io/badge/React_Native-0.81-61DAFB?style=for-the-badge&logo=react&logoColor=white" alt="React Native" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Gemini-2.5_Flash-4285F4?style=for-the-badge&logo=google&logoColor=white" alt="Gemini" />
</p>

<p>
  <img src="https://img.shields.io/badge/Platform-Android_·_iOS-42dfd8?style=flat-square" alt="Platform" />
  <img src="https://img.shields.io/badge/Languages-AR_·_EN_·_FR-29B6A5?style=flat-square" alt="Languages" />
  <img src="https://img.shields.io/badge/RTL-Ready-38C7B5?style=flat-square" alt="RTL" />
  <img src="https://img.shields.io/badge/License-MIT-2BB5A3?style=flat-square" alt="License" />
</p>

<p><b>A trilingual, AI-powered patient health companion for Algeria.</b><br/>
Book doctors, track medications, and call for help — in Arabic, English, or French.</p>

<p>
  <a href="#-features">Features</a> ·
  <a href="#-screenshots">Screenshots</a> ·
  <a href="#-tech-stack">Tech Stack</a> ·
  <a href="#-architecture">Architecture</a> ·
  <a href="#-getting-started">Getting Started</a>
</p>

</div>

---

## ✨ Overview

**Monjed (منجد — "the one who brings aid")** puts a calm, capable health assistant in every patient's pocket. Describe how you feel in your own language and Gemini triages your symptoms, then hands you off to a **real, bookable doctor** from a live catalog — with an interactive map, appointment slots that respect the doctor's real availability, a medication scheduler, and a one‑tap **emergency SOS** that shares your live GPS location. Fully right‑to‑left, fully trilingual, built natively for Algeria.

---

## 🚀 Features

|  |  |
|---|---|
| 🤖 **AI Doctor Assistant** | Conversational symptom triage powered by Gemini 2.5 Flash. Asks clarifying questions, gives structured guidance, and recommends a real doctor from the live catalog — never diagnoses, always safe. |
| 🗺️ **Doctor Discovery** | Searchable, filterable list **and** interactive map of clinics across Algeria. Filter by specialty, availability, and location. |
| 📅 **Smart Booking** | Pick a date and time — you only ever see slots that are actually open. Vacation windows and existing bookings are blocked in real time. |
| 💊 **Medication Tracker** | Schedule doses (daily, twice, thrice, every _N_ hours), track taken/missed history, and get dose reminders. |
| 🆘 **Emergency SOS** | Draggable floating button — tap for emergency contacts, long‑press to SMS your **live GPS location** to all contacts and dial 1548. |
| 🌍 **Trilingual & RTL** | Full Arabic (default), English, and French with automatic right‑to‑left layout switching. |
| 🩺 **Health Record** | Blood type, chronic conditions, allergies, past surgeries, insurance ID, and more — all in one profile. |
| ⚡ **Realtime** | Appointment status changes (confirmed / cancelled / rejected) push instantly via Supabase Realtime. |

---

## 📱 Screenshots

> 🖼️ **These are placeholders.** Drop your real screenshots into `docs/screenshots/` with the filenames below and they'll appear automatically. (See [how to add screenshots](#-adding-your-own-screenshots).)

<div align="center">

<table>
  <tr>
    <td align="center"><img src="https://placehold.co/240x500/E8F7F4/29B6A5/png?text=Home" width="180" alt="Home" /><br/><sub><b>Home</b></sub></td>
    <td align="center"><img src="https://placehold.co/240x500/E8F7F4/29B6A5/png?text=AI+Assistant" width="180" alt="AI Assistant" /><br/><sub><b>AI Assistant</b></sub></td>
    <td align="center"><img src="https://placehold.co/240x500/E8F7F4/29B6A5/png?text=Map" width="180" alt="Map" /><br/><sub><b>Clinic Map</b></sub></td>
    <td align="center"><img src="https://placehold.co/240x500/E8F7F4/29B6A5/png?text=Booking" width="180" alt="Booking" /><br/><sub><b>Booking</b></sub></td>
  </tr>
  <tr>
    <td align="center"><img src="https://placehold.co/240x500/E8F7F4/29B6A5/png?text=Meds" width="180" alt="Medications" /><br/><sub><b>Medications</b></sub></td>
    <td align="center"><img src="https://placehold.co/240x500/E8F7F4/29B6A5/png?text=Appointments" width="180" alt="Appointments" /><br/><sub><b>Appointments</b></sub></td>
    <td align="center"><img src="https://placehold.co/240x500/E8F7F4/29B6A5/png?text=Doctor" width="180" alt="Doctor Profile" /><br/><sub><b>Doctor Profile</b></sub></td>
    <td align="center"><img src="https://placehold.co/240x500/FEE2E2/DC2626/png?text=SOS" width="180" alt="Emergency" /><br/><sub><b>Emergency SOS</b></sub></td>
  </tr>
</table>

</div>

### 🎬 Demo

<div align="center">
  <img src="https://placehold.co/720x400/0C6B62/EAFFFB/png?text=Add+a+screen+recording+GIF+here" width="70%" alt="Demo GIF placeholder" />
  <br/><sub>Record a 15–20s walkthrough, export as GIF, and drop it here.</sub>
</div>

<details>
<summary><b>📸 Adding your own screenshots</b></summary>

<br/>

**Option A — commit them to the repo**
1. Create a folder: `docs/screenshots/`
2. Add your images (e.g. `home.png`, `ai.png`, `map.png`…).
3. Swap the placeholder URLs above for relative paths, e.g. `docs/screenshots/home.png`.

**Option B — the quick GitHub trick (great for GIFs)**
1. Open any Issue or PR on GitHub (you don't have to submit it).
2. **Drag & drop** your image/GIF into the comment box — GitHub uploads it and inserts a `user-images.githubusercontent.com/...` URL.
3. Copy that URL into this README.

**Recording a GIF:** use your phone's built-in screen recorder (or Android Studio's emulator recorder), then convert to GIF with [ezgif.com](https://ezgif.com/video-to-gif) or `ffmpeg`. Keep it under ~10 MB so it loads fast.

</details>

---

## 🧩 Tech Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | React Native 0.81 · Expo SDK 54 |
| **Routing** | Expo Router v6 (file‑based, typed routes) |
| **Language** | TypeScript 5.9 (strict) |
| **Backend & Auth** | Supabase — PostgreSQL + Row‑Level Security + Realtime |
| **AI** | Google Gemini 2.5 Flash |
| **Maps** | react-native-maps |
| **Styling** | NativeWind (Tailwind CSS) + StyleSheet |
| **Icons** | Lucide React Native |
| **Fonts** | Cairo & Tajawal (Arabic‑optimised) |
| **Animation** | Reanimated 4 + Animated API |
| **Device** | expo-location · expo-haptics · expo-speech |

---

## 🏗️ Architecture

```mermaid
flowchart LR
    U([👤 Patient]) --> APP[📱 Monjed App<br/>React Native + Expo Router]
    APP -->|Auth · Data · Realtime| SB[(🗄️ Supabase<br/>PostgreSQL + RLS)]
    APP -->|Symptom triage| AI[🤖 Gemini 2.5 Flash]
    APP -->|Clinics & routes| MAP[🗺️ react-native-maps]
    AI -->|Recommends one| DOC[[🩺 Real bookable doctor]]
    DOC -->|Deep-links to booking| APP
    SB -->|Push status changes| APP
```

<details>
<summary><b>📂 Folder structure</b></summary>

```
sahti/
├── app/                        # Expo Router screens (file-based routes)
│   ├── _layout.tsx             # Root layout — fonts, auth gate, SOS overlay
│   ├── index.tsx               # Splash / landing
│   ├── (auth)/                 # login · signup
│   └── (patient)/
│       ├── (tabs)/             # Custom tab bar + home dashboard
│       ├── ai.tsx              # AI doctor chat
│       ├── appointments.tsx
│       ├── booking/[id].tsx    # Date & slot picker
│       ├── doctor/[id].tsx     # Doctor profile & reviews
│       ├── doctors.tsx         # Search & filter
│       ├── map.tsx             # Interactive clinic map
│       ├── medications.tsx     # Scheduler & history
│       ├── emergency.tsx       # Emergency contacts
│       ├── profile.tsx  ·  settings.tsx  ·  notifications.tsx
│
├── components/ui/              # CustomTabBar · FloatingSOS · WaveBottom
├── constants/                  # colors · fonts · appointmentStatus
├── data/                       # localDoctors (offline fallback)
├── hooks/                      # useAuth · useI18n (translations + RTL)
├── services/                   # supabase · gemini · aiDoctor · notifications
└── utils/                      # doctorUtils · responsive · scheduleUtils
```

</details>

---

## ⚡ Getting Started

### Prerequisites
- **Node.js 18+**
- **Expo CLI** — `npm install -g expo-cli`
- Android Studio (emulator) or Xcode (simulator), or the **Expo Go** app on your phone
- A **Supabase** project (schema in `services/supabase.ts`) and a **Google Gemini** API key

### Installation

```bash
# 1. Clone
git clone https://github.com/z-Pearlina/monjed-app.git
cd monjed-app

# 2. Install
npm install

# 3. Configure
#    services/supabase.ts  → SUPABASE_URL + SUPABASE_ANON_KEY
#    services/gemini.ts    → GEMINI_API_KEY

# 4. Run
npx expo start --clear
```

Press **a** for Android, **i** for iOS, or scan the QR code with **Expo Go**.

### Build an APK

```bash
eas build --platform android --profile preview
```

---

## 🌍 Trilingual by Design

Monjed ships in **Arabic (default), English, and French** — not as an afterthought, but built in from day one. Switching language flips the entire UI to **right‑to‑left** automatically, the AI responds in the user's language, and every doctor, specialty, and status label is localized. One tap in Settings, and the whole app changes.

<div align="center">
  <code>العربية</code> &nbsp;·&nbsp; <code>English</code> &nbsp;·&nbsp; <code>Français</code>
</div>

---

## 🗺️ Roadmap

- [x] AI symptom triage with real doctor hand-off
- [x] Interactive clinic map + smart booking
- [x] Trilingual RTL support
- [x] Emergency SOS with live location
- [ ] Push notifications (dev-client build)
- [ ] Doctor-side dashboard
- [ ] Pharmacy & prescription integration

---

## 📄 License

Released under the **MIT License** — © 2026 Pearl.

---

<div align="center">
  <sub>Built with 💚 for better healthcare access in Algeria.</sub><br/>
  <sub><b>منجد</b> — رعايتك • صحتك • أولويتنا</sub>
</div>
