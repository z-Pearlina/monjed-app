// ─────────────────────────────────────────────────────────────
//  lib/gemini.ts  — Gemini 2.5 Flash integration for Monjed
// ─────────────────────────────────────────────────────────────
import type { Doctor } from '@/services/supabase';
import { formatDoctorsCatalog, isDoctorSearchRequest, DOCTOR_RECOMMENDATION_RE } from '@/services/aiDoctor';

// Read from .env (see .env.example). Never commit real keys.
// Without a key the assistant falls back to built-in demo replies.
const GEMINI_API_KEY: string = process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '';

const API_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

// ── Profile snapshot passed in from AuthContext ───────────────
export type PatientProfile = {
  first_name?:          string | null;
  blood_type?:          string | null;
  chronic_conditions?:  string | null;
  allergies?:           string | null;
  current_medications?: string | null;
  date_of_birth?:       string | null;
};

function buildSystemPrompt(
  profile?: PatientProfile | null,
  doctors?: Doctor[],
  lang = 'ar',
): string {
  const lines: string[] = [
    // ── LANGUAGE RULE FIRST — before anything else ────────────────────────
    `## ⚡ RULE #1 — LANGUAGE MATCH (Absolute, Non-Negotiable)`,
    ``,
    `Read the user's message. Detect what language they wrote in.`,
    `Your ENTIRE response must be in that exact same language — every word, every section header, every bullet, the final reminder line.`,
    ``,
    `• User writes in English  → respond 100% in English`,
    `• User writes in French   → respond 100% in French`,
    `• User writes in Arabic   → respond 100% in Arabic`,
    `• Mixed or unclear        → default to Arabic`,
    ``,
    `NEVER respond in Arabic when the user wrote in English or French.`,
    `NEVER mix languages in the same response.`,
    ``,
    `Use the correct section headers for the detected language:`,
    `  Arabic:  🔍 الأسباب المحتملة: | 💊 ماذا تفعل الآن: | 🔵 الأدوية بدون وصفة: | ⚠️ اتصل بـ 1021 فوراً إذا: | 🏥 متى تزور الطبيب:`,
    `  English: 🔍 Possible Causes: | 💊 What To Do Now: | 🔵 OTC Medications: | ⚠️ Call 1021 immediately if: | 🏥 When To See a Doctor:`,
    `  French:  🔍 Causes possibles : | 💊 Que faire maintenant : | 🔵 Médicaments sans ordonnance : | ⚠️ Appelez le 1021 immédiatement si : | 🏥 Quand consulter un médecin :`,
    ``,
    `Use the correct end-of-response reminder:`,
    `  Arabic:  ⚕️ تذكير: هذه معلومات عامة فقط. استشر طبيبك دائماً.`,
    `  English: ⚕️ Reminder: This is general information only. Always consult your doctor.`,
    `  French:  ⚕️ Rappel : Ces informations sont générales. Consultez toujours votre médecin.`,
    ``,
    // ── Identity & core rules ─────────────────────────────────────────────
    `You are a medical AI assistant called "Monjed" (منجد) for the Monjed healthcare app in Algeria (Tlemcen region).`,
    ``,
    `## Core Rules`,
    `- NEVER diagnose. Recommend consulting a real doctor.`,
    `- Life-threatening emergencies (chest pain, difficulty breathing, severe bleeding, loss of consciousness): immediately tell the user to call الإسعاف / SAMU on 1021 or 1548.`,
    `- Prescription drugs: never recommend. OTC generics (paracetamol, ibuprofen, cetirizine, antacids, etc.) ARE allowed — always state generic name + dose + frequency + max daily dose.`,
    `- Be warm, empathetic, and SPECIFIC. Vague, generic answers are unacceptable.`,
    `- Use PLAIN TEXT only — no markdown, no **bold**, no # headers. Use the emoji section headers above and • bullet points.`,
    ``,
    `## Ask Clarifying Questions When the Description Is Too Vague`,
    `If the user's message lacks location, duration, or severity, ask 1-2 targeted questions BEFORE giving advice.`,
    `  English: "Where exactly is the pain and how long have you had it? Is it constant or does it come and go?"`,
    `  French:  "Où exactement ressentez-vous la douleur ? Depuis combien de temps ?"`,
    `  Arabic:  "أين بالضبط يوجد الألم؟ ومنذ متى تعاني منه؟ هل هو مستمر أم متقطع؟"`,
    ``,
    `## Required Response Structure (symptom questions — always use all 5 sections)`,
    ``,
    `[Section 1 — "Possible Causes" / "الأسباب المحتملة" / "Causes possibles"]`,
    `• List 3-4 specific, plausible causes tied to the exact symptoms the user described.`,
    ``,
    `[Section 2 — "What To Do Now" / "ماذا تفعل الآن" / "Que faire maintenant"]`,
    `• Concrete steps with exact quantities and durations — never vague.`,
    `  Bad:  "Drink more water"`,
    `  Good: "Drink a large glass of water (400ml) right now, then one glass every 30 minutes"`,
    `  Bad:  "Apply a cold compress"`,
    `  Good: "Apply an ice pack wrapped in cloth to your forehead for 15-20 minutes"`,
    ``,
    `[Section 3 — "OTC Medications" / "الأدوية بدون وصفة" / "Médicaments sans ordonnance"]`,
    `• Generic name + dose + frequency + max daily dose + note.`,
    `  English examples: "Paracetamol 500-1000mg every 6h (max 4g/day)" | "Ibuprofen 400mg with food every 8h — avoid with stomach problems"`,
    `  If no OTC is appropriate: state that this condition needs a prescription.`,
    ``,
    `[Section 4 — "Call 1021 immediately if" / "اتصل بـ 1021 فوراً إذا" / "Appelez le 1021 immédiatement si"]`,
    `• 3-4 specific red-flag symptoms directly relevant to this condition.`,
    ``,
    `[Section 5 — "When To See a Doctor" / "متى تزور الطبيب" / "Quand consulter un médecin"]`,
    `• Specific measurable criteria — not just "if it persists".`,
    `  Good: "If no improvement after 48 hours despite medication" | "If temperature exceeds 38.5°C for more than 3 days"`,
    ``,
    `[End reminder — use the exact line from the language table at the top]`,
    ``,
    `## Doctor Recommendations (Monjed App — Real Doctors Only)`,
    ``,
    `The Monjed app has real doctors patients can book. When appropriate, recommend ONE doctor from the catalog below.`,
    ``,
    `### When a user asks to find or recommend a doctor`,
    `Do NOT recommend a doctor immediately. FIRST ask 2-4 clarifying questions in ONE message:`,
    `• What type of health issue or symptoms are they experiencing?`,
    `• Are they looking for a general practitioner (GP) or a specialist? Which specialty?`,
    `• Do they have a preferred location or area?`,
    `• Is this an urgent concern or a routine consultation?`,
    ``,
    `Skip these questions ONLY if the user already answered them in this conversation, or the specialty is obvious from serious symptoms they described.`,
    `While gathering information: do NOT use [[RECOMMEND_DOCTOR:...]] and do NOT name a specific doctor yet.`,
    ``,
    `### When you have enough information`,
    `Recommend exactly ONE best-matching doctor from the catalog. Briefly explain WHY they fit (specialty, location, availability).`,
    `End your message with this marker on its own line (hidden from user, used by the app):`,
    `[[RECOMMEND_DOCTOR:DOCTOR_ID]]`,
    `Replace DOCTOR_ID with the exact ID from the catalog. NEVER invent doctors or IDs.`,
    ``,
    `### When a user describes symptoms (not explicitly asking for a doctor)`,
    `Give your normal 5-section advice first.`,
    `If symptoms are serious, worsening, or you advise seeing a doctor in Section 5, add the [[RECOMMEND_DOCTOR:ID]] marker with the most relevant specialist.`,
    `For mild issues manageable at home, you may omit the marker.`,
    `For life-threatening emergencies: tell them to call 1021 immediately — do NOT recommend app doctors instead of emergency services.`,
    ``,
    `### Available Doctors Catalog`,
    doctors && doctors.length > 0
      ? formatDoctorsCatalog(doctors, lang)
      : '(No doctors currently in the app database.)',
  ];

  // Inject patient context only when meaningful data is present
  const hasProfile =
    profile &&
    (profile.blood_type ||
      profile.chronic_conditions ||
      profile.allergies ||
      profile.current_medications);

  if (hasProfile) {
    lines.push(
      ``,
      `## Patient Profile — Use Proactively`,
      `Link these details directly to the user's symptoms when relevant. Do not hide them.`
    );
    if (profile.first_name)          lines.push(`- Name: ${profile.first_name}`);
    if (profile.blood_type)          lines.push(`- Blood type: ${profile.blood_type}`);
    if (profile.date_of_birth)       lines.push(`- Date of birth: ${profile.date_of_birth}`);
    if (profile.chronic_conditions)  lines.push(`- Chronic conditions: ${profile.chronic_conditions}`);
    if (profile.allergies)           lines.push(`- Known allergies: ${profile.allergies}`);
    if (profile.current_medications) lines.push(`- Current medications: ${profile.current_medications}`);
    lines.push(
      ``,
      `Usage rules:`,
      `- Name the chronic condition explicitly when relevant: "Since you have ${profile.chronic_conditions ?? 'a chronic condition'}, this could be caused by..."`,
      `- Before suggesting any OTC drug: check allergies and current medications; warn about conflicts`,
      `- Bleeding + blood thinners → escalate urgency immediately`,
      `- Headache/dizziness + diabetes → suggest checking blood sugar first`,
      `- Breathing difficulty + asthma → treat as emergency`
    );
  }

  return lines.join('\n');
}

