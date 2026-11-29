import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  Platform, Animated, PanResponder,
  Linking, Dimensions, Keyboard,
} from 'react-native';
import {
  KeyboardAvoidingView,
  useReanimatedKeyboardAnimation,
} from 'react-native-keyboard-controller';
import RNReanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { Image }  from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Send, MoreHorizontal, ArrowLeft, Bot,
  Stethoscope, MessageCircle, ChevronLeft, Trash2,
  AlertTriangle, MapPin, Phone, Navigation,
  Clock, User, Calendar,
} from 'lucide-react-native';
import { router, useFocusEffect } from 'expo-router';
import { useAuth }  from '@/hooks/useAuth';
import { useI18n } from '@/hooks/useI18n';
import { Colors }   from '@/constants/colors';
import { Fonts }    from '@/constants/fonts';
import { askGemini, detectFacilityHint, GeminiMessage } from '@/services/gemini';
import { parseDoctorRecommendation, resolveRecommendedDoctor } from '@/services/aiDoctor';
import { saveAIChat, getAIChats, deleteAIChat, AIChat, getDoctors, localized, type Doctor } from '@/services/supabase';
import { rs } from '@/utils/responsive';

const { width: SW } = Dimensions.get('window');
const BG       = '#ECF4F3';
const CIRCLE   = '#BEEAE5';
const DARK     = '#1A2B2A';
const SUBCOLOR = '#6B8F8D';

/* ════════════════════════════════════════════════════════════
   FACILITY DATABASE  ── realistic Tlemcen-area mock data
════════════════════════════════════════════════════════════ */
type FacilityType = 'emergency' | 'surgery' | 'clinic' | 'pharmacy';

type Facility = {
  id:        string;
  type:      FacilityType;
  name:      string;
  doctor?:   string;
  specialty: string;
  distance:  string;
  address:   string;
  phone:     string;
  hours:     string;
  rating:    number;
  lat:       number;
  lng:       number;
  urgent:    boolean;
  doctorId?: string;
};

/* Tlemcen center ≈ 34.883 N, -1.315 W */
const FACILITIES: Record<FacilityType, Facility[]> = {
  emergency: [
    { id:'e1', type:'emergency', name:'مستشفى الشيخ خليفة بوخلوف – طوارئ', specialty:'طوارئ وإنعاش', distance:'1.1 كم', address:'طريق القصبة، تلمسان', phone:'1021', hours:'24 ساعة', rating:4.2, lat:34.8900, lng:-1.3100, urgent:true },
    { id:'e2', type:'emergency', name:'مستشفى ابن سينا الجامعي – طوارئ',   specialty:'طوارئ عامة',   distance:'1.8 كم', address:'حي بن يوسف، تلمسان',   phone:'1021', hours:'24 ساعة', rating:4.0, lat:34.8850, lng:-1.3050, urgent:true },
  ],
  surgery: [
    { id:'s1', type:'surgery', name:'مركز الجراحة التخصصي', specialty:'جراحة عظام وطوارئ', distance:'1.5 كم', address:'شارع المقراني، تلمسان', phone:'043 27 11 00', hours:'24 ساعة', rating:4.4, lat:34.8870, lng:-1.3170, urgent:true },
    { id:'s2', type:'surgery', name:'مستشفى الأمل – قسم الجراحة', specialty:'جراحة عامة', distance:'2.2 كم', address:'شارع أبو بكر الصديق', phone:'043 27 22 00', hours:'24 ساعة', rating:4.1, lat:34.8920, lng:-1.3220, urgent:true },
  ],
  clinic: [
    { id:'c1', type:'clinic', name:'عيادة الدكتور محمد بلقاسمي', doctor:'د. محمد بلقاسمي',   specialty:'طب عام وأمراض داخلية',  distance:'0.6 كم', address:'شارع زيان عاشور، تلمسان',    phone:'043 26 44 11', hours:'08:00 – 20:00', rating:4.7, lat:34.8810, lng:-1.3180, urgent:false },
    { id:'c2', type:'clinic', name:'عيادة الدكتورة سعاد بوضياف', doctor:'د. سعاد بوضياف',   specialty:'طب الأطفال والأسرة',      distance:'0.9 كم', address:'حي القدس، تلمسان',          phone:'043 26 55 22', hours:'09:00 – 18:00', rating:4.5, lat:34.8840, lng:-1.3200, urgent:false },
    { id:'c3', type:'clinic', name:'مركز الصحة التكاملي',         doctor:'فريق طبي متخصص',   specialty:'طب عام • أنف وأذن وحنجرة', distance:'1.4 كم', address:'شارع الأمير عبد القادر',     phone:'043 26 66 33', hours:'08:00 – 19:00', rating:4.3, lat:34.8790, lng:-1.3140, urgent:false },
    { id:'c4', type:'clinic', name:'عيادة الدكتور أحمد بن علي',  doctor:'د. أحمد بن علي',    specialty:'أمراض القلب والضغط',      distance:'1.1 كم', address:'حي الوسط، تلمسان',          phone:'043 26 77 44', hours:'09:00 – 17:00', rating:4.6, lat:34.8855, lng:-1.3160, urgent:false },
  ],
  pharmacy: [
    { id:'p1', type:'pharmacy', name:'صيدلية الهلال الأحمر', specialty:'صيدلية عامة',     distance:'0.3 كم', address:'شارع الأمير عبد القادر',   phone:'043 20 44 33', hours:'08:00 – 23:00', rating:4.6, lat:34.8820, lng:-1.3155, urgent:false },
    { id:'p2', type:'pharmacy', name:'صيدلية النور',          specialty:'أدوية مزمنة',     distance:'0.5 كم', address:'حي القدس، تلمسان',         phone:'043 20 77 66', hours:'08:00 – 22:00', rating:4.4, lat:34.8808, lng:-1.3165, urgent:false },
    { id:'p3', type:'pharmacy', name:'صيدلية ابن سينا',       specialty:'صيدلية + مستلزمات', distance:'0.8 كم', address:'شارع الشهداء، تلمسان',   phone:'043 20 99 10', hours:'07:30 – 21:00', rating:4.5, lat:34.8835, lng:-1.3140, urgent:false },
  ],
};

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

