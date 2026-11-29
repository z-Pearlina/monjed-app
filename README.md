<div align="center">

<img src="assets/banner.png" alt="Monjed — AI-powered health companion" width="100%" />

<br/>

<p>
  <img src="https://img.shields.io/badge/Expo-SDK_54-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo" />
  <img src="https://img.shields.io/badge/React_Native-0.81-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React Native" />
  <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Supabase-RLS_·_Realtime-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Gemini-2.5_Flash-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Gemini" />
</p>

<p>
  <img src="https://img.shields.io/badge/Platform-Android_·_iOS-29B6A5?style=flat-square" alt="Platform" />
  <img src="https://img.shields.io/badge/Languages-العربية_·_EN_·_FR-29B6A5?style=flat-square" alt="Languages" />
  <img src="https://img.shields.io/badge/RTL-first-29B6A5?style=flat-square" alt="RTL" />
  <img src="https://img.shields.io/badge/License-MIT-29B6A5?style=flat-square" alt="License" />
</p>

### Describe how you feel → get triaged by AI → book a real doctor → all in your own language.

**Monjed (منجد — *"the one who brings aid"*)** is a trilingual, RTL‑first patient health companion built for Algeria.

<a href="#-features">Features</a> ·
<a href="#-preview">Preview</a> ·
<a href="#-engineering-highlights">Engineering</a> ·
<a href="#-architecture">Architecture</a> ·
<a href="#-getting-started">Getting Started</a>

</div>

---

## 💡 Why Monjed?

In Algeria, finding the right specialist often means phone calls, word of mouth, and waiting rooms — and most health apps assume you read English or French. Monjed starts from the patient's own words, in **Arabic first**, and closes the loop all the way to a **confirmed appointment with a real doctor**.

<table>
<tr>
<td width="62%">

**One flow, end to end**

1. 🗣️ **Talk** to the AI assistant in Arabic, French or English
2. 🧭 **Get triaged** — clarifying questions, safe guidance, red‑flag detection
3. 🩺 **Get matched** with a real, bookable doctor from the live catalog
4. 📅 **Book** a slot that is *actually* free — updated in realtime
5. 💊 **Follow up** with medication reminders and your health record
6. 🆘 **Emergency?** One long‑press sends your GPS location to your contacts and dials 1548

</td>
<td width="38%" align="center">
<img src="docs/images/robot-wave.png" width="180" alt="Monjed AI assistant mascot" />
</td>
</tr>
</table>

---

## 🚀 Features

|  |  |
|---|---|
| 🤖 **AI Doctor Assistant** | Conversational symptom triage powered by Gemini 2.5 Flash. Personalised with the patient's profile (blood type, allergies, chronic conditions), answers in the user's language, never diagnoses — and hands off to a **real doctor** from the catalog. |
| 🗺️ **Doctor Discovery** | Searchable, filterable list **and** an interactive, custom‑styled map of clinics across Algeria. Filter by specialty, availability and location. |
| 📅 **Smart Booking** | Only genuinely open slots are shown: working hours, time‑off periods and existing bookings are resolved in real time. |
| 💊 **Medication Tracker** | Flexible schedules (daily, 2×, 3×, every *N* hours), taken/missed history and dose reminders. |
| 🆘 **Emergency SOS** | A draggable floating button available on every screen — tap for emergency contacts, long‑press to SMS your **live GPS location** and dial 1548, with haptic feedback. |
| 🌍 **Trilingual & RTL** | Arabic (default), English and French with automatic right‑to‑left layout switching — including doctor names, specialties and statuses. |
| 🩺 **Health Record** | Blood type, chronic conditions, allergies, past surgeries, insurance ID and more, in one place. |
| ⚡ **Realtime** | Appointment status changes (confirmed / cancelled / rejected) arrive instantly via Supabase Realtime. |

---

## 📱 Preview

<div align="center">
  <img src="docs/social-preview.png" width="90%" alt="Monjed home screen preview" />
</div>

<!--
  📸 SCREENSHOTS — drop real screenshots into docs/screenshots/ (portrait, ~1080×2340)
  with the file names below, then remove this comment wrapper.

<div align="center">
<table>
  <tr>
    <td align="center"><img src="docs/screenshots/home.png" width="180" alt="Home" /><br/><sub><b>Home</b></sub></td>
    <td align="center"><img src="docs/screenshots/ai.png" width="180" alt="AI Assistant" /><br/><sub><b>AI Assistant</b></sub></td>
    <td align="center"><img src="docs/screenshots/map.png" width="180" alt="Clinic Map" /><br/><sub><b>Clinic Map</b></sub></td>
    <td align="center"><img src="docs/screenshots/booking.png" width="180" alt="Booking" /><br/><sub><b>Booking</b></sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/medications.png" width="180" alt="Medications" /><br/><sub><b>Medications</b></sub></td>
    <td align="center"><img src="docs/screenshots/appointments.png" width="180" alt="Appointments" /><br/><sub><b>Appointments</b></sub></td>
    <td align="center"><img src="docs/screenshots/doctor.png" width="180" alt="Doctor Profile" /><br/><sub><b>Doctor Profile</b></sub></td>
    <td align="center"><img src="docs/screenshots/sos.png" width="180" alt="Emergency SOS" /><br/><sub><b>Emergency SOS</b></sub></td>
  </tr>
</table>
</div>
-->

---

## 🛠️ Engineering Highlights

<details open>
<summary><b>🧠 AI that stays safe — and useful</b></summary>
<br/>

