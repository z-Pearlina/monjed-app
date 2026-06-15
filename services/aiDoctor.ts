// Doctor recommendation helpers for the AI assistant
import type { Doctor } from '@/services/supabase';
import { localized } from '@/services/supabase';
import type { GeminiMessage } from '@/services/gemini';

export const DOCTOR_RECOMMENDATION_RE =
  /\[\[RECOMMEND_DOCTOR:([^\]]+)\]\]/;

/** Strip the machine-readable marker from AI text before displaying to the user. */
export function parseDoctorRecommendation(text: string): {
  cleanText: string;
  doctorId: string | null;
} {
  const match = text.match(DOCTOR_RECOMMENDATION_RE);
  if (!match) return { cleanText: text.trim(), doctorId: null };
  const cleanText = text.replace(DOCTOR_RECOMMENDATION_RE, '').trim();
  return { cleanText, doctorId: match[1].trim() };
}

/** Format the available doctors catalog for the Gemini system prompt. */
export function formatDoctorsCatalog(doctors: Doctor[], lang: string): string {
  if (doctors.length === 0) {
    return '(No doctors currently available in the app database.)';
  }
  return doctors
    .map(d => {
      const name = localized(d, 'full_name', lang);
      const specialty = localized(d, 'specialty', lang);
      const hospital = localized(d, 'hospital', lang);
      const avail = d.is_available ? 'yes' : 'no';
      return `- ID: ${d.id} | ${name} | Specialty: ${specialty} | Location: ${hospital} | Available: ${avail} | Rating: ${d.rating}/5`;
    })
    .join('\n');
}

/** User explicitly asks to find or recommend a doctor. */
export function isDoctorSearchRequest(text: string): boolean {
  const t = normalize(text);
  const patterns = [
    'طبيب', 'دكتور', 'دكتورة', 'عيادة', 'أنصحني بطبيب', 'اقترح طبيب',
    'وين نلقى طبيب', 'أريد طبيب', 'ابحث عن طبيب', 'أحتاج طبيب',
    'recommend a doctor', 'recommend doctor', 'find a doctor', 'find me a doctor',
    'suggest a doctor', 'need a doctor', 'looking for a doctor', 'which doctor',
    'book a doctor', 'see a doctor', 'doctor recommendation',
    'médecin', 'docteur', 'trouver un médecin', 'chercher un médecin',
    'recommande un médecin', 'recommandez un médecin', 'besoin d\'un médecin',
    'quel médecin', 'prendre rendez-vous',
  ];
  return patterns.some(p => t.includes(normalize(p)));
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/[ؤئ]/g, 'ء');
}

/** AI is asking intake questions before recommending — don't show a doctor card yet. */
export function isAiGatheringDoctorInfo(
  aiText: string,
  userText: string,
  history: GeminiMessage[],
): boolean {
  if (DOCTOR_RECOMMENDATION_RE.test(aiText)) return false;

  const allUserText = [
    ...history.filter(m => m.role === 'user').map(m => m.text),
    userText,
  ].join(' ');

  const explicitSearch = isDoctorSearchRequest(userText) ||
    history.some(m => m.role === 'user' && isDoctorSearchRequest(m.text));

  if (!explicitSearch) {
    // Symptom flow: only block card when AI is clearly asking doctor-intake questions
    return isAskingDoctorIntakeQuestions(aiText) && !hasEnoughContextForRecommendation(allUserText);
  }

  // Explicit doctor request: need enough context AND AI must not still be asking intake Qs
  if (isAskingDoctorIntakeQuestions(aiText)) return true;
  return !hasEnoughContextForRecommendation(allUserText);
}