/* ════════════════════════════════════════════════════════════
   ADVICE DATABASE  ── symptom-specific health tips
════════════════════════════════════════════════════════════ */
type SymptomCategory = 'critical' | 'headache' | 'fever' | 'cold' | 'stomach' | 'back' | 'allergy' | 'dental' | 'pressure' | 'diabetes_med' | 'pharmacy' | 'general_clinic' | 'fracture';

type AIDecision = {
  category:  SymptomCategory;
  intro:     string;
  advice:    string[];
  warning?:  string[];
  outro:     string;
  facility:  Facility;
};

// NOTE: buildResponse is a demo fallback used only when Gemini API is unavailable.
// It intentionally uses Arabic as it predates the i18n system.
// Gemini responses are multilingual by design.
function buildResponse(text: string): AIDecision {
  const t = text
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/[ؤئ]/g, 'ء');

  /* ── CRITICAL: real emergency ── */
  if (['مش قادر نتنفس','لا يتنفس','ضيق تنفس','ضيق في التنفس','ما نقدرش نتنفس',
       'ألم شديد في الصدر','ألم الصدر','فقدان وعي','غشيان','نزيف شديد','سكتة','جلطة'].some(k => t.includes(k))) {
    return {
      category:'critical',
      intro:'🚨 الأعراض التي وصفتها قد تكون حالة طارئة تستوجب رعاية طبية فورية.',
      advice:['اتصل بالإسعاف فوراً على الرقم 1021 أو 1548','لا تقود السيارة بنفسك — اطلب مساعدة شخص قريب','ابقَ ساكناً وحاول التنفس بهدوء','لا تأكل أو تشرب شيئاً حتى الوصول للمستشفى'],
      warning:['إذا توقفت عن التنفس اطلب الإسعاف فوراً'],
      outro:'أقرب مستشفى طوارئ لك الآن:',
      facility: pick(FACILITIES.emergency),
    };
  }

  /* ── FRACTURE ── */
  if (['كسر','عظم','سقط','سقطة','حادث سير','جرح عميق','تشنج'].some(k => t.includes(k))) {
    return {
      category:'fracture',
      intro:'🦴 الأعراض تشير إلى احتمال كسر أو إصابة تتطلب فحصاً طبياً عاجلاً.',
      advice:['ثبّت المنطقة المتألمة ولا تحرّكها قدر الإمكان','ضع كيس ثلج ملفوف بقماش على المنطقة (20 دقيقة)','لا تحاول تقويم العظم بنفسك','ابقَ هادئاً وتجنب الضغط على المنطقة'],
      warning:['إذا كان الجلد مفتوحاً أو يوجد نزيف توجه فوراً للطوارئ'],
      outro:'أنصحك بالتوجه فوراً لأقرب مركز طبي:',
      facility: pick(FACILITIES.surgery),
    };
  }

  /* ── HEADACHE ── */
  if (['صداع','رأس','داخ','دوار','دوخة'].some(k => t.includes(k))) {
    return {
      category:'headache',
      intro:'🧠 الصداع شائع جداً وله أسباب متعددة. إليك بعض النصائح المفيدة أولاً.',
      advice:['استرح في مكان هادئ ومظلم لمدة 20-30 دقيقة','اشرب كوب ماء كبير — الجفاف سبب شائع للصداع','ضع كيس ثلج أو ماء فاتر على الجبهة','يمكن أخذ باراسيتامول 500mg إذا احتجت لمسكن'],
      warning:['إذا كان الصداع شديداً جداً أو مفاجئاً','إذا صاحبه تقيؤ أو تغير في الرؤية','إذا استمر أكثر من 24 ساعة دون تحسن'],
      outro:'إذا لم يتحسن الصداع، أنصحك بزيارة طبيب:',
      facility: pick(FACILITIES.clinic),
    };
  }

  /* ── FEVER ── */
  if (['حمى','حرارة','سخانة','مرفوع حرارته','ارتفاع الحرارة'].some(k => t.includes(k))) {
    return {
      category:'fever',
      intro:'🤒 الحمى هي استجابة طبيعية لجسمك ضد العدوى. إليك ما يمكنك فعله.',
      advice:['اشرب كميات وفيرة من الماء والسوائل (2-3 لتر)','ضع كمادات ماء فاتر (ليس بارداً) على الجبهة والمعصمين','البسِ ملابس خفيفة واستلقِ في مكان مريح','يمكن أخذ باراسيتامول لتخفيض الحرارة حسب الجرعة'],
      warning:['إذا تجاوزت الحرارة 39.5 درجة','إذا صاحبتها تشنجات أو فقدان وعي','إذا استمرت أكثر من 3 أيام دون تحسن'],
      outro:'أنصحك بزيارة طبيب إذا استمرت الحمى — إليك أقرب عيادة:',
      facility: pick(FACILITIES.clinic),
    };
  }

  /* ── COLD/FLU ── */
  if (['برد','نزلة','زكام','سيلان الأنف','عطاس','كحة','بلغم'].some(k => t.includes(k))) {
    return {
      category:'cold',
      intro:'🤧 يبدو أنك مصاب بنزلة برد أو إنفلونزا. إليك نصائح للتعافي السريع.',
      advice:['اشرب شاي بالعسل والليمون — يخفف تهيج الحلق ويقوي المناعة','استنشق بخار الماء الساخن لتفتيح المسالك الأنفية','نَم مبكراً واستح قدر الإمكان — جسمك يحتاج للراحة','تناول الفيتامين C والزنك لتسريع التعافي'],
      warning:['إذا ارتفعت الحرارة عن 38.5 أو صعب التنفس','إذا استمرت الأعراض أكثر من أسبوع'],
      outro:'إذا احتجت تشخيصاً دقيقاً أو وصفة طبية، إليك أقرب عيادة:',
      facility: pick(FACILITIES.clinic),
    };
  }

  /* ── STOMACH ── */
  if (['بطن','معدة','قيء','تقيؤ','غثيان','إسهال','إمساك','حموضة'].some(k => t.includes(k))) {
    return {
      category:'stomach',
      intro:'🫃 مشاكل الجهاز الهضمي شائعة وعادةً تتحسن مع الرعاية المناسبة.',
      advice:['امتنع عن الأكل لبضع ساعات لإراحة المعدة','اشرب ماءً دافئاً بكميات صغيرة وبتكرار','تجنب الدهون والمقليات والبهارات مؤقتاً','إذا كان غثياناً: جرب شرب ماء زنجبيل أو نعناع'],
      warning:['إذا كان البطن صلباً أو الألم شديداً جداً','إذا رأيت دماً في القيء أو البراز','إذا استمر الإسهال أكثر من 24 ساعة'],
      outro:'إليك أقرب عيادة لتشخيص الحالة بشكل صحيح:',
      facility: pick(FACILITIES.clinic),
    };
  }

  /* ── BACK PAIN ── */
  if (['ظهر','عمود فقري','خصر','رقبة','مفصل','مفاصل'].some(k => t.includes(k))) {
    return {
      category:'back',
      intro:'🦴 آلام الظهر والمفاصل شائعة وغالباً ناتجة عن التعب أو الجلوس الطويل.',
      advice:['طبّق ثلجاً في أول 48 ساعة ثم حرارة لاحقاً (20 دق لكل منهما)','انبطح على فراش صلب نسبياً ودع ظهرك يرتاح','تجنب حمل الأثقال أو الانحناء المفاجئ','جرب تمارين التمدد الخفيفة ببطء'],
      warning:['إذا امتد الألم للساق مع تنميل','إذا صاحبه ضعف في المشي أو التحكم بالمثانة'],
      outro:'أنصحك بفحص طبي لتحديد السبب بدقة — إليك أقرب عيادة:',
      facility: pick(FACILITIES.clinic),
    };
  }

  /* ── BLOOD PRESSURE / CHRONIC ── */
  if (['ضغط','ارتفاع الضغط','ضغط الدم','كوليسترول','سكر','سكري','مزمن'].some(k => t.includes(k))) {
    return {
      category:'pressure',
      intro:'💊 أمراض الضغط والسكر تتطلب متابعة منتظمة وأدوية مستمرة.',
      advice:['قِس الضغط أو السكر بانتظام وسجّل القراءات','التزم بأدويتك المنتظمة ولا تتوقف دون استشارة الطبيب','قلل الملح والسكريات في طعامك قدر الإمكان','مارس المشي 30 دقيقة يومياً ولو على مراحل'],
      warning:['إذا كان الضغط فوق 180/120 اذهب للطبيب فوراً','إذا شعرت بدوخة شديدة أو ضبابية في الرؤية'],
      outro:'للحصول على الأدوية أو تجديد الوصفة، إليك أقرب صيدلية أو يمكنك مراجعة الطبيب:',
      facility: pick(FACILITIES.pharmacy),
    };
  }

  /* ── PHARMACY REQUEST ── */
  if (['دواء','أدوية','حبوب','مسكن','كريم','قطرة','مضاد حيوي','محتاج دواء','صيدلية'].some(k => t.includes(k))) {
    return {
      category:'pharmacy',
      intro:'💊 يمكنني مساعدتك في إيجاد أقرب صيدلية.',
      advice:['اقرأ نشرة الدواء جيداً قبل الاستخدام','احترم الجرعة الموصوفة ولا تتجاوزها','استشر الصيدلاني دائماً عن التداخلات الدوائية','خزّن الأدوية بعيداً عن الرطوبة والحرارة'],
      outro:'إليك أقرب صيدلية:',
      facility: pick(FACILITIES.pharmacy),
    };
  }

  /* ── DEFAULT: General clinic ── */
  return {
    category:'general_clinic',
    intro:'👨‍⚕️ فهمت ما تصفه. أنصحك دائماً بمراجعة طبيب للحصول على تشخيص دقيق.',
    advice:['راقب أعراضك وسجّل متى بدأت وكيف تطورت','استرح واشرب كميات كافية من الماء','تجنب الأدوية دون وصفة طبية','إذا تفاقمت الأعراض لا تتأخر في طلب المساعدة'],
    warning:['إذا ظهرت أعراض جديدة أو تدهورت الحالة'],
    outro:'إليك أقرب عيادة لمراجعة الطبيب:',
    facility: pick(FACILITIES.clinic),
  };
}