- A layered **system prompt** enforces strict language matching, a no‑diagnosis policy and red‑flag escalation (chest pain, breathing difficulty, severe bleeding → call 1021 / 1548 immediately).
- The live **doctor catalog is injected into the prompt**, so recommendations are always real, bookable doctors — and a post‑processing guard (`services/aiDoctor.ts`) checks that a doctor request actually produced a recommendation.
- Graceful **demo mode**: with no API key, the assistant falls back to built‑in responses, so the app always runs.

</details>

<details>
<summary><b>📅 Availability you can trust</b></summary>
<br/>

- Slots are computed from each doctor's weekly schedule, slot duration and multiple **time‑off windows** (`utils/scheduleUtils.ts`).
- Booking screens subscribe to a **Realtime channel per doctor + date**, so a slot taken by someone else disappears instantly.

</details>

<details>
<summary><b>🌍 Real internationalisation, not string swapping</b></summary>
<br/>

- A custom `useI18n` hook with 700+ keys × 3 languages, driving `I18nManager` for full **RTL ↔ LTR** layout flips.
- Database content is localized too (`full_name_en`, `specialty_fr`, …) with Arabic fallback.
- Arabic‑optimised typography with **Cairo & Tajawal**.

</details>

<details>
<summary><b>🔐 Security & privacy</b></summary>
<br/>

- **Row‑Level Security** policies in Supabase — patients can only read and write their own records.
- **No secrets in source**: all keys come from environment variables (`.env` locally, EAS secrets in the cloud).
- Session persistence with automatic token refresh and recovery from invalid refresh tokens.

</details>

---

## 🧩 Tech Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | React Native 0.81 · Expo SDK 54 (New Architecture) |
| **Routing** | Expo Router v6 — file‑based, typed routes |
| **Language** | TypeScript (strict) |
| **Backend & Auth** | Supabase — PostgreSQL · Row‑Level Security · Realtime |
| **AI** | Google Gemini 2.5 Flash |
| **Maps & Location** | react-native-maps · expo-location |
| **Styling** | NativeWind (Tailwind CSS) + StyleSheet |
| **Animation** | Reanimated 4 · Animated API · Haptics |
| **Fonts & Icons** | Cairo · Tajawal · Lucide |

---

## 🏗️ Architecture

```mermaid
flowchart LR
    U([👤 Patient]) --> APP[📱 Monjed App<br/>React Native + Expo Router]
    APP -->|Auth · Data · Realtime| SB[(🗄️ Supabase<br/>PostgreSQL + RLS)]
    APP -->|Symptom triage| AI[🤖 Gemini 2.5 Flash]
    SB -.->|Live doctor catalog| AI
    AI -->|Recommends| DOC[[🩺 Real bookable doctor]]
    DOC -->|Deep-link to booking| APP
    SB -->|Push status changes| APP
    APP -->|Clinics & routes| MAP[🗺️ Maps + GPS]
```

<details>
<summary><b>📂 Folder structure</b></summary>

```
monjed-app/
├── app/                        # Expo Router screens (file-based routes)
│   ├── _layout.tsx             # Root layout — fonts, auth gate, SOS overlay
│   ├── (auth)/                 # login · signup
│   └── (patient)/
│       ├── (tabs)/             # Custom tab bar + home dashboard
│       ├── ai.tsx              # AI doctor chat
│       ├── booking/[id].tsx    # Date & slot picker
│       ├── doctor/[id].tsx     # Doctor profile
│       ├── doctors.tsx · map.tsx · appointments.tsx
│       ├── medications.tsx · emergency.tsx
│       └── profile.tsx · settings.tsx · notifications.tsx
├── components/ui/              # CustomTabBar · FloatingSOS · WaveBottom
├── constants/                  # colors · fonts · appointmentStatus
├── data/                       # local doctors (offline fallback)
├── hooks/                      # useAuth · useI18n (translations + RTL)
├── services/                   # supabase · gemini · aiDoctor · notifications
└── utils/                      # doctorUtils · responsive · scheduleUtils
```

</details>

---

## ⚡ Getting Started

### Prerequisites
- **Node.js 18+**
- Android Studio / Xcode, or a development build on your phone
- A **Supabase** project, a **Google Gemini** API key *(optional — demo mode without it)*, and a **Google Maps** Android key

### Installation

```bash
# 1. Clone & install
git clone https://github.com/z-Pearlina/monjed-app.git
cd monjed-app
npm install

# 2. Configure your keys
cp .env.example .env        # then fill in the values

# 3. Run
npx expo start --clear
```

Press **a** for Android or **i** for iOS.

### Build an APK

```bash
# Store keys as EAS secrets once (they are never committed)
eas env:create --name GOOGLE_MAPS_API_KEY --value <key> --environment preview
# …same for the EXPO_PUBLIC_* variables

eas build --platform android --profile preview
```

---

## 🗺️ Roadmap

- [x] AI symptom triage with real‑doctor hand‑off
- [x] Interactive clinic map + realtime smart booking
- [x] Trilingual RTL support
- [x] Emergency SOS with live location
- [ ] Push notifications (dev‑client build)
- [ ] Move Gemini calls behind a Supabase Edge Function
- [ ] Pharmacy & prescription integration

---

<div align="center">

<img src="docs/images/robot-chat.png" width="120" alt="" />

### Built by [Zineb Zouaoui](https://github.com/z-Pearlina)

*React Native · Expo · TypeScript · Supabase*

<sub>Released under the <a href="LICENSE">MIT License</a>.</sub><br/>
<sub><b>منجد</b> — رعايتك • صحتك • أولويتنا</sub>

</div>