function isAskingDoctorIntakeQuestions(aiText: string): boolean {
  const t = aiText.toLowerCase();
  const intakeSignals = [
    'what type of issue', 'what type of health', 'what symptoms',
    'general practitioner or a specialist', 'gp or specialist',
    'preferred location', 'preferred area', 'which area',
    'urgent concern or a routine', 'urgent or routine',
    'before i recommend', 'before recommending', 'to recommend the right',
    'a few questions', 'need a few details', 'tell me more about',
    'ما نوع المشكلة', 'ما نوع الأعراض', 'ما المشكلة التي',
    'طبيب عام أم أخصائي', 'أخصائي أم طبيب عام',
    'الموقع المفضل', 'المنطقة المفضلة', 'أين تفضل',
    'هل الأمر عاجل', 'عاجل أم روتيني', 'استشارة عاجلة أم روتينية',
    'قبل أن أوصي', 'لأوصي بالطبيب المناسب', 'أحتاج بعض المعلومات',
    'quel type de problème', 'médecin généraliste ou spécialiste',
    'emplacement préféré', 'zone préférée', 'urgent ou de routine',
    'avant de recommander', 'quelques questions', 'j\'ai besoin de quelques',
  ];
  const hasQuestion = (aiText.match(/\?/g) || []).length >= 1;
  const hasIntakeSignal = intakeSignals.some(s => t.includes(s));
  return hasIntakeSignal || (hasQuestion && (
    t.includes('specialist') || t.includes('أخصائي') || t.includes('spécialiste') ||
    t.includes('location') || t.includes('موقع') || t.includes('emplacement') ||
    t.includes('urgent') || t.includes('عاجل') || t.includes('urgent')
  ));
}

function hasEnoughContextForRecommendation(combinedUserText: string): boolean {
  const t = normalize(combinedUserText);
  const hasIssue = [
    'صداع', 'حمى', 'بطن', 'ظهر', 'قلب', 'جلد', 'عين', 'أسنان', 'عظام',
    'سعال', 'زكام', 'ضغط', 'سكر', 'حساسية', 'ألم', 'وجع', 'تعب',
    'headache', 'fever', 'stomach', 'back', 'chest', 'heart', 'skin',
    'eye', 'dental', 'bone', 'cough', 'cold', 'pressure', 'diabetes',
    'allergy', 'pain', 'rash', 'nausea', 'dizzy',
    'mal de tête', 'fièvre', 'ventre', 'dos', 'poitrine', 'coeur',
    'peau', 'oeil', 'dent', 'toux', 'rhume', 'douleur',
    'عام', 'general', 'général', 'routine', 'روتين', 'checkup', 'فحص',
    'أطفال', 'child', 'pediatr', 'pédiatr',
    'جلدية', 'dermat', 'عيون', 'ophthalm', 'ophtalm',
  ].some(k => t.includes(normalize(k)));

  const hasPreference = [
    'عام', 'أخصائي', 'specialist', 'general', 'gp', 'généraliste', 'spécialiste',
    'عاجل', 'urgent', 'routine', 'روتين', 'tlemcen', 'تلمسان', 'oran', 'وهران',
    'قريب', 'near', 'proche', 'location', 'موقع', 'منطقة', 'area',
  ].some(k => t.includes(normalize(k)));

  // Need at least a health issue/specialty AND one preference signal (type, urgency, or location)
  return hasIssue && hasPreference;
}

/** Specialty keyword groups for fallback matching when AI omits the marker. */
const SPECIALTY_GROUPS: { keys: string[]; match: (doc: Doctor, lang: string) => boolean }[] = [
  {
    keys: ['قلب', 'ضغط', 'heart', 'cardio', 'cardiac', 'coeur', 'tension'],
    match: (d, lang) => /cardio|قلب|heart|coeur/i.test(localized(d, 'specialty', lang)),
  },
  {
    keys: ['أطفال', 'طفل', 'child', 'kid', 'baby', 'infant', 'pédiatr', 'pediatr'],
    match: (d, lang) => /أطفال|pediatr|pédiatr|child/i.test(localized(d, 'specialty', lang)),
  },
  {
    keys: ['جلد', 'جلدية', 'skin', 'rash', 'acne', 'dermat', 'peau'],
    match: (d, lang) => /جلد|dermat|skin|peau/i.test(localized(d, 'specialty', lang)),
  },
  {
    keys: ['عين', 'عيون', 'vision', 'eye', 'ophthalm', 'ophtalm', 'vue'],
    match: (d, lang) => /عيون|ophthalm|ophtalm|eye/i.test(localized(d, 'specialty', lang)),
  },
  {
    keys: ['أسنان', 'سن', 'dental', 'tooth', 'dent', 'dents'],
    match: (d, lang) => /أسنان|dental|dent/i.test(localized(d, 'specialty', lang)),
  },
  {
    keys: ['عظام', 'كسر', 'ظهر', 'مفصل', 'orthop', 'bone', 'fracture', 'back pain'],
    match: (d, lang) => /عظام|orthop|bone/i.test(localized(d, 'specialty', lang)),
  },
  {
    keys: ['عام', 'general', 'général', 'gp', 'family', 'أسرة', 'checkup', 'فحص'],
    match: (d, lang) => /عام|general|général|family|أسرة/i.test(localized(d, 'specialty', lang)),
  },
];