/* ════════════════════════════════════════════════════════════
   FORMAT AI RESPONSE TEXT
════════════════════════════════════════════════════════════ */
function formatResponseText(d: AIDecision): string {
  let text = d.intro + '\n\n';
  text += '💡 نصائح مؤقتة:\n';
  d.advice.forEach(a => { text += `• ${a}\n`; });
  if (d.warning?.length) {
    text += '\n⚠️ راجع الطبيب فوراً إذا:\n';
    d.warning.forEach(w => { text += `• ${w}\n`; });
  }
  text += '\n' + d.outro;
  return text.trim();
}

/* ════════════════════════════════════════════════════════════
   TYPES
════════════════════════════════════════════════════════════ */
type Message = {
  id:       string;
  role:     'user' | 'ai';
  text:     string;
  time:     Date;
  facility: Facility | null;
};
type Mode = 'landing' | 'chat';

/* ════════════════════════════════════════════════════════════
   FACILITY CARD
════════════════════════════════════════════════════════════ */
const TYPE_META_COLORS: Record<FacilityType, { icon: string; color: string; bg: string; labelKey: string }> = {
  emergency: { icon:'🚑', color:'#EF4444', bg:'#FEE2E2', labelKey:'ai.type_emergency' },
  surgery:   { icon:'🏥', color:'#DC2626', bg:'#FEE2E2', labelKey:'ai.type_surgery'   },
  clinic:    { icon:'🏨', color:'#38C7B5', bg:'#E8F7F4', labelKey:'ai.type_clinic'    },
  pharmacy:  { icon:'💊', color:'#10B981', bg:'#D1FAE5', labelKey:'ai.type_pharmacy'  },
};