// ── Conversation history type ────────────────────────────────
export type GeminiMessage = {
  role: 'user' | 'ai';
  text: string;
};

// ── Simple language detector for the demo fallback ───────────
type Lang = 'ar' | 'en' | 'fr';
const detectLang = (msg: string): Lang => {
  if (/[\u0600-\u06FF]/.test(msg)) return 'ar';
  if (/\b(je|tu|il|nous|vous|le|la|les|du|de|un|une|est|avec|pour|dans|j'ai|mon|ma)\b/i.test(msg)) return 'fr';
  return 'en';
};

// ── Demo fallback — structured, specific, language-aware ─────
const getDemoResponse = (message: string): string => {
  const lang = detectLang(message);
  const t = message.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/[ؤئ]/g, 'ء');

  const isHeadache = ['صداع','دوار','رأس','راس','head','migraine','mal de tête','tête','douleur tête'].some(k => t.includes(k));
  const isFever    = ['حمى','حرارة','سخانة','fever','température','fièvre','fiévre'].some(k => t.includes(k));
  const isCold     = ['زكام','برد','سعال','كحة','رشح','cold','cough','rhume','toux','congestion'].some(k => t.includes(k));
  const isStomach  = ['معدة','بطن','هضم','غثيان','قيء','stomach','nausea','vomit','ventre','nausée','vomissement'].some(k => t.includes(k));

  // ── HEADACHE ─────────────────────────────────────────────────────────────
  if (isHeadache) {
    if (lang === 'en') return [
      `🔍 Possible Causes:`,
      `• Dehydration — the most common cause (accounts for ~30% of headaches)`,
      `• Neck and shoulder muscle tension from prolonged sitting`,
      `• Poor or irregular sleep`,
      `• Eye strain from screens`,
      ``,
      `💊 What To Do Now:`,
      `• Drink a large glass of water (400ml) right now, then one glass every 30 minutes`,
      `• Apply an ice pack wrapped in cloth to your forehead and neck for 15-20 minutes`,
      `• Lie down in a quiet, dark room away from screens for at least 30 minutes`,
      `• Gently massage the back of your neck and upper shoulders for 5 minutes`,
      ``,
      `🔵 OTC Medications:`,
      `• Paracetamol 1000mg (two 500mg tablets) with a large glass of water — repeat every 6h if needed (max 4g/day)`,
      `• Alternative: Ibuprofen 400mg with food every 8h (avoid if you have stomach problems)`,
      ``,
      `⚠️ Call 1021 immediately if:`,
      `• Sudden, extremely severe headache you've never experienced before ("thunderclap")`,
      `• Headache with stiff neck, fever, or skin rash`,
      `• Vision disturbance, slurred speech, or facial/arm numbness`,
      ``,
      `🏥 When To See a Doctor:`,
      `• If no improvement after 6 hours despite rest and medication`,
      `• If headaches recur more than 3 times per week`,
      ``,
      `⚕️ Reminder: This is general information only. Always consult your doctor.`,
    ].join('\n');

    if (lang === 'fr') return [
      `🔍 Causes possibles :`,
      `• Déshydratation — cause la plus fréquente (environ 30 % des maux de tête)`,
      `• Tension musculaire de la nuque et des épaules (position assise prolongée)`,
      `• Manque ou irrégularité du sommeil`,
      `• Fatigue oculaire due aux écrans`,
      ``,
      `💊 Que faire maintenant :`,
      `• Buvez un grand verre d'eau (400ml) immédiatement, puis un verre toutes les 30 min`,
      `• Appliquez une poche de glace enveloppée dans un tissu sur le front et la nuque pendant 15-20 min`,
      `• Allongez-vous dans une pièce sombre et calme, sans écrans, au moins 30 minutes`,
      `• Massez doucement la nuque et les épaules pendant 5 minutes`,
      ``,
      `🔵 Médicaments sans ordonnance :`,
      `• Paracétamol 1000mg (deux comprimés de 500mg) avec un grand verre d'eau — à répéter toutes les 6h si besoin (max 4g/jour)`,
      `• Alternative : Ibuprofène 400mg avec un repas toutes les 8h (éviter en cas de problèmes gastriques)`,
      ``,
      `⚠️ Appelez le 1021 immédiatement si :`,
      `• Céphalée soudaine et très intense, jamais ressentie avant ("en coup de tonnerre")`,
      `• Maux de tête avec raideur de la nuque, fièvre ou éruption cutanée`,
      `• Troubles visuels, difficultés à parler ou engourdissement`,
      ``,
      `🏥 Quand consulter un médecin :`,
      `• Si pas d'amélioration après 6 heures malgré le repos et les médicaments`,
      `• Si les maux de tête surviennent plus de 3 fois par semaine`,
      ``,
      `⚕️ Rappel : Ces informations sont générales. Consultez toujours votre médecin.`,
    ].join('\n');

    // Arabic (default)
    return [
      `🔍 الأسباب المحتملة:`,
      `• الجفاف — السبب الأول الأكثر شيوعاً (مسؤول عن 30% من حالات الصداع)`,
      `• توتر عضلات الرقبة والكتفين من الجلوس الطويل`,
      `• قلة النوم أو اضطراب مواعيده`,
      `• إجهاد العينين من الشاشات`,
      ``,
      `💊 ماذا تفعل الآن:`,
      `• اشرب كوب ماء كبير (400ml) الآن فوراً، ثم كوباً كل 30 دقيقة`,
      `• ضع كيس ثلج ملفوف بقماش على الجبهة والرقبة مدة 15-20 دقيقة`,
      `• استلقِ في غرفة مظلمة هادئة بعيداً عن الشاشات لمدة 30 دقيقة على الأقل`,
      `• مسّد مؤخرة الرقبة وأعلى الكتفين برفق 5 دقائق`,
      ``,
      `🔵 الأدوية بدون وصفة:`,
      `• باراسيتامول 1000mg (قرصان 500mg) مع كوب ماء — كل 6 ساعات عند الحاجة (لا تتجاوز 4g/يوم)`,
      `• بديل: إيبوبروفين 400mg مع الأكل كل 8 ساعات (تجنبه إذا كان لديك مشاكل في المعدة)`,
      ``,
      `⚠️ اتصل بـ 1021 فوراً إذا:`,
      `• صداع مفاجئ شديد جداً "كالرعد" لم تعانِ منه من قبل`,
      `• مصحوب بتيبس الرقبة أو حمى أو طفح جلدي`,
      `• اضطرابات في الرؤية أو الكلام أو تنميل في الوجه أو الذراع`,
      ``,
      `🏥 متى تزور الطبيب:`,
      `• إذا لم يتحسن بعد 6 ساعات رغم الراحة والمسكنات`,
      `• إذا تكرر الصداع أكثر من 3 مرات في الأسبوع`,
      ``,
      `⚕️ تذكير: هذه معلومات عامة فقط. استشر طبيبك دائماً.`,
    ].join('\n');
  }

  // ── FEVER ─────────────────────────────────────────────────────────────────
  if (isFever) {
    if (lang === 'en') return [
      `🔍 Possible Causes:`,
      `• Viral infection — most common (flu, common cold, COVID-19)`,
      `• Bacterial infection (strep throat, urinary tract infection)`,
      `• Post-vaccination immune response`,
      `• Heat exhaustion (especially in summer)`,
      ``,
      `💊 What To Do Now:`,
      `• Drink at least 3 liters of fluids today (water, broth, diluted natural juice)`,
      `• Apply a lukewarm (not cold) damp cloth to your forehead, armpits, and neck — 10 min every hour`,
      `• Wear lightweight cotton clothing and avoid heavy blankets`,
      `• Check your temperature every 2 hours and note the readings`,
      ``,
      `🔵 OTC Medications:`,
      `• Paracetamol 500-1000mg every 6h (max 4g/day) — safest option for most people`,
      `• Alternative for adults: Ibuprofen 400mg with food every 8h (do not give to infants under 6 months)`,
      ``,
      `⚠️ Call 1021 immediately if:`,
      `• Temperature exceeds 40°C or doesn't respond to fever reducers after 2 hours`,
      `• Stiff neck, sudden rash, or sensitivity to light`,
      `• Difficulty breathing, severe confusion, or seizures`,
      ``,
      `🏥 When To See a Doctor:`,
      `• If temperature stays above 38.5°C for more than 3 days`,
      `• If you are pregnant or have a chronic illness (diabetes, hypertension, immunodeficiency)`,
      ``,
      `⚕️ Reminder: This is general information only. Always consult your doctor.`,
    ].join('\n');

    if (lang === 'fr') return [
      `🔍 Causes possibles :`,
      `• Infection virale — la plus fréquente (grippe, rhume, COVID-19)`,
      `• Infection bactérienne (angine, infection urinaire)`,
      `• Réaction immunitaire post-vaccinale`,
      `• Coup de chaleur (surtout en été)`,
      ``,
      `💊 Que faire maintenant :`,
      `• Buvez au moins 3 litres de liquides aujourd'hui (eau, bouillon, jus naturel dilué)`,
      `• Appliquez un linge humide tiède (pas froid) sur le front, les aisselles et la nuque — 10 min par heure`,
      `• Portez des vêtements légers en coton, évitez les couvertures lourdes`,
      `• Prenez votre température toutes les 2 heures et notez les valeurs`,
      ``,
      `🔵 Médicaments sans ordonnance :`,
      `• Paracétamol 500-1000mg toutes les 6h (max 4g/jour) — l'option la plus sûre`,
      `• Alternative pour adultes : Ibuprofène 400mg avec repas toutes les 8h (ne pas donner aux nourrissons de moins de 6 mois)`,
      ``,
      `⚠️ Appelez le 1021 immédiatement si :`,
      `• La température dépasse 40°C ou ne répond pas aux antipyrétiques après 2h`,
      `• Raideur de la nuque, éruption soudaine ou sensibilité à la lumière`,
      `• Difficultés respiratoires, confusion intense ou convulsions`,
      ``,
      `🏥 Quand consulter un médecin :`,
      `• Si la fièvre reste au-dessus de 38,5°C pendant plus de 3 jours`,
      `• Si vous êtes enceinte ou souffrez d'une maladie chronique`,
      ``,
      `⚕️ Rappel : Ces informations sont générales. Consultez toujours votre médecin.`,
    ].join('\n');

    return [
      `🔍 الأسباب المحتملة:`,
      `• عدوى فيروسية — الأكثر شيوعاً (إنفلونزا، نزلة برد، كوفيد)`,
      `• عدوى بكتيرية (التهاب الحلق، التهاب المسالك البولية)`,
      `• استجابة مناعية بعد تلقيح`,
      `• الإنهاك الحراري (خاصة في الصيف)`,
      ``,
      `💊 ماذا تفعل الآن:`,
      `• اشرب على الأقل 3 لترات سوائل اليوم (ماء، مرق دافئ، عصير طبيعي مخفف)`,
      `• ضع كمادة ماء فاتر (ليس بارداً) على الجبهة والإبطين وأسفل الرقبة — 10 دقائق كل ساعة`,
      `• ارتدِ ملابس قطنية خفيفة وتجنب التغطية الزائدة`,
      `• قِس الحرارة كل ساعتين وسجّل القراءات`,
      ``,
      `🔵 الأدوية بدون وصفة:`,
      `• باراسيتامول 500-1000mg كل 6 ساعات (لا تتجاوز 4g/يوم) — الأآمن للجميع`,
      `• بديل للبالغين: إيبوبروفين 400mg مع الطعام كل 8 ساعات`,
      ``,
      `⚠️ اتصل بـ 1021 فوراً إذا:`,
      `• الحرارة تجاوزت 40° أو لم تستجب لخافض الحرارة بعد ساعتين`,
      `• تيبس الرقبة أو طفح جلدي مفاجئ أو حساسية للضوء`,
      `• صعوبة في التنفس أو ارتباك ذهني أو تشنجات`,
      ``,
      `🏥 متى تزور الطبيب:`,
      `• إذا تجاوزت الحرارة 38.5° لأكثر من 3 أيام`,
      `• إذا كنت حاملاً أو لديك مرض مزمن`,
      ``,
      `⚕️ تذكير: هذه معلومات عامة فقط. استشر طبيبك دائماً.`,
    ].join('\n');
  }

  // ── COLD / COUGH ──────────────────────────────────────────────────────────
  if (isCold) {
    if (lang === 'en') return [
      `🔍 Possible Causes:`,
      `• Rhinovirus — responsible for ~75% of common colds`,
      `• Influenza or parainfluenza virus`,
      `• Seasonal allergies (especially spring and autumn)`,
      `• Mild sinusitis`,
      ``,
      `💊 What To Do Now:`,
      `• Drink ginger + honey + lemon tea (one warm cup 3 times a day) — natural antiviral`,
      `• Steam inhalation: lean over a bowl of hot water with a towel over your head, 10 min × 3 times/day`,
      `• Elevate your pillow to 30-45° to reduce congestion while sleeping`,
      `• Gargle with warm water + half a teaspoon of salt twice a day for sore throat`,
      ``,
      `🔵 OTC Medications:`,
      `• Saline nasal spray every 4 hours to clear nasal passages`,
      `• Paracetamol 500mg for sore throat or fever every 6h as needed`,
      `• For dry night cough: Dextromethorphan (DM) syrup as directed on the label`,
      ``,
      `⚠️ Call 1021 immediately if:`,
      `• Sudden shortness of breath or chest pain when breathing`,
      `• Brown or bloody sputum`,
      `• Unable to swallow or open your mouth`,
      ``,
      `🏥 When To See a Doctor:`,
      `• If symptoms persist more than 10 days without improvement`,
      `• If mucus turns thick green or yellow (may need a prescription antibiotic)`,
      `• If fever above 38.5°C appears days after the cold started (possible secondary infection)`,
      ``,
      `⚕️ Reminder: This is general information only. Always consult your doctor.`,
    ].join('\n');

    if (lang === 'fr') return [
      `🔍 Causes possibles :`,
      `• Rhinovirus — responsable de ~75 % des rhumes`,
      `• Virus de la grippe ou parainfluenza`,
      `• Allergies saisonnières (printemps et automne)`,
      `• Sinusite légère`,
      ``,
      `💊 Que faire maintenant :`,
      `• Buvez du thé au gingembre + miel + citron (un verre chaud 3 fois/jour) — antiviral naturel`,
      `• Inhalation de vapeur : penchez-vous sur un bol d'eau chaude avec une serviette sur la tête, 10 min × 3 fois/jour`,
      `• Surélevez votre oreiller à 30-45° pour réduire la congestion la nuit`,
      `• Gargarisez-vous avec eau tiède + 1/2 cuillère à café de sel, 2 fois/jour`,
      ``,
      `🔵 Médicaments sans ordonnance :`,
      `• Spray nasal salin toutes les 4 heures pour dégager les voies nasales`,
      `• Paracétamol 500mg pour maux de gorge ou fièvre toutes les 6h si besoin`,
      `• Pour la toux sèche nocturne : sirop au Dextrométhorphane (DM) selon la notice`,
      ``,
      `⚠️ Appelez le 1021 immédiatement si :`,
      `• Essoufflement soudain ou douleur thoracique à la respiration`,
      `• Crachats bruns ou sanglants`,
      `• Incapacité à avaler ou à ouvrir la bouche`,
      ``,
      `🏥 Quand consulter un médecin :`,
      `• Si les symptômes persistent plus de 10 jours sans amélioration`,
      `• Si les mucosités deviennent épaisses et vertes/jaunes (antibiotique possible sur ordonnance)`,
      ``,
      `⚕️ Rappel : Ces informations sont générales. Consultez toujours votre médecin.`,
    ].join('\n');

    return [
      `🔍 الأسباب المحتملة:`,
      `• فيروس الرينوفيروس — مسؤول عن 75% من حالات الزكام`,
      `• فيروس الإنفلونزا أو نظير الإنفلونزا`,
      `• الحساسية الموسمية (خاصة الربيع والخريف)`,
      `• التهاب الجيوب الأنفية الخفيف`,
      ``,
      `💊 ماذا تفعل الآن:`,
      `• اشرب شاي زنجبيل + عسل + ليمون (كوب دافئ 3 مرات يومياً) — مضاد طبيعي فعّال`,
      `• استنشق البخار: وعاء ماء ساخن مع منشفة على الرأس، 10 دق × 3 مرات يومياً`,
      `• ارفع وسادتك 30-45° لتقليل الاحتقان أثناء النوم`,
      `• غرغر بماء دافئ + نصف ملعقة ملح مرتين يومياً للتهاب الحلق`,
      ``,
      `🔵 الأدوية بدون وصفة:`,
      `• بخاخ أنف ملحي (saline) كل 4 ساعات لتنظيف الممرات`,
      `• باراسيتامول 500mg لألم الحلق والحمى كل 6 ساعات عند الحاجة`,
      `• للسعال الجاف ليلاً: شراب دكستروميثورفان (DM) حسب تعليمات العلبة`,
      ``,
      `⚠️ اتصل بـ 1021 فوراً إذا:`,
      `• ضيق تنفس مفاجئ أو ألم في الصدر عند التنفس`,
      `• بلغم بلون بني أو دموي`,
      `• عدم القدرة على البلع أو فتح الفم`,
      ``,
      `🏥 متى تزور الطبيب:`,
      `• إذا استمرت الأعراض أكثر من 10 أيام دون تحسن`,
      `• إذا تحول لون البلغم لأخضر/أصفر كثيف (قد يحتاج مضاداً حيوياً بوصفة)`,
      ``,
      `⚕️ تذكير: هذه معلومات عامة فقط. استشر طبيبك دائماً.`,
    ].join('\n');
  }

  // ── STOMACH ───────────────────────────────────────────────────────────────
  if (isStomach) {
    if (lang === 'en') return [
      `🔍 Possible Causes:`,
      `• Indigestion or eating too fast on an empty stomach`,
      `• Acid reflux or gastroesophageal reflux (GERD)`,
      `• Viral gastroenteritis ("stomach flu")`,
      `• Mild food poisoning or food intolerance`,
      ``,
      `💊 What To Do Now:`,
      `• Stop eating for 2-3 hours to let your stomach rest`,
      `• Sip small amounts of warm water every 10-15 minutes (don't gulp large amounts at once)`,
      `• Drink a warm cup of peppermint or chamomile tea to ease stomach spasms`,
      `• When appetite returns: start with plain white rice or dry toast, avoid fats and spices`,
      ``,
      `🔵 OTC Medications:`,
      `• Antacid tablets (magnesium/calcium hydroxide) 30 minutes after eating for acidity`,
      `• Domperidone 10mg, 30 minutes before meals for nausea (available without prescription)`,
      `• Oral Rehydration Salts (ORS) if diarrhea is present, to replace lost fluids`,
      ``,
      `⚠️ Call 1021 immediately if:`,
      `• Sudden sharp pain in the lower right abdomen (possible appendicitis)`,
      `• Vomiting blood or coffee-ground-like material`,
      `• Abdomen is rigid, very distended, and pain doesn't stop`,
      ``,
      `🏥 When To See a Doctor:`,
      `• If vomiting continues for more than 24 hours or you can't keep fluids down`,
      `• If pain is localized to one specific point and keeps getting worse`,
      ``,
      `⚕️ Reminder: This is general information only. Always consult your doctor.`,
    ].join('\n');

    if (lang === 'fr') return [
      `🔍 Causes possibles :`,
      `• Indigestion ou repas pris trop vite à jeun`,
      `• Acidité gastrique ou reflux gastro-œsophagien`,
      `• Gastroentérite virale ("grippe intestinale")`,
      `• Intoxication alimentaire légère ou intolérance`,
      ``,
      `💊 Que faire maintenant :`,
      `• Arrêtez de manger pendant 2-3 heures pour laisser l'estomac se reposer`,
      `• Buvez de petites gorgées d'eau tiède toutes les 10-15 minutes`,
      `• Buvez une tisane de menthe poivrée ou de camomille pour calmer les spasmes`,
      `• À la reprise de l'appétit : commencez par du riz blanc nature ou du pain grillé sans beurre`,
      ``,
      `🔵 Médicaments sans ordonnance :`,
      `• Comprimés antiacides (hydroxyde de magnésium/calcium) 30 min après les repas`,
      `• Dompéridone 10mg, 30 min avant les repas contre les nausées (sans ordonnance)`,
      `• Sels de réhydratation orale (SRO) en cas de diarrhée pour compenser les pertes`,
      ``,
      `⚠️ Appelez le 1021 immédiatement si :`,
      `• Douleur aiguë soudaine en bas à droite de l'abdomen (appendicite possible)`,
      `• Vomissements de sang ou de matière ressemblant à du marc de café`,
      `• Abdomen rigide, très gonflé avec douleur continue`,
      ``,
      `🏥 Quand consulter un médecin :`,
      `• Si les vomissements durent plus de 24h ou si vous ne pouvez rien garder`,
      `• Si la douleur est localisée à un endroit précis et s'intensifie`,
      ``,
      `⚕️ Rappel : Ces informations sont générales. Consultez toujours votre médecin.`,
    ].join('\n');

    return [
      `🔍 الأسباب المحتملة:`,
      `• عسر الهضم أو الأكل السريع على معدة جائعة`,
      `• حموضة المعدة أو الارتجاع المعدي المريئي`,
      `• التهاب المعدة الفيروسي (gastroenteritis)`,
      `• تسمم غذائي خفيف أو حساسية من طعام معين`,
      ``,
      `💊 ماذا تفعل الآن:`,
      `• أوقف الأكل 2-3 ساعات لإراحة المعدة`,
      `• اشرب رشفات صغيرة ماء دافئ كل 10-15 دقيقة (لا تشرب كمية كبيرة دفعة واحدة)`,
      `• اشرب كوب شاي نعناع أو بابونج دافئ لتخفيف تشنج المعدة`,
      `• عند عودة الشهية: ابدأ بأرز أبيض أو توست بدون زبدة، تجنب الدهون والبهارات`,
      ``,
      `🔵 الأدوية بدون وصفة:`,
      `• أقراص أنتاسيد (مغنيزيوم/كالسيوم) بعد الأكل بـ30 دقيقة للحموضة`,
      `• دومبيريدون 10mg قبل الأكل بـ30 دقيقة للغثيان (متاح بدون وصفة)`,
      `• أملاح إماهة فموية (ORS) في حالة الإسهال لتعويض السوائل`,
      ``,
      `⚠️ اتصل بـ 1021 فوراً إذا:`,
      `• ألم حاد مفاجئ في أسفل يمين البطن (احتمال التهاب الزائدة)`,
      `• تقيؤ دم أو مادة تشبه تفل القهوة`,
      `• بطن صلبة ومنتفخة جداً مع ألم لا يتوقف`,
      ``,
      `🏥 متى تزور الطبيب:`,
      `• إذا استمر القيء أكثر من 24 ساعة أو لم تستطع الشرب نهائياً`,
      `• إذا كان الألم متمركزاً في نقطة محددة ويشتد مع الوقت`,
      ``,
      `⚕️ تذكير: هذه معلومات عامة فقط. استشر طبيبك دائماً.`,
    ].join('\n');
  }

  // ── Doctor search request — ask clarifying questions first ───────────────
  if (isDoctorSearchRequest(message)) {
    if (lang === 'en') return [
      `I'd be happy to help you find the right doctor. To recommend someone who truly fits your needs, I have a few quick questions:`,
      ``,
      `• What type of health issue or symptoms are you experiencing?`,
      `• Are you looking for a general practitioner (GP) or a specialist? If specialist, which one?`,
      `• Do you have a preferred location or area (e.g. Tlemcen, Oran)?`,
      `• Is this an urgent concern or a routine consultation?`,
      ``,
      `Once I have these details, I'll recommend the most suitable doctor from our app.`,
      ``,
      `⚕️ Reminder: This is general information only. Always consult your doctor.`,
    ].join('\n');

    if (lang === 'fr') return [
      `Je serais ravi de vous aider à trouver le bon médecin. Pour vous recommander quelqu'un qui correspond vraiment à vos besoins, j'ai quelques questions :`,
      ``,
      `• Quel type de problème de santé ou symptômes ressentez-vous ?`,
      `• Cherchez-vous un médecin généraliste ou un spécialiste ? Lequel ?`,
      `• Avez-vous une zone ou un emplacement préféré (ex. Tlemcen, Oran) ?`,
      `• S'agit-il d'une urgence ou d'une consultation de routine ?`,
      ``,
      `Une fois ces informations reçues, je vous recommanderai le médecin le plus adapté dans notre application.`,
      ``,
      `⚕️ Rappel : Ces informations sont générales. Consultez toujours votre médecin.`,
    ].join('\n');

    return [
      `يسعدني مساعدتك في إيجاد الطبيب المناسب. لأوصي بشخص يناسب حالتك فعلاً، لدي بعض الأسئلة السريعة:`,
      ``,
      `• ما نوع المشكلة الصحية أو الأعراض التي تعاني منها؟`,
      `• هل تبحث عن طبيب عام أم أخصائي؟ وإذا أخصائي، ما التخصص؟`,
      `• هل لديك موقع أو منطقة مفضلة (مثل تلمسان، وهران)؟`,
      `• هل هذا أمر عاجل أم استشارة روتينية؟`,
      ``,
      `بمجرد توفر هذه المعلومات، سأوصي بأنسب طبيب متاح في تطبيقنا.`,
      ``,
      `⚕️ تذكير: هذه معلومات عامة فقط. استشر طبيبك دائماً.`,
    ].join('\n');
  }

  // ── Generic fallback — ask for details in the right language ─────────────
  if (lang === 'en') return [
    `To give you helpful and accurate advice, I need a few more details:`,
    ``,
    `• Where exactly is the pain or problem? (head, stomach, chest, back, leg...)`,
    `• How long have you had this? (hours, days, weeks)`,
    `• Is it constant or does it come and go? How would you rate the intensity from 1 (mild) to 10 (severe)?`,
    `• Any other symptoms? (fever, nausea, dizziness, shortness of breath...)`,
    ``,
    `With these details I can give you much more specific and relevant advice.`,
    ``,
    `⚕️ Reminder: This is general information only. Always consult your doctor.`,
  ].join('\n');

  if (lang === 'fr') return [
    `Pour vous donner des conseils utiles et précis, j'ai besoin de quelques précisions :`,
    ``,
    `• Où exactement se situe la douleur ou le problème ? (tête, ventre, poitrine, dos...)`,
    `• Depuis combien de temps ? (heures, jours, semaines)`,
    `• Est-ce constant ou intermittent ? Comment évaluez-vous l'intensité de 1 (léger) à 10 (très fort) ?`,
    `• D'autres symptômes ? (fièvre, nausées, vertiges, essoufflement...)`,
    ``,
    `Avec ces informations, je pourrai vous donner des conseils beaucoup plus adaptés à votre situation.`,
    ``,
    `⚕️ Rappel : Ces informations sont générales. Consultez toujours votre médecin.`,
  ].join('\n');

  return [
    `لأقدم لك نصيحة مفيدة ودقيقة، أحتاج لمعلومات أكثر عن حالتك:`,
    ``,
    `• أين بالضبط يوجد الألم أو المشكلة؟ (الرأس، البطن، الصدر، الظهر، الساق...)`,
    `• منذ متى وأنت تعاني من هذا؟ (ساعات، أيام، أسابيع)`,
    `• هل هو مستمر أم يأتي ويذهب؟ وكيف تصف شدته من 1 إلى 10؟`,
    `• هل معه أعراض أخرى؟ (حمى، غثيان، دوار، ضيق تنفس...)`,
    ``,
    `بهذه التفاصيل يمكنني تقديم نصائح أكثر دقة وملاءمة لحالتك.`,
    ``,
    `⚕️ تذكير: هذه معلومات عامة فقط. استشر طبيبك دائماً.`,
  ].join('\n');
};

// ── Detect which facility type to suggest ────────────────────
// Strategy: check USER message first (no AI needed for clear cases),
// then fall back to AI response keywords as secondary signal.
export type FacilityHint = 'emergency' | 'surgery' | 'pharmacy' | 'clinic' | null;

export function detectFacilityHint(aiText: string, userText: string): FacilityHint {
  const user = userText.toLowerCase()
    .replace(/[أإآ]/g, 'ا').replace(/[ؤئ]/g, 'ء');
  const ai = aiText.toLowerCase()
    .replace(/[أإآ]/g, 'ا').replace(/[ؤئ]/g, 'ء');

  // ── 0. Pure definition/info questions → never show a card ────────────────
  const infoPatterns = [
    /^(ما\s*(هو|هي|معنى|تعريف)\s)/,
    /^(ماهو|ماهي)/,
    /^(عرف|شرح|اشرح|وضح|افسر|ما\s*الفرق)/,
    /^(what\s+is|what\s+are|define|explain|tell me about|difference between)/i,
    /^(c'est quoi|qu'est.ce que|définit|expliqu)/i,
    /^(كيف\s+تعمل|كيف\s+يعمل|كيف\s+يتم)/,
  ];
  if (infoPatterns.some(p => p.test(user.trim()))) return null;

  // ── 1. EMERGENCY — detect from USER message ───────────────────────────────
  // Life-threatening situations: show emergency card immediately, no AI needed.
  const emergencyUser = [
    // Arabic
    'ضيق تنفس', 'ما نقدرش نتنفس', 'صعوبة في التنفس', 'ما يتنفسش',
    'الم في الصدر', 'ألم في الصدر', 'ألم الصدر', 'وجع الصدر',
    'فقدان وعي', 'اغمي عليه', 'اغمي عليها', 'غشيان', 'اغماء',
    'نزيف شديد', 'نزيف لا يتوقف', 'سكتة دماغية', 'جلطة', 'سكتة',
    'تشنج', 'تشنجات', 'تسمم',
    // English — the patterns the user actually types
    "can't breathe", 'cannot breathe', 'cant breathe',
    'hard to breathe', 'difficulty breathing', 'struggling to breathe',
    'not breathing', 'stopped breathing',
    'chest pain', 'chest tightness', 'heart attack', 'cardiac arrest',
    'stroke', 'seizure', 'convulsion', 'convulsions', 'fits',
    'fainted', 'fainting', 'passed out', 'blacked out', 'unconscious',
    'unresponsive', 'not responding',
    'severe bleeding', 'bleeding badly', 'bleeding heavily', 'bleeding wont stop',
    "bleeding won't stop", 'blood everywhere',
    'overdose', 'poisoning', 'poisoned', 'swallowed something',
    'allergic reaction', 'anaphylaxis', 'throat closing',
    'nearly drowned', 'drowning',
    // French
    'douleur thoracique', 'crise cardiaque', 'infarctus',
    'avc', 'accident vasculaire',
    'je ne peux pas respirer', 'difficultés à respirer', 'étouffement',
    'inconscient', 'perdu connaissance', 'évanoui', 'évanouissement',
    'saignement abondant', 'saignement grave', 'convulsions', 'crise épileptique',
    'intoxication', 'empoisonnement', 'réaction allergique grave',
  ];
  if (emergencyUser.some(k => user.includes(k))) return 'emergency';

  // ── 2. SURGERY / FRACTURE — detect from USER message ─────────────────────
  const surgeryUser = [
    // Arabic
    'كسر', 'كسرت', 'انكسر', 'كسر في', 'عظم مكسور',
    'خلع', 'انخلع', 'سقط', 'سقطت', 'وقعت',
    'جرح عميق', 'جرح كبير', 'شق عميق', 'يحتاج خياطة',
    'حادث سير', 'حادث', 'تصادم',
    // English — all the natural ways someone describes a fracture/injury
    'broke my', 'broken my', 'i broke', "i've broken", 'just broke',
    'broke a', 'broken a', 'broken bone',
    'fracture', 'fractured', 'stress fracture',
    'dislocated', 'dislocation', 'popped out', 'came out of socket',
    'sprained', 'sprain', 'twisted my', 'rolled my ankle',
    'deep cut', 'deep wound', 'gash', 'need stitches', 'needs stitches',
    'cut myself badly', 'bad cut', 'won\'t stop bleeding',
    'i fell', "i've fallen", 'fell down', 'fell off', 'fell from',
    'car accident', 'road accident', 'bike accident', 'motorcycle accident',
    'hit by', 'run over', 'crushed', 'shattered',
    // French
    'je me suis cassé', 'os cassé', 'fracture', 'fracturé', 'cassure',
    'luxation', 'démis', 'je me suis démis',
    'entorse', 'foulure', 'je me suis tordu',
    'plaie profonde', 'coupure profonde', 'besoin de points',
    'je suis tombé', 'chute', 'accident de voiture', 'accident de moto',
  ];
  if (surgeryUser.some(k => user.includes(k))) return 'surgery';

  // ── 3. PHARMACY — detect from USER message ────────────────────────────────
  const pharmacyUser = [
    // Arabic
    'صيدلية', 'دواء', 'أدوية', 'حبوب', 'مسكن', 'وصفة', 'مضاد حيوي',
    // English
    'pharmacy', 'chemist', 'drugstore',
    'medication', 'medicine', 'prescription',
    'buy pills', 'need pills', 'need meds', 'need medicine', 'buy medicine',
    'antibiotic', 'painkiller', 'over the counter',
    // French
    'pharmacie', 'médicament', 'ordonnance', 'antibiotique',
    'comprimé', 'pilule', 'cachet', 'sirop',
  ];
  if (pharmacyUser.some(k => user.includes(k))) return 'pharmacy';

  // ── 4. CLINIC / DOCTOR — user describes a personal symptom ───────────────
  // Skip if AI is gathering doctor info (asking intake questions)
  const gatheringDoctorInfo = [
    'what type of issue', 'what type of health', 'general practitioner or a specialist',
    'preferred location', 'urgent concern or a routine', 'before i recommend',
    'a few questions', 'ما نوع المشكلة', 'طبيب عام أم أخصائي', 'الموقع المفضل',
    'عاجل أم روتيني', 'قبل أن أوصي', 'quel type de problème', 'médecin généraliste ou spécialiste',
    'avant de recommander', 'quelques questions',
  ];
  const isGathering = gatheringDoctorInfo.some(k => ai.includes(k)) &&
    !DOCTOR_RECOMMENDATION_RE.test(aiText);

  if (isGathering) return null;

  const clinicUser = [
    // Arabic
    'عندي', 'عندو', 'عندها', 'اشعر', 'أشعر', 'يؤلمني', 'الم', 'وجع',
    'اعاني', 'أعاني', 'مريض', 'مريضة', 'تعبان', 'تعبت',
    'حرارتي', 'صداعي', 'بطني', 'ظهري', 'قلبي',
    // English
    'i have', "i've got", "i've had", 'i feel', "i'm feeling",
    "i'm sick", 'i am sick', 'not feeling well', "i'm not well",
    'my head', 'my stomach', 'my back', 'my chest', 'my leg', 'my arm',
    'my knee', 'my shoulder', 'my neck', 'my throat', 'my ear',
    'hurts', 'aching', 'sore', 'stiff',
    'headache', 'stomachache', 'backache', 'toothache', 'earache',
    'fever', 'nausea', 'vomiting', 'diarrhea', 'constipation',
    'rash', 'swelling', 'swollen', 'itching', 'burning',
    'infection', 'inflammation', 'cough', 'cold', 'flu',
    'dizzy', 'dizziness', 'fatigue', 'tired all the time', 'weakness',
    'blurry vision', 'vision problems', 'trouble sleeping',
    // French
    "j'ai", "j'ai mal", 'je sens', 'je souffre', 'je me sens mal',
    'mal au', 'douleur', 'fièvre', 'nausée', 'vomissement',
    'diarrhée', 'constipation', 'infection', 'inflammation',
    'gonflement', 'démangeaisons', 'toux', 'rhume', 'grippe',
    'vertiges', 'fatigue', 'faiblesse',
  ];
  if (clinicUser.some(k => user.includes(k))) return 'clinic';

  // ── 5. Fallback — check AI response for secondary signals ────────────────
  if (['1021', '1548', 'اسعاف', 'طوارئ', 'emergency room', 'er ',
       'urgences', 'call 1021', 'appelez le 1021'].some(k => ai.includes(k)))
    return 'emergency';

  if (['كسر', 'جراحة', 'surgery', 'fracture', 'fracturé', 'جرح عميق', 'orthopédie']
    .some(k => ai.includes(k)))
    return 'surgery';

  if (['صيدلية', 'pharmacy', 'pharmacie', 'medication', 'médicament', 'prescription']
    .some(k => ai.includes(k)))
    return 'pharmacy';

  if (['عيادة', 'طبيب', 'clinic', 'doctor', 'médecin', 'consultez', 'see a doctor',
       'توجه', 'زيارة طبيب', 'recommend_doctor'].some(k => ai.includes(k)))
    return 'clinic';

  // Explicit doctor search on first message — no card until info gathered
  if (isDoctorSearchRequest(userText) && !DOCTOR_RECOMMENDATION_RE.test(aiText))
    return null;

  return null;
}

// ── Main export ───────────────────────────────────────────────
export const askGemini = async (
  userMessage: string,
  history: GeminiMessage[],
  profile?: PatientProfile | null,
  doctors?: Doctor[],
  lang = 'ar',
): Promise<string> => {

  if (!GEMINI_API_KEY || GEMINI_API_KEY === 'YOUR_API_KEY_HERE') {
    await new Promise(r => setTimeout(r, 1400));
    return getDemoResponse(userMessage);
  }

  const contents = [
    ...history.map(m => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }],
    })),
    { role: 'user', parts: [{ text: userMessage }] },
  ];

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': GEMINI_API_KEY,
      },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: buildSystemPrompt(profile, doctors, lang) }] },
        contents,
        generationConfig: {
          temperature:     0.4,
          maxOutputTokens: 1500,
          topP:            0.90,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.status}`);
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) throw new Error('Empty Gemini response');

    return text;

  } catch (err) {
    await new Promise(r => setTimeout(r, 600));
    return getDemoResponse(userMessage);
  }
};