const AVAILABILITY_BONUS        = 2;
const SPECIALTY_MATCH_BONUS     = 10;
const LOCATION_MATCH_BONUS      = 5;
const URGENCY_AVAILABILITY_BONUS = 3;
const MIN_SPECIALTY_SCORE       = 10;

function scoreDoctor(doc: Doctor, combinedText: string, lang: string): number {
  const t = normalize(combinedText);
  let score = doc.rating;

  if (doc.is_available) score += AVAILABILITY_BONUS;

  for (const group of SPECIALTY_GROUPS) {
    if (group.keys.some(k => t.includes(normalize(k))) && group.match(doc, lang)) {
      score += SPECIALTY_MATCH_BONUS;
    }
  }

  const hospital = normalize(localized(doc, 'hospital', lang));
  if (t.includes('oran') || t.includes('وهران')) {
    if (hospital.includes('oran') || hospital.includes('وهران')) score += LOCATION_MATCH_BONUS;
  }
  if (t.includes('tlemcen') || t.includes('تلمسان')) {
    if (hospital.includes('tlemcen') || hospital.includes('تلمسان')) score += LOCATION_MATCH_BONUS;
  }

  if (t.includes('urgent') || t.includes('عاجل')) {
    if (doc.is_available) score += URGENCY_AVAILABILITY_BONUS;
  }

  return score;
}

/** Pick the best-matching doctor from the catalog (fallback when AI omits the marker). */
export function matchDoctorFromContext(
  doctors: Doctor[],
  userText: string,
  history: GeminiMessage[],
  lang: string,
): Doctor | null {
  if (doctors.length === 0) return null;

  const combined = [
    ...history.map(m => m.text),
    userText,
  ].join(' ');

  const ranked = [...doctors].sort(
    (a, b) => scoreDoctor(b, combined, lang) - scoreDoctor(a, combined, lang),
  );

  const best = ranked[0];
  const bestScore = scoreDoctor(best, combined, lang);
  if (bestScore >= MIN_SPECIALTY_SCORE) return best;

  // Default to highest-rated available GP
  const avail = doctors.filter(d => d.is_available);
  const pool = avail.length > 0 ? avail : doctors;
  const gps = pool.filter(d =>
    /عام|general|général|family|أسرة/i.test(localized(d, 'specialty', lang)),
  );
  return (gps.length > 0 ? gps : pool).sort((a, b) => b.rating - a.rating)[0] ?? null;
}

/** Resolve which doctor card to show, if any. */
export function resolveRecommendedDoctor(
  doctors: Doctor[],
  aiText: string,
  userText: string,
  history: GeminiMessage[],
  lang: string,
): Doctor | null {
  const { doctorId } = parseDoctorRecommendation(aiText);

  if (doctorId) {
    const found = doctors.find(d => d.id === doctorId);
    if (found) return found;
  }

  if (isAiGatheringDoctorInfo(aiText, userText, history)) return null;

  // Fallback: smart match when AI advises seeing a doctor but omitted the marker
  const allUserText = [
    ...history.filter(m => m.role === 'user').map(m => m.text),
    userText,
  ];
  const hadDoctorSearch = allUserText.some(t => isDoctorSearchRequest(t));

  // Explicit recommendation language (not generic "when to see a doctor" section headers)
  const explicitRecommendation = [
    'i recommend', 'i suggest', 'أوصي بـ', 'أنصح بـ', 'أنصحك بزيارة',
    'je recommande', 'je vous recommande', 'je suggère',
    'most suitable doctor', 'أنسب طبيب', 'الطبيب المناسب', 'médecin le plus adapté',
    'based on your', 'بناءً على', 'en fonction de',
  ].some(k => aiText.toLowerCase().includes(k.toLowerCase()));

  if (hadDoctorSearch && hasEnoughContextForRecommendation(allUserText.join(' '))) {
    return matchDoctorFromContext(doctors, userText, history, lang);
  }

  if (explicitRecommendation) {
    return matchDoctorFromContext(doctors, userText, history, lang);
  }

  return null;
}