function FacilityCard({ fac }: { fac: Facility }) {
  const { t } = useI18n();
  const meta = { ...TYPE_META_COLORS[fac.type], label: t(TYPE_META_COLORS[fac.type].labelKey) };
  const cardPad   = rs(16);
  const btnRadius = rs(14);
  const btnPadV   = rs(12);
  const btnFont   = rs(13);
  const iconSm    = rs(14);
  const iconMd    = rs(16);
  const phoneSize = rs(48);

  /* Navigate to the app's internal map screen with this facility focused */
  const openInAppMap = () => {
    // Map ai facility type → map.tsx typeKey filter
    const typeKeyMap: Record<FacilityType, string> = {
      emergency: 'hospitals',
      surgery:   'hospitals',
      clinic:    'clinics',
      pharmacy:  'pharmacies',
    };
    router.push({
      pathname: '/(patient)/map',
      params: {
        focusLat:       fac.lat.toString(),
        focusLng:       fac.lng.toString(),
        focusName:      fac.name,
        focusType:      fac.type,
        focusPhone:     fac.phone,
        focusSpecialty: fac.specialty,
        focusHours:     fac.hours,
        focusRating:    fac.rating.toString(),
        focusDoctor:    fac.doctor ?? '',
        aiTypeKey:      typeKeyMap[fac.type] ?? 'all',
      },
    } as any);
  };

  return (
    <View style={{ width: '100%', backgroundColor: Colors.white, borderRadius: rs(20), marginTop: rs(12), shadowColor: meta.color, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 6, overflow: 'hidden', borderWidth: 1, borderColor: meta.color + '25' }}>

      {/* Top colour band */}
      <View style={{ backgroundColor: meta.bg, paddingHorizontal: cardPad, paddingVertical: rs(10), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: rs(8), flexShrink: 1 }}>
          {fac.urgent && (
            <View style={{ backgroundColor: meta.color, borderRadius: 20, paddingHorizontal: rs(10), paddingVertical: 3 }}>
              <Text style={{ fontFamily: Fonts.bold, fontSize: rs(11), color: '#fff' }}>⚡ {t('ai.urgent_badge')}</Text>
            </View>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            {[1,2,3,4,5].map(i => (
              <Text key={i} style={{ fontSize: rs(10), color: i <= Math.round(fac.rating) ? '#F59E0B' : '#D1D5DB' }}>★</Text>
            ))}
            <Text style={{ fontFamily: Fonts.semiBold, fontSize: rs(11), color: SUBCOLOR, marginLeft: 2 }}>{fac.rating}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: rs(6), flexShrink: 0, marginLeft: rs(8) }}>
          <Text style={{ fontFamily: Fonts.bold, fontSize: rs(13), color: meta.color }} numberOfLines={1}>{meta.label}</Text>
          <Text style={{ fontSize: rs(20) }}>{meta.icon}</Text>
        </View>
      </View>

      {/* Main info */}
      <View style={{ paddingHorizontal: cardPad, paddingTop: rs(14), paddingBottom: 4 }}>

        {/* Name */}
        <Text style={{ fontFamily: Fonts.black, fontSize: rs(16), color: DARK, textAlign: 'right', marginBottom: 4 }} numberOfLines={2}>
          {fac.name}
        </Text>

        {/* Doctor (if clinic) */}
        {fac.doctor && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: rs(6), justifyContent: 'flex-end', marginBottom: rs(6) }}>
            <Text style={{ fontFamily: Fonts.semiBold, fontSize: rs(13), color: Colors.primary, flexShrink: 1 }} numberOfLines={1}>{fac.doctor}</Text>
            <View style={{ width: rs(28), height: rs(28), borderRadius: rs(14), backgroundColor: Colors.bgMint, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <User size={iconSm} color={Colors.primary} strokeWidth={1.8} />
            </View>
          </View>
        )}

        {/* Specialty */}
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginBottom: rs(10) }}>
          <View style={{ backgroundColor: meta.bg, borderRadius: 20, paddingHorizontal: rs(10), paddingVertical: 4, maxWidth: '100%' }}>
            <Text style={{ fontFamily: Fonts.semiBold, fontSize: rs(11), color: meta.color }} numberOfLines={2}>{fac.specialty}</Text>
          </View>
        </View>

        {/* Info rows */}
        <View style={{ gap: rs(7), marginBottom: rs(14) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: rs(8), justifyContent: 'flex-end' }}>
            <Text style={{ fontFamily: Fonts.regular, fontSize: rs(12), color: SUBCOLOR, flexShrink: 1, textAlign: 'right' }} numberOfLines={2}>{fac.address}</Text>
            <MapPin size={iconSm} color={Colors.primary} strokeWidth={2} />
          </View>
          {fac.distance !== '—' && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: rs(8), justifyContent: 'flex-end' }}>
              <Text style={{ fontFamily: Fonts.semiBold, fontSize: rs(13), color: meta.color }}>{fac.distance}</Text>
              <Navigation size={iconSm} color={meta.color} strokeWidth={2} />
            </View>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: rs(8), justifyContent: 'flex-end' }}>
            <Text style={{ fontFamily: Fonts.regular, fontSize: rs(12), color: SUBCOLOR }}>{fac.hours}</Text>
            <Clock size={iconSm} color={SUBCOLOR} strokeWidth={2} />
          </View>
        </View>

        {/* Divider */}
        <View style={{ height: 1, backgroundColor: '#F0F0F0', marginBottom: rs(14) }} />

        {/* Action buttons */}
        <View style={{ paddingBottom: rs(14) }}>
          {fac.doctorId ? (
            <View style={{ gap: rs(10) }}>
              {/* Primary CTA — full width so label never truncates */}
              <TouchableOpacity onPress={() => router.push(`/(patient)/booking/${fac.doctorId}` as any)}
                style={{ width: '100%', backgroundColor: Colors.primary, borderRadius: btnRadius, paddingVertical: btnPadV, paddingHorizontal: rs(14), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: rs(7), shadowColor: Colors.primary, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 4 }}>
                <Calendar size={iconMd} color="#fff" strokeWidth={2} />
                <Text style={{ fontFamily: Fonts.bold, fontSize: btnFont, color: '#fff' }} numberOfLines={1}>
                  {t('ai.book_appointment')}
                </Text>
              </TouchableOpacity>

              {/* Secondary row — profile + call */}
              <View style={{ flexDirection: 'row', gap: rs(10) }}>
                <TouchableOpacity onPress={() => router.push(`/(patient)/doctor/${fac.doctorId}` as any)}
                  style={{ flex: 1, backgroundColor: Colors.bgMint, borderRadius: btnRadius, paddingVertical: btnPadV, paddingHorizontal: rs(10), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: rs(7), borderWidth: 1, borderColor: Colors.primarySoft, minWidth: 0 }}>
                  <User size={iconMd} color={Colors.primary} strokeWidth={2} />
                  <Text style={{ fontFamily: Fonts.bold, fontSize: btnFont, color: Colors.primary, flexShrink: 1 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                    {t('ai.view_profile')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => Linking.openURL(`tel:${fac.phone}`)}
                  style={{ width: phoneSize, height: phoneSize, borderRadius: btnRadius, backgroundColor: Colors.bgMint, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.primarySoft, flexShrink: 0 }}>
                  <Phone size={rs(19)} color={Colors.primary} strokeWidth={2} />
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: rs(10) }}>
              <TouchableOpacity onPress={openInAppMap}
                style={{ flex: 1, backgroundColor: Colors.primary, borderRadius: btnRadius, paddingVertical: btnPadV, paddingHorizontal: rs(10), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: rs(7), shadowColor: Colors.primary, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 4, minWidth: 0 }}>
                <MapPin size={iconMd} color="#fff" strokeWidth={2} />
                <Text style={{ fontFamily: Fonts.bold, fontSize: btnFont, color: '#fff', flexShrink: 1 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                  {t('ai.show_on_map')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => Linking.openURL(`tel:${fac.phone}`)}
                style={{ width: phoneSize, height: phoneSize, borderRadius: btnRadius, backgroundColor: fac.urgent ? '#EF4444' : Colors.bgMint, alignItems: 'center', justifyContent: 'center', borderWidth: fac.urgent ? 0 : 1, borderColor: Colors.primarySoft, flexShrink: 0 }}>
                <Phone size={rs(19)} color={fac.urgent ? '#fff' : Colors.primary} strokeWidth={2} />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

/* ════════════════════════════════════════════════════════════
   TYPING INDICATOR
════════════════════════════════════════════════════════════ */
function TypingIndicator() {
  const { t } = useI18n();
  const dots = [
    useRef(new Animated.Value(0)).current,
    useRef(new Animated.Value(0)).current,
    useRef(new Animated.Value(0)).current,
  ];
  useEffect(() => {
    dots.forEach((dot, i) => {
      Animated.loop(Animated.sequence([
        Animated.delay(i * 180),
        Animated.timing(dot, { toValue: -7, duration: 280, useNativeDriver: true }),
        Animated.timing(dot, { toValue: 0,  duration: 280, useNativeDriver: true }),
        Animated.delay(500),
      ])).start();
    });
  }, []);
  return (
    <View style={{ alignSelf: 'flex-start' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 5 }}>
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.bgMint, alignItems: 'center', justifyContent: 'center' }}>
          <Bot size={14} color={Colors.primary} strokeWidth={1.8} />
        </View>
        <Text style={{ fontFamily: Fonts.semiBold, fontSize: 12, color: Colors.textMuted }}>{t('ai.thinking')}</Text>
      </View>
      <View style={{ backgroundColor: Colors.white, borderRadius: 20, borderBottomLeftRadius: 4, paddingHorizontal: 18, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', gap: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.07, shadowRadius: 6, elevation: 2 }}>
        {dots.map((dot, i) => (
          <Animated.View key={i} style={{ width: 9, height: 9, borderRadius: 4.5, backgroundColor: Colors.primary, transform: [{ translateY: dot }] }} />
        ))}
      </View>
    </View>
  );
}

/* ════════════════════════════════════════════════════════════
   STATIC DATA
════════════════════════════════════════════════════════════ */

/* ════════════════════════════════════════════════════════════
   SWIPEABLE CHAT ROW
════════════════════════════════════════════════════════════ */
const SWIPE_THRESHOLD = 80;
const DELETE_WIDTH    = 72;

function SwipeableChatRow({
  chat, index, total, onPress, onDelete,
}: {
  chat: AIChat; index: number; total: number;
  onPress: () => void; onDelete: () => void;
}) {
  const translateX = useRef(new Animated.Value(0)).current;
  const deleteOpacity = useRef(new Animated.Value(0)).current;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_e, gs) =>
        Math.abs(gs.dx) > 8 && Math.abs(gs.dx) > Math.abs(gs.dy),
      onPanResponderGrant: () => {},
      onPanResponderMove: (_e, gs) => {
        // Only allow swipe left (negative dx)
        const x = Math.min(0, gs.dx);
        translateX.setValue(x);
        deleteOpacity.setValue(Math.min(1, Math.abs(x) / DELETE_WIDTH));
      },
      onPanResponderRelease: (_e, gs) => {
        if (gs.dx < -SWIPE_THRESHOLD) {
          Animated.spring(translateX, { toValue: -DELETE_WIDTH, useNativeDriver: true, tension: 120, friction: 14 }).start();
          Animated.timing(deleteOpacity, { toValue: 1, duration: 100, useNativeDriver: true }).start();
        } else {
          Animated.spring(translateX, { toValue: 0, useNativeDriver: true, tension: 120, friction: 14 }).start();
          Animated.timing(deleteOpacity, { toValue: 0, duration: 150, useNativeDriver: true }).start();
        }
      },
    })
  ).current;

  const handleDelete = () => {
    Animated.timing(translateX, { toValue: -SW, duration: 250, useNativeDriver: true }).start(() => {
      onDelete();
    });
  };

  return (
    <View style={{ overflow: 'hidden' }}>
      {/* Delete button behind the row */}
      <Animated.View style={{
        position: 'absolute', right: 0, top: 0, bottom: 0,
        width: DELETE_WIDTH, alignItems: 'center', justifyContent: 'center',
        backgroundColor: '#EF4444', opacity: deleteOpacity,
      }}>
        <TouchableOpacity onPress={handleDelete}
          style={{ width: DELETE_WIDTH, flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Trash2 size={20} color="#fff" strokeWidth={2} />
        </TouchableOpacity>
      </Animated.View>

      {/* Row content */}
      <Animated.View
        style={{ transform: [{ translateX }], backgroundColor: BG }}
        {...panResponder.panHandlers}
      >
        <TouchableOpacity onPress={onPress} activeOpacity={0.78}
          style={{ flexDirection:'row', alignItems:'center', gap:12, paddingVertical:14,
            borderBottomWidth: index < total - 1 ? 1 : 0, borderBottomColor:'#E8F0EF',
            paddingHorizontal: 0 }}>
          <View style={{ width:34, height:34, borderRadius:17, backgroundColor:'#E8F0EF', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
            <ChevronLeft size={14} color={SUBCOLOR} strokeWidth={2.5} />
          </View>
          <View style={{ flex:1, alignItems:'flex-end' }}>
            <Text style={{ fontFamily:Fonts.bold, fontSize:14, color:DARK, marginBottom:3 }} numberOfLines={1}>{chat.title}</Text>
            <Text style={{ fontFamily:Fonts.regular, fontSize:12, color:SUBCOLOR }}>{new Date(chat.updated_at).toLocaleDateString()}</Text>
          </View>
          <View style={{ width:44, height:44, borderRadius:14, backgroundColor:Colors.bgMint, alignItems:'center', justifyContent:'center', flexShrink:0 }}>
            <MessageCircle size={20} color={Colors.primary} strokeWidth={1.8} />
          </View>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

/* ════════════════════════════════════════════════════════════
   MAIN SCREEN
════════════════════════════════════════════════════════════ */
function doctorToFacility(doc: Doctor, lang: string): Facility {
  return {
    id:        doc.id,
    type:      'clinic' as FacilityType,
    name:      localized(doc, 'full_name', lang),
    doctor:    localized(doc, 'full_name', lang),
    specialty: localized(doc, 'specialty', lang),
    distance:  '—',
    address:   localized(doc, 'hospital', lang),
    phone:     doc.phone,
    hours:     doc.is_available ? '09:00 – 17:00' : '—',
    rating:    doc.rating,
    lat:       0,
    lng:       0,
    urgent:    false,
    doctorId:  doc.id,
  };
}

export default function AIScreen() {
  const { profile }  = useAuth();
  const [mode,      setMode]      = useState<Mode>('landing');
  const [messages,  setMessages]  = useState<Message[]>([]);
  const [input,     setInput]     = useState('');
  const [loading,   setLoading]   = useState(false);
  const [chatId,      setChatId]      = useState<string | null>(null);
  const [recentChats, setRecentChats] = useState<AIChat[]>([]);
  const [loadedDoctors, setLoadedDoctors] = useState<Doctor[]>([]);
  const scrollRef     = useRef<ScrollView>(null);
  const { t, isRTL, lang } = useI18n();
  const insets      = useSafeAreaInsets();
  const bottomPad   = insets.bottom + (Platform.OS === 'android' ? 8 : 0);
  const chatHInset  = rs(20) + Math.max(insets.left, insets.right);
  const chatMessagesBottomPad = rs(24);
  const chatMessageGap = rs(14);
  const greetingName = profile?.first_name ? `${profile.first_name}!` : '!';

  /* Keyboard progress (0 = closed, 1 = open) — drives the input-bar bottom
     padding so it hugs the nav-bar inset when closed and sits flush against
     the keyboard with zero gap when open. */
  const { progress } = useReanimatedKeyboardAnimation();
  const inputBarStyle = useAnimatedStyle(() => ({
    paddingBottom: bottomPad - progress.value * (bottomPad - 10),
  }));

  const scrollToBottom = (animated = true) => {
    const scroll = () => scrollRef.current?.scrollToEnd({ animated });
    requestAnimationFrame(() => {
      scroll();
      requestAnimationFrame(scroll);
    });
  };

  useEffect(() => { scrollToBottom(); }, [messages, loading]);
  useFocusEffect(useCallback(() => { if (mode === 'chat') scrollToBottom(false); }, [mode]));
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidHide', () => scrollToBottom(false));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!profile?.id) return;
    getAIChats(profile.id).then(chats => setRecentChats(chats)).catch(() => {});
  }, [profile?.id]);

  // Load doctors for AI recommendations (clinic suggestions use real DB doctors)
  useEffect(() => {
    getDoctors().then(setLoadedDoctors).catch(() => {});
  }, []);

  useEffect(() => {
    if (mode === 'landing' && profile?.id) {
      getAIChats(profile.id).then(chats => setRecentChats(chats)).catch(() => {});
    }
  }, [mode]);

  /* ── Send: real Gemini call + Supabase persistence ── */
  const send = async (text: string) => {
    if (!text.trim() || loading) return;
    setInput('');
    setMode('chat');

    const userMsg: Message = {
      id:       Date.now().toString(),
      role:     'user',
      text:     text.trim(),
      time:     new Date(),
      facility: null,
    };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    try {
      // Build history in Gemini format (exclude the message we just added)
      const history: GeminiMessage[] = messages.map(m => ({
        role: m.role,
        text: m.text,
      }));

      const rawAiText = await askGemini(text.trim(), history, profile, loadedDoctors, lang);
      const { cleanText: aiText } = parseDoctorRecommendation(rawAiText);

      // Resolve doctor recommendation (marker-based or smart match)
      const recommendedDoc = resolveRecommendedDoctor(
        loadedDoctors, rawAiText, text.trim(), history, lang,
      );

      let facility: Facility | null = null;
      if (recommendedDoc) {
        facility = doctorToFacility(recommendedDoc, lang);
      } else {
        const hint = detectFacilityHint(rawAiText, text);
        if (hint === 'emergency') facility = pick(FACILITIES.emergency);
        else if (hint === 'surgery')  facility = pick(FACILITIES.surgery);
        else if (hint === 'pharmacy') facility = pick(FACILITIES.pharmacy);
        // Clinic hints without a resolved doctor skip the random-pick fallback
      }

      const aiMsg: Message = {
        id:       (Date.now() + 1).toString(),
        role:     'ai',
        text:     aiText,
        time:     new Date(),
        facility,
      };

      // Use functional updater to avoid stale-closure on messages
      setMessages(prev => {
        const updated = [...prev, aiMsg];

        // Persist to Supabase ai_chats — best-effort, never throws to the user
        // Real signature: saveAIChat(userId, chatId, title, messages) → Promise<string | null>
        const userId = profile?.id;
        if (userId) {
          const dbMessages = updated.map(m => ({
            role: m.role,
            text: m.text,
            time: m.time.toISOString(),
          }));
          const title = text.trim().slice(0, 60);
          saveAIChat(userId, chatId, title, dbMessages)
            .then(newId => { if (newId && !chatId) setChatId(newId); })
            .catch(() => { /* non-critical */ });
        }

        return updated;
      });
    } catch {
      const errMsg: Message = {
        id:       (Date.now() + 1).toString(),
        role:     'ai',
        text:     t('ai.error_msg'),
        time:     new Date(),
        facility: null,
      };
      setMessages(prev => [...prev, errMsg]);
    } finally {
      setLoading(false);
    }
  };

  const fmtTime = (d: Date) => d.toLocaleTimeString('ar', { hour:'2-digit', minute:'2-digit' });

  // Resume a previous chat from recent list
  const resumeChat = (chat: AIChat) => {
    const restored: Message[] = chat.messages.map((m, idx) => ({
      id:       idx.toString(),
      role:     m.role as 'user' | 'ai',
      text:     m.text,
      time:     new Date(m.time),
      facility: null,
    }));
    setMessages(restored);
    setChatId(chat.id);
    setMode('chat');
  };

  const deleteChat = async (chatId: string) => {
    await deleteAIChat(chatId).catch(() => {});
    setRecentChats(prev => prev.filter(c => c.id !== chatId));
  };

  const fmtRelativeTime = (iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffDays = Math.floor(diffMs / 86400000);
    if (diffDays === 0) return t('common.today') + '، ' + d.toLocaleTimeString('ar', { hour:'2-digit', minute:'2-digit' });
    if (diffDays === 1) return t('common.yesterday') + '، ' + d.toLocaleTimeString('ar', { hour:'2-digit', minute:'2-digit' });
    return d.toLocaleDateString('ar', { day:'numeric', month:'long' });
  };

  /* ══ LANDING ══ */
  if (mode === 'landing') {
    return (
      <View style={{ flex: 1, backgroundColor: BG }}>
        {/* Top buttons */}
        <View style={{ position:'absolute', top:insets.top+10, left:16, zIndex:10 }}>
          <TouchableOpacity onPress={() => router.back()}
            style={{ width:44, height:44, borderRadius:22, backgroundColor:Colors.white, alignItems:'center', justifyContent:'center', shadowColor:'#000', shadowOffset:{width:0,height:2}, shadowOpacity:0.1, shadowRadius:6, elevation:4 }}>
            <ArrowLeft size={20} color={Colors.primary} strokeWidth={2.5} />
          </TouchableOpacity>
        </View>
        <View style={{ position:'absolute', top:insets.top+10, right:16, zIndex:10 }}>
          <TouchableOpacity style={{ width:44, height:44, borderRadius:22, backgroundColor:Colors.white, alignItems:'center', justifyContent:'center', shadowColor:'#000', shadowOffset:{width:0,height:2}, shadowOpacity:0.1, shadowRadius:6, elevation:4 }}>
            <MoreHorizontal size={20} color={Colors.textMuted} strokeWidth={2} />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled">

          {/* Hero */}
          <View style={{ paddingTop: insets.top+24, paddingBottom:28, paddingLeft:24, flexDirection:'row', alignItems:'flex-end', minHeight:rs(260) }}>
            <View style={{ flex:1, paddingRight:12, paddingBottom:8 }}>
              <Text style={{ fontFamily:Fonts.bold, fontSize:15, color:Colors.primary, textAlign:'right', marginBottom:8 }}>{t('ai.greeting')} {greetingName}</Text>
              <Text style={{ fontFamily:Fonts.black, fontSize:26, color:DARK, textAlign:'right', lineHeight:34, marginBottom:12 }}>{t('ai.hero_title2')}</Text>
              <Text style={{ fontFamily:Fonts.regular, fontSize:13, color:SUBCOLOR, textAlign:'right', lineHeight:20 }}>{t('ai.hero_sub2')}</Text>
            </View>
            <View style={{ width:rs(170), alignItems:'center', justifyContent:'flex-end' }}>
              <View style={{ width:rs(168), height:rs(168), borderRadius:rs(84), backgroundColor:CIRCLE, alignItems:'center', justifyContent:'center', overflow:'hidden' }}>
                <Image source={require('@/assets/robot2.png')} style={{ width:rs(200), height:rs(230), marginTop:rs(20) }} contentFit="contain" contentPosition="top" />
              </View>
            </View>
          </View>

          {/* Input bar */}
          <View style={{ marginHorizontal:16, marginBottom:20 }}>
            <View style={{ backgroundColor:Colors.white, borderRadius:30, paddingHorizontal:8, paddingVertical:8, flexDirection:'row', alignItems:'center', gap:10, shadowColor:'#000', shadowOffset:{width:0,height:4}, shadowOpacity:0.1, shadowRadius:12, elevation:6 }}>
              <TouchableOpacity onPress={() => send(input)} disabled={!input.trim()}
                style={{ width:46, height:46, borderRadius:23, backgroundColor:input.trim() ? Colors.primary : Colors.bgMint, alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                <Send size={19} color={input.trim() ? Colors.white : Colors.textMuted} strokeWidth={2} />
              </TouchableOpacity>
              <TextInput value={input} onChangeText={setInput}
                placeholder={t('ai.input_placeholder')} placeholderTextColor={Colors.textMuted} textAlign="right"
                style={{ flex:1, fontFamily:Fonts.regular, fontSize:14, color:DARK, paddingVertical:8 }}
                onSubmitEditing={() => send(input)} returnKeyType="send" />
            </View>
          </View>
          {/* Recent conversations — real data from Supabase */}
          {recentChats.length > 0 && (
            <View style={{ paddingHorizontal:16 }}>
              <View style={{ flexDirection:'row', justifyContent:'flex-end', alignItems:'center', marginBottom:16 }}>
                <Text style={{ fontFamily:Fonts.black, fontSize:16, color:DARK }}>{t('ai.recent_title')}</Text>
              </View>
              {recentChats.slice(0, 5).map((chat, i) => (
                <SwipeableChatRow
                  key={chat.id}
                  chat={{ ...chat, updatedAtFormatted: fmtRelativeTime(chat.updated_at) } as any}
                  index={i}
                  total={Math.min(recentChats.length, 5)}
                  onPress={() => resumeChat(chat)}
                  onDelete={() => deleteChat(chat.id)}
                />
              ))}
            </View>
          )}
        </ScrollView>
      </View>
    );
  }

  /* ══ CHAT MODE ══ */
  return (
    <SafeAreaView style={{ flex:1, backgroundColor:Colors.bgLight }} edges={['top']}>
      {/* Header */}
      <View style={{ backgroundColor:Colors.white, paddingHorizontal:20, paddingVertical:14, flexDirection:'row', alignItems:'center', justifyContent:'space-between', shadowColor:'#000', shadowOffset:{width:0,height:2}, shadowOpacity:0.06, shadowRadius:8, elevation:4 }}>
        <View style={{ width:40, height:40, borderRadius:20, backgroundColor:Colors.bgMint, alignItems:'center', justifyContent:'center' }}>
          <Bot size={20} color={Colors.primary} strokeWidth={1.8} />
        </View>
        <View style={{ alignItems:'center' }}>
          <Text style={{ fontFamily:Fonts.black, fontSize:17, color:DARK }}>{t('ai.assistant_name')}</Text>
          <View style={{ flexDirection:'row', alignItems:'center', gap:5, marginTop:2 }}>
            <View style={{ width:7, height:7, borderRadius:3.5, backgroundColor:'#22C55E' }} />
            <Text style={{ fontFamily:Fonts.regular, fontSize:11, color:Colors.textMuted }}>{t('ai.online')}</Text>
          </View>
        </View>
        <TouchableOpacity onPress={() => { setMode('landing'); setMessages([]); setChatId(null); }}
          style={{ width:40, height:40, borderRadius:20, backgroundColor:Colors.bgMint, alignItems:'center', justifyContent:'center' }}>
          <ArrowLeft size={20} color={Colors.primary} strokeWidth={2.5} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView style={{ flex:1 }} behavior="padding" keyboardVerticalOffset={0}>
        {/* Disclaimer */}
        <View style={{ backgroundColor:'#FFFBEB', marginHorizontal:chatHInset, marginTop:12, borderRadius:12, padding:10, flexDirection:'row', gap:8, alignItems:'flex-start', borderWidth:1, borderColor:'#FDE68A' }}>
          <AlertTriangle size={13} color="#D97706" strokeWidth={2} style={{ marginTop:1 }} />
          <Text style={{ fontFamily:Fonts.regular, fontSize:11, color:'#92400E', flex:1, lineHeight:16, textAlign:'right' }}>
            {t('ai.disclaimer')}
          </Text>
        </View>

        {/* Messages */}
        <ScrollView ref={scrollRef} style={{ flex:1 }}
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: chatHInset,
            paddingTop: rs(12),
            paddingBottom: chatMessagesBottomPad,
            gap: chatMessageGap,
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets={false}>

          {messages.map(msg => (
            <View key={msg.id} style={{
              alignSelf: msg.role === 'user' ? 'flex-end' : (msg.facility ? 'stretch' : 'flex-start'),
              maxWidth: msg.role === 'user' ? '80%' : (msg.facility ? '100%' : '85%'),
              width: msg.role === 'ai' && msg.facility ? '100%' : undefined,
            }}>
              {msg.role === 'ai' && (
                <View style={{ flexDirection:'row', alignItems:'center', gap:6, marginBottom:5 }}>
                  <View style={{ width:28, height:28, borderRadius:14, backgroundColor:Colors.bgMint, alignItems:'center', justifyContent:'center' }}>
                    <Bot size={14} color={Colors.primary} strokeWidth={1.8} />
                  </View>
                  <Text style={{ fontFamily:Fonts.semiBold, fontSize:12, color:Colors.textMuted }}>{t('ai.assistant_name')}</Text>
                </View>
              )}

              {/* Text bubble */}
              <View style={{ backgroundColor:msg.role==='user'?Colors.primary:Colors.white, borderRadius:rs(20), borderBottomRightRadius:msg.role==='user'?4:rs(20), borderBottomLeftRadius:msg.role==='ai'?4:rs(20), paddingHorizontal:rs(16), paddingVertical:rs(12), shadowColor:'#000', shadowOffset:{width:0,height:1}, shadowOpacity:msg.role==='ai'?0.07:0, shadowRadius:6, elevation:msg.role==='ai'?2:0 }}>
                <Text style={{ fontFamily:Fonts.regular, fontSize:rs(15), lineHeight:rs(26), color:msg.role==='user'?Colors.white:DARK, textAlign:'right' }}>
                  {msg.text}
                </Text>
              </View>

              {/* Facility card */}
              {msg.role === 'ai' && msg.facility && (
                <FacilityCard fac={msg.facility} />
              )}

              <Text style={{ fontFamily:Fonts.regular, fontSize:11, color:Colors.textMuted, marginTop:4, paddingHorizontal:4, alignSelf:msg.role==='user'?'flex-end':'flex-start' }}>
                {fmtTime(msg.time)}
              </Text>
            </View>
          ))}

          {loading && <TypingIndicator />}
        </ScrollView>

        {/* Input bar */}
        <RNReanimated.View style={[{ backgroundColor:Colors.white, paddingHorizontal:chatHInset, paddingTop:rs(12), shadowColor:'#000', shadowOffset:{width:0,height:-2}, shadowOpacity:0.06, shadowRadius:8, elevation:8 }, inputBarStyle]}>
          <View style={{ backgroundColor:Colors.bgLight, borderRadius:30, paddingHorizontal:8, paddingVertical:6, flexDirection:'row', alignItems:'center', gap:8, borderWidth:1, borderColor:Colors.cardBorder }}>
            <TouchableOpacity onPress={() => send(input)} disabled={!input.trim()||loading}
              style={{ width:44, height:44, borderRadius:22, backgroundColor:input.trim()&&!loading?Colors.primary:Colors.bgMint, alignItems:'center', justifyContent:'center', flexShrink:0 }}>
              <Send size={18} color={input.trim()&&!loading?Colors.white:Colors.textMuted} strokeWidth={2} />
            </TouchableOpacity>
            <TextInput value={input} onChangeText={setInput}
              placeholder={t('ai.input_placeholder')} placeholderTextColor={Colors.textMuted} textAlign="right"
              multiline maxLength={500}
              style={{ flex:1, fontFamily:Fonts.regular, fontSize:14, color:DARK, paddingVertical:8, maxHeight:100 }} />
          </View>
        </RNReanimated.View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}