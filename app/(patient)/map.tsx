import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, TextInput, Modal,
  StatusBar, ActivityIndicator, Linking, Platform, Dimensions,
  PanResponder, Animated, Switch, I18nManager,
} from 'react-native';
import MapView, { Marker, Circle, Polyline, PROVIDER_GOOGLE, PROVIDER_DEFAULT } from 'react-native-maps';
import * as Location from 'expo-location';
import { useSafeAreaInsets }    from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft, MapPin, Phone, Star, Navigation, Clock, Search,
  AlertCircle, User, X, Stethoscope, Filter, RotateCcw,
  Heart, Eye, Bone, Ear, Baby, Smile, Pill as PillIcon,
} from 'lucide-react-native';
import { router }  from 'expo-router';
import { useI18n } from '@/hooks/useI18n';
import { Colors }  from '@/constants/colors';
import { Fonts }   from '@/constants/fonts';
import { rs }      from '@/utils/responsive';
import { getDoctors, localized, type Doctor } from '@/services/supabase';
import { getDoctorCoord } from '@/data/doctorLocations';

const { width: SW } = Dimensions.get('window');

/* ═══ MAP STYLE ═══ */
const MAP_STYLE = [
  { featureType:'poi',stylers:[{visibility:'off'}] },
  { featureType:'poi.business',stylers:[{visibility:'off'}] },
  { featureType:'poi.medical',stylers:[{visibility:'off'}] },
  { featureType:'poi.park',stylers:[{visibility:'off'}] },
  { featureType:'poi.school',stylers:[{visibility:'off'}] },
  { featureType:'poi.place_of_worship',stylers:[{visibility:'off'}] },
  { featureType:'transit',stylers:[{visibility:'off'}] },
  { featureType:'landscape',stylers:[{color:'#F5F9F8'}] },
  { featureType:'landscape.man_made',stylers:[{color:'#EEF4F3'}] },
  { featureType:'landscape.natural',stylers:[{color:'#EBF7F5'}] },
  { featureType:'water',stylers:[{color:'#C6F5F1'}] },
  { featureType:'road',elementType:'geometry',stylers:[{color:'#FFFFFF'}] },
  { featureType:'road',elementType:'geometry.stroke',stylers:[{color:'#E2EDEC'}] },
  { featureType:'road.highway',elementType:'geometry',stylers:[{color:'#D5EDEB'}] },
  { featureType:'road',elementType:'labels.icon',stylers:[{visibility:'off'}] },
  { featureType:'road',elementType:'labels.text.fill',stylers:[{color:'#9FBFBB'}] },
  { featureType:'administrative',elementType:'labels.text.fill',stylers:[{color:'#5C8C87'}] },
];

/* ═══ DATA ═══ */
type FacData = {
  id:string; nameKey:string; typeKey:'hospitals'|'clinics'|'pharmacies'|'labs';
  doctorKey:string; specialtyKey:string; specKey:string; gender:'m'|'f';
  addressKey:string; rating:number; distKm:number;
  open:boolean; hours:string; availTime:'morning'|'evening'|'both';
  phone:string; latD:number; lngD:number;
  serviceKeys:string[];
};
type Fac = {
  id:string; name:string; typeKey:string; type:string;
  doctor:string; specialty:string; specKey:string; gender:'m'|'f'|'any';
  address:string; rating:number; distKm:number;
  open:boolean; hours:string; availTime:'morning'|'evening'|'both';
  phone:string; latD:number; lngD:number;
  services:string[];
  coordinate?:{latitude:number;longitude:number};
  isDoctor?:boolean;
  doctorId?:string;
};

const TYPE_I18N: Record<string,string> = {
  hospitals:'map.type_hospital', clinics:'map.type_clinic',
  pharmacies:'map.type_pharmacy', labs:'map.type_lab',
};

const FACILITIES_DATA: FacData[] = [
  { id:'1',  nameKey:'map.fac.1.name',  typeKey:'hospitals',  doctorKey:'map.fac.1.doctor',  specialtyKey:'map.spec_general',      specKey:'general', gender:'m', addressKey:'map.fac.1.addr',  rating:4.7, distKm:0.6, open:true,  hours:'24/7',          availTime:'both',    phone:'+213 43 20 11 00', latD:0.0055,  lngD:0.0080,  serviceKeys:['map.svc.emergency','map.svc.surgery','map.svc.radiology','map.svc.analysis'] },
  { id:'3',  nameKey:'map.fac.3.name',  typeKey:'hospitals',  doctorKey:'map.fac.3.doctor',  specialtyKey:'map.spec_surgery',      specKey:'general', gender:'m', addressKey:'map.fac.3.addr',  rating:4.6, distKm:1.8, open:true,  hours:'24/7',          availTime:'both',    phone:'+213 43 21 33 22', latD:0.0120,  lngD:-0.0055, serviceKeys:['map.svc.emergency','map.svc.icu','map.svc.surgery'] },
  { id:'4',  nameKey:'map.fac.4.name',  typeKey:'pharmacies', doctorKey:'map.fac.4.doctor',  specialtyKey:'map.spec_pharmacy_gen', specKey:'general', gender:'m', addressKey:'map.fac.4.addr',  rating:4.5, distKm:0.3, open:true,  hours:'08:00 – 22:00', availTime:'both',    phone:'+213 43 20 44 33', latD:-0.0018, lngD:-0.0038, serviceKeys:['map.svc.medications','map.svc.medical_supplies','map.svc.blood_pressure'] },
  { id:'5',  nameKey:'map.fac.5.name',  typeKey:'labs',       doctorKey:'map.fac.5.doctor',  specialtyKey:'map.spec_lab',          specKey:'general', gender:'f', addressKey:'map.fac.5.addr',  rating:4.4, distKm:0.9, open:false, hours:'07:00 – 17:00', availTime:'morning', phone:'+213 43 20 55 44', latD:0.0075,  lngD:-0.0095, serviceKeys:['map.svc.blood_test','map.svc.urine_test','map.svc.hormones'] },
  { id:'7',  nameKey:'map.fac.7.name',  typeKey:'pharmacies', doctorKey:'map.fac.7.doctor',  specialtyKey:'map.spec_pharmacy_gen', specKey:'general', gender:'f', addressKey:'map.fac.7.addr',  rating:4.6, distKm:0.5, open:true,  hours:'08:00 – 23:00', availTime:'both',    phone:'+213 43 20 77 66', latD:0.0030,  lngD:0.0045,  serviceKeys:['map.svc.medications','map.svc.cosmetics','map.svc.advice'] },
  { id:'8',  nameKey:'map.fac.8.name',  typeKey:'hospitals',  doctorKey:'map.fac.8.doctor',  specialtyKey:'map.spec_bones',        specKey:'bones',   gender:'m', addressKey:'map.fac.8.addr',  rating:4.5, distKm:2.5, open:true,  hours:'24/7',          availTime:'both',    phone:'+213 43 20 88 77', latD:-0.0140, lngD:-0.0110, serviceKeys:['map.svc.bone_surgery','map.svc.physio','map.svc.radiology'] },
  { id:'13', nameKey:'map.fac.13.name', typeKey:'pharmacies', doctorKey:'map.fac.13.doctor', specialtyKey:'map.spec_pharmacy_gen', specKey:'general', gender:'m', addressKey:'map.fac.13.addr', rating:4.5, distKm:0.8, open:true,  hours:'07:30 – 21:00', availTime:'both',    phone:'+213 43 20 99 10', latD:0.0045,  lngD:-0.0025, serviceKeys:['map.svc.medications','map.svc.medical_devices','map.svc.delivery'] },
];

function useFacilities(): Fac[] {
  const { t, lang } = useI18n();
  return useMemo(() => FACILITIES_DATA.map(f => ({
    ...f,
    name:     t(f.nameKey),
    type:     t(TYPE_I18N[f.typeKey] ?? 'map.type_clinic'),
    doctor:   t(f.doctorKey),
    specialty:t(f.specialtyKey),
    address:  t(f.addressKey),
    services: f.serviceKeys.map(k => t(k)),
  })), [lang]); // re-resolve only when language changes
}

const TC: Record<string,{c:string;bg:string;emoji:string}> = {
  hospitals:  {c:'#EF4444',bg:'#FEE2E2',emoji:'🏥'},
  clinics:    {c:'#38C7B5',bg:'#E8F7F4',emoji:'🏨'},
  pharmacies: {c:'#10B981',bg:'#D1FAE5',emoji:'💊'},
  labs:       {c:'#8B5CF6',bg:'#EDE9FE',emoji:'🧪'},
  doctors:    {c:'#2563EB',bg:'#DBEAFE',emoji:'🩺'},
};

/* Specialty-specific emojis for doctor markers — mirrors the filter card icons */
const SPEC_EMOJI: Record<string,string> = {
  dental:  '🦷',
  pedia:   '👶',
  cardio:  '❤️',
  eyes:    '👁️',
  skin:    '🧴',
  bones:   '🦴',
  ent:     '👂',
  general: '🩺',
};

function useTypes() {
  const { t } = useI18n();
  return [
    {key:'all',       emoji:'📍', label:t('map.all')              },
    {key:'hospitals', emoji:'🏥', label:t('map.hospitals_label')  },
    {key:'doctors',   emoji:'🩺', label:t('map.doctors_label')    },
    {key:'pharmacies',emoji:'💊', label:t('map.pharmacies_label') },
    {key:'labs',      emoji:'🧪', label:t('map.labs_label')       },
  ];
}

function useSpecCards() {
  const { t } = useI18n();
  return [
    { key:'dental',  label:t('map.spec_dental'),   Icon:Smile       },
    { key:'pedia',   label:t('map.spec_pedia'),    Icon:Baby        },
    { key:'cardio',  label:t('map.spec_cardio'),   Icon:Heart       },
    { key:'eyes',    label:t('map.spec_eyes'),     Icon:Eye         },
    { key:'skin',    label:t('map.spec_skin'),     Icon:User        },
    { key:'bones',   label:t('map.spec_bones'),    Icon:Bone        },
    { key:'ent',     label:t('map.spec_ent'),      Icon:Ear         },
    { key:'general', label:t('map.spec_general'),  Icon:Stethoscope },
  ];
}

// TIME_CHIPS moved to useTimeChips() hook below
// DIST_CHIPS built inline with t() in FilterSheet
// RATE_CHIPS moved to useRateChips() hook below

/* ═══ HELPERS ═══ */
function specialtyToSpecKey(specialty:string):string {
  const s = specialty.toLowerCase();
  if (s.includes('أسنان') || s.includes('dental'))            return 'dental';
  if (s.includes('أطفال') || s.includes('pedia'))             return 'pedia';
  if (s.includes('قلب')   || s.includes('cardio'))            return 'cardio';
  if (s.includes('عيون')  || s.includes('eye') || s.includes('ophthal')) return 'eyes';
  if (s.includes('جلد')   || s.includes('derm') || s.includes('skin'))   return 'skin';
  if (s.includes('عظام')  || s.includes('bone') || s.includes('ortho'))  return 'bones';
  if (s.includes('أنف')   || s.includes('أذن')  || s.includes('ent'))    return 'ent';
  return 'general';
}

function haversine(a:number,b:number,c:number,d:number){const R=6371,dL=(c-a)*Math.PI/180,dG=(d-b)*Math.PI/180;const x=Math.sin(dL/2)**2+Math.cos(a*Math.PI/180)*Math.cos(c*Math.PI/180)*Math.sin(dG/2)**2;return R*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x));}
function fmtD(k:number,t:(key:string)=>string){return k<1?`${Math.round(k*1000)} ${t('map.m')}`:`${k.toFixed(1)} ${t('map.km')}`;}

/* ═══ DISTANCE SLIDER — PanResponder based, fully flexible ═══ */
const SLIDER_MIN = 1;
const SLIDER_MAX = 20;
const THUMB_SZ   = 28;

function DistanceSlider({value, onChange}: {value:number; onChange:(v:number)=>void}) {
  const { t } = useI18n();
  const trackW = useRef(0);
  const trackX = useRef(0);
  const clampedVal = Math.min(Math.max(value === 99 ? SLIDER_MAX : value, SLIDER_MIN), SLIDER_MAX);
  const pct = (clampedVal - SLIDER_MIN) / (SLIDER_MAX - SLIDER_MIN);
  const animPct = useRef(new Animated.Value(pct)).current;

  useEffect(() => {
    animPct.setValue(pct);
  }, [pct]);

  const calcValue = (pageX: number) => {
    const x = pageX - trackX.current;
    const ratio = Math.min(Math.max(x / trackW.current, 0), 1);
    const km = Math.round(SLIDER_MIN + ratio * (SLIDER_MAX - SLIDER_MIN));
    return km >= SLIDER_MAX ? 99 : km;
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => { onChange(calcValue(e.nativeEvent.pageX)); },
      onPanResponderMove: (e) => { onChange(calcValue(e.nativeEvent.pageX)); },
    })
  ).current;

  const thumbLeft = animPct.interpolate({
    inputRange: [0, 1],
    outputRange: [0, trackW.current - THUMB_SZ],
  });

  return (
    <View style={{marginBottom:24,paddingHorizontal:4}}>
      {/* Value label centered */}
      <View style={{alignItems:'center',marginBottom:14}}>
        <View style={{backgroundColor:Colors.primary,borderRadius:20,paddingHorizontal:16,paddingVertical:6}}>
          <Text style={{fontFamily:Fonts.bold,fontSize:15,color:'#fff'}}>
            {value >= 99 ? `+${SLIDER_MAX}` : `${clampedVal}`} {t('map.km')}
          </Text>
        </View>
      </View>

      {/* Track container */}
      <View
        style={{height:THUMB_SZ+8,justifyContent:'center'}}
        onLayout={(e) => {
          trackW.current = e.nativeEvent.layout.width;
          // force re-render to update thumbLeft
        }}
        ref={(ref: any) => {
          if (ref) {
            ref.measure((_x:number,_y:number,_w:number,_h:number,px:number) => {
              trackX.current = px;
            });
          }
        }}
        {...panResponder.panHandlers}
      >
        {/* BG track */}
        <View style={{height:8,borderRadius:4,backgroundColor:'#E5E7EB',overflow:'visible'}}>
          {/* Filled */}
          <View style={{height:8,borderRadius:4,backgroundColor:Colors.primary,width:`${pct*100}%`}} />
        </View>

        {/* Thumb */}
        <View style={{
          position:'absolute',
          left: Math.max(0, pct * (trackW.current - THUMB_SZ)),
          top: (THUMB_SZ+8)/2 - THUMB_SZ/2,
          width:THUMB_SZ, height:THUMB_SZ, borderRadius:THUMB_SZ/2,
          backgroundColor:Colors.primary,
          borderWidth:3, borderColor:'#fff',
          shadowColor:Colors.primary, shadowOffset:{width:0,height:3},
          shadowOpacity:0.5, shadowRadius:6, elevation:8,
          alignItems:'center', justifyContent:'center',
        }}>
          <View style={{width:8,height:2,backgroundColor:'rgba(255,255,255,0.6)',borderRadius:1}}/>
        </View>
      </View>

      {/* Tick marks */}
      <View style={{flexDirection:'row',justifyContent:'space-between',marginTop:8,paddingHorizontal:THUMB_SZ/2}}>
        {[1,5,10,15,20].map(n=>(
          <View key={n} style={{alignItems:'center'}}>
            <View style={{width:1.5,height:6,backgroundColor:n<=clampedVal?Colors.primary:'#D1D5DB',marginBottom:3}} />
            <Text style={{fontFamily:Fonts.regular,fontSize:11,color:n<=clampedVal?Colors.primary:'#9CA3AF'}}>{n}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}


function useTimeChips() {
  const { t } = useI18n();
  return [
    {key:'morning', label:t('map.time_morning'), icon:'🌅'},
    {key:'evening', label:t('map.time_evening'), icon:'🌆'},
    {key:'night',   label:t('map.time_night'),   icon:'🌙'},
  ];
}

function useRateChips() {
  const { t } = useI18n();
  return [
    {v:0,   l:t('map.rate_all')},
    {v:3,   l:'3.0 +'},
    {v:4,   l:'4.0 +'},
    {v:4.5, l:'4.5 +'},
  ];
}

/* ═══ FILTER SHEET — swipe-to-close, RTL, متاح الآن toggle ═══ */
function FilterSheet({visible,onClose,filters,setFilters,resultCount}:{
  visible:boolean; onClose:()=>void;
  filters:{spec:string;time:string;maxDist:number;minRating:number;gender:string;availableNow:boolean};
  setFilters:(f:any)=>void; resultCount:number;
}) {
  const insets     = useSafeAreaInsets();
  const { t }      = useI18n();
  const SPEC_CARDS = useSpecCards();
  const TIME_CHIPS = useTimeChips();
  const RATE_CHIPS = useRateChips();
  const km = t('map.km');
  const DIST_CHIPS = [{v:1,l:`1 ${km}`},{v:3,l:`3 ${km}`},{v:5,l:`5 ${km}`},{v:10,l:`10 ${km}`},{v:99,l:`+20 ${km}`}];
  const reversedSpecs = useMemo(()=>[...SPEC_CARDS].reverse(),[SPEC_CARDS]);

  // Animations — sheet slides in from bottom, backdrop fades in
  const translateY      = useRef(new Animated.Value(700)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const lastDy = useRef(0);

  useEffect(() => {
    if (visible) {
      translateY.setValue(700);
      backdropOpacity.setValue(0);
      lastDy.current = 0;
      Animated.parallel([
        Animated.spring(translateY,      { toValue:0,   useNativeDriver:true, tension:68, friction:12 }),
        Animated.timing(backdropOpacity, { toValue:1,   duration:220, useNativeDriver:true }),
      ]).start();
    }
  }, [visible]);

  const dismiss = useCallback(() => {
    Animated.parallel([
      Animated.timing(translateY,      { toValue:900, duration:280, useNativeDriver:true }),
      Animated.timing(backdropOpacity, { toValue:0,   duration:260, useNativeDriver:true }),
    ]).start(onClose);
  }, [onClose]);

  // Separate pan responder for the drag handle only
  const handlePan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => { lastDy.current = 0; },
      onPanResponderMove: (_e, gs) => {
        const dy = Math.max(0, gs.dy);
        translateY.setValue(dy);
        lastDy.current = dy;
      },
      onPanResponderRelease: (_e, gs) => {
        const shouldDismiss = gs.dy > 90 || gs.vy > 0.5;
        if (shouldDismiss) {
          Animated.parallel([
            Animated.timing(translateY,      { toValue:900, duration:200, useNativeDriver:true }),
            Animated.timing(backdropOpacity, { toValue:0,   duration:200, useNativeDriver:true }),
          ]).start(onClose);
        } else {
          Animated.spring(translateY, {
            toValue:0, useNativeDriver:true, tension:120, friction:14,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateY, { toValue:0, useNativeDriver:true }).start();
      },
    })
  ).current;

  const activeCount = [filters.spec!=='all',filters.availableNow,!filters.availableNow&&filters.time!=='any',filters.maxDist<99,filters.minRating>0,filters.gender!=='any'].filter(Boolean).length;
  const reset = ()=>setFilters({spec:'all',time:'any',maxDist:99,minRating:0,gender:'any',availableNow:false});
  const set   = (k:string,v:any)=>setFilters((prev:any)=>({...prev,[k]:v}));



  return (
    <Modal visible={visible} animationType="none" transparent statusBarTranslucent>
      <Animated.View style={{flex:1, backgroundColor:'rgba(0,0,0,0.4)', justifyContent:'flex-end', opacity:backdropOpacity}}>
        <TouchableOpacity style={{flex:1}} activeOpacity={1} onPress={dismiss}/>
        <Animated.View style={{
          backgroundColor:'#FAFBFC',
          borderTopLeftRadius:24,
          borderTopRightRadius:24,
          maxHeight:'90%',
          transform:[{translateY}],
        }}>
          {/* ── Drag handle — dedicated large hit area, no children ── */}
          <View
            {...handlePan.panHandlers}
            style={{paddingTop:12,paddingBottom:12,alignItems:'center',paddingHorizontal:20}}
            hitSlop={{top:10,bottom:10,left:30,right:30}}
          >
            <View style={{width:44,height:5,borderRadius:3,backgroundColor:'#C9CDD4'}}/>
          </View>

          {/* ── Header ── */}
          <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20,paddingBottom:16,borderBottomWidth:1,borderBottomColor:'#EAECEF'}}>
            <TouchableOpacity onPress={onClose} style={{backgroundColor:Colors.primary,borderRadius:20,paddingHorizontal:12,paddingVertical:6,flexDirection:'row',alignItems:'center',gap:5}}>
              <Text style={{fontFamily:Fonts.bold,fontSize:12,color:'#fff'}}>{t('common.done')}</Text>
              {activeCount>0&&(
                <View style={{backgroundColor:'rgba(255,255,255,0.3)',borderRadius:10,width:20,height:20,alignItems:'center',justifyContent:'center'}}>
                  <Text style={{fontFamily:Fonts.bold,fontSize:11,color:'#fff'}}>{activeCount}</Text>
                </View>
              )}
            </TouchableOpacity>
            <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
              <Filter size={15} color='#1F2937' strokeWidth={2.2}/>
              <Text style={{fontFamily:Fonts.black,fontSize:16,color:'#1F2937'}}>{t('map.filter_title')}</Text>
            </View>
            <TouchableOpacity onPress={reset} style={{flexDirection:'row',alignItems:'center',gap:5}}>
              <Text style={{fontFamily:Fonts.semiBold,fontSize:13,color:Colors.primary}}>{t('map.filter_reset')}</Text>
              <RotateCcw size={13} color={Colors.primary} strokeWidth={2.2}/>
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{paddingHorizontal:20,paddingTop:20,paddingBottom:20+insets.bottom}}
            scrollEventThrottle={16}
          >

            
            <Text style={{fontFamily:Fonts.bold,fontSize:14,color:'#1F2937',textAlign:'right',marginBottom:14}}>{t('map.specialty')}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{gap:10,paddingBottom:6}}
              style={{marginBottom:24,transform:[{scaleX:-1}]}}
            >
              {reversedSpecs.map(sp=>{
                const active = filters.spec===sp.key;
                const SIcon  = sp.Icon;
                return (
                  <TouchableOpacity key={sp.key} onPress={()=>set('spec',active?'all':sp.key)} activeOpacity={0.75}
                    style={{
                      width:82,height:96,borderRadius:16,
                      borderWidth:active?2:1.5,
                      borderColor:active?Colors.primary:'#DFE3E8',
                      backgroundColor:active?'#F0FDFB':'#FFFFFF',
                      alignItems:'center',justifyContent:'center',gap:6,
                      paddingHorizontal:6,
                      transform:[{scaleX:-1}],
                    }}>
                    {active&&(
                      <View style={{position:'absolute',top:6,right:6,width:18,height:18,borderRadius:9,backgroundColor:Colors.primary,alignItems:'center',justifyContent:'center',zIndex:2}}>
                        <Text style={{color:'#fff',fontSize:11,fontWeight:'800'}}>✓</Text>
                      </View>
                    )}
                    <View style={{width:36,height:36,borderRadius:18,backgroundColor:active?Colors.bgMint:'#F3F4F6',alignItems:'center',justifyContent:'center'}}>
                      <SIcon size={18} color={active?Colors.primary:'#6B7280'} strokeWidth={1.8}/>
                    </View>
                    <Text numberOfLines={2} style={{fontFamily:active?Fonts.bold:Fonts.regular,fontSize:11,color:active?Colors.primary:'#4B5563',textAlign:'center',lineHeight:15}}>{sp.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            
            <View style={{
              flexDirection:'row',alignItems:'center',justifyContent:'space-between',
              backgroundColor: filters.availableNow ? '#F0FDFB' : '#F9FAFB',
              borderRadius:16,paddingHorizontal:16,paddingVertical:14,
              borderWidth:filters.availableNow?1.5:1,
              borderColor:filters.availableNow?Colors.primary:'#DFE3E8',
              marginBottom:14,
            }}>
              <Switch
                value={filters.availableNow}
                onValueChange={(v) => setFilters((prev:any) => ({...prev, availableNow: v, time: v ? 'any' : prev.time}))}
                trackColor={{false:'#D1D5DB', true:Colors.primary}}
                thumbColor='#fff'
                ios_backgroundColor='#D1D5DB'
              />
              <View style={{alignItems:'flex-end',flex:1,marginRight:12}}>
                <Text style={{fontFamily:Fonts.bold,fontSize:14,color:filters.availableNow?Colors.primary:'#1F2937'}}>{t('map.available_now')}</Text>
                <Text style={{fontFamily:Fonts.regular,fontSize:11,color:Colors.textMuted,marginTop:2}}>{t('map.available_now')}</Text>
              </View>
            </View>

            
            {!filters.availableNow && (
              <View style={{marginBottom:24}}>
                <Text style={{fontFamily:Fonts.bold,fontSize:14,color:'#1F2937',textAlign:'right',marginBottom:12}}>{t('map.time_label', 'الوقت المفضل')}</Text>
                <View style={{flexDirection:'row-reverse',gap:10}}>
                  {[
                    {key:'morning', label:t('map.time_morning'), Icon:Clock},
                    {key:'evening', label:t('map.time_evening'), Icon:Navigation},
                    {key:'night',   label:t('map.time_night'),   Icon:AlertCircle},
                  ].map(({key,label,Icon:TIcon})=>{
                    const active = filters.time===key;
                    return (
                      <TouchableOpacity key={key} onPress={()=>set('time', active ? 'any' : key)}
                        style={{flex:1,paddingVertical:14,borderRadius:14,borderWidth:1.5,borderColor:active?Colors.primary:'#DFE3E8',backgroundColor:active?'#F0FDFB':'#fff',alignItems:'center',gap:6}}>
                        <TIcon size={18} color={active?Colors.primary:'#9CA3AF'} strokeWidth={1.8}/>
                        <Text style={{fontFamily:active?Fonts.bold:Fonts.regular,fontSize:12,color:active?Colors.primary:'#4B5563'}}>{label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            
            <Text style={{fontFamily:Fonts.bold,fontSize:14,color:'#1F2937',textAlign:'right',marginBottom:14}}>{t('map.distance')}</Text>
            <DistanceSlider value={filters.maxDist} onChange={(v:number)=>set('maxDist',v)} />

            
            <Text style={{fontFamily:Fonts.bold,fontSize:14,color:'#1F2937',textAlign:'right',marginBottom:14}}>{t('map.doctor_rating')}</Text>
            <View style={{flexDirection:'row-reverse',gap:10,marginBottom:24}}>
              {RATE_CHIPS.map(rc=>{
                const active = filters.minRating===rc.v;
                return (
                  <TouchableOpacity key={rc.v} onPress={()=>set('minRating',rc.v)}
                    style={{flex:1,paddingVertical:11,borderRadius:14,borderWidth:1.5,borderColor:active?Colors.primary:'#DFE3E8',backgroundColor:active?'#F0FDFB':'#fff',alignItems:'center',flexDirection:'row',justifyContent:'center',gap:4}}>
                    {rc.v>0&&<Star size={13} color={active?'#F59E0B':'#D1D5DB'} fill={active?'#F59E0B':'#D1D5DB'} strokeWidth={1.5}/>}
                    <Text style={{fontFamily:active?Fonts.bold:Fonts.regular,fontSize:12,color:active?Colors.primary:'#4B5563'}}>{rc.l}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            
            <Text style={{fontFamily:Fonts.bold,fontSize:14,color:'#1F2937',textAlign:'right',marginBottom:14}}>{t('map.doctor_gender')}</Text>
            <View style={{flexDirection:'row-reverse',gap:10,marginBottom:8}}>
              {[{k:'any',l:t('map.gender_any')},{k:'m',l:t('map.gender_male')},{k:'f',l:t('map.gender_female')}].map(g=>{
                const active = filters.gender===g.k;
                return (
                  <TouchableOpacity key={g.k} onPress={()=>set('gender',g.k)}
                    style={{flex:1,paddingVertical:12,borderRadius:14,borderWidth:1.5,borderColor:active?Colors.primary:'#DFE3E8',backgroundColor:active?'#F0FDFB':'#fff',alignItems:'center'}}>
                    <Text style={{fontFamily:active?Fonts.bold:Fonts.regular,fontSize:13,color:active?Colors.primary:'#4B5563'}}>{g.l}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

          </ScrollView>

          {/* ── Apply button ── */}
          <View style={{paddingHorizontal:20,paddingTop:10,paddingBottom:insets.bottom>0?insets.bottom:16}}>
            <TouchableOpacity onPress={onClose}
              style={{backgroundColor:Colors.primary,borderRadius:16,paddingVertical:16,alignItems:'center',shadowColor:Colors.primary,shadowOffset:{width:0,height:4},shadowOpacity:0.3,shadowRadius:10,elevation:6}}>
              <Text style={{fontFamily:Fonts.bold,fontSize:15,color:'#fff'}}>{t('map.show_results').replace('{count}', String(resultCount))}</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

/* ═══ MARKERS ═══ */
function FacMarker({fac,sel}:{fac:any;sel:boolean}) {
  const tc = TC[fac.typeKey] ?? {c:Colors.primary, bg:Colors.bgMint, emoji:'📍'};
  /* For doctors, pick a specialty-specific emoji that matches the filter cards */
  const emoji = fac.typeKey === 'doctors'
    ? (SPEC_EMOJI[fac.specKey] ?? '🩺')
    : tc.emoji;

  const bubbleSize = sel ? 52 : 42;
  const fontSize   = sel ? 26 : 20;

  return (
    <View style={{alignItems:'center'}}>
      {/* Bubble */}
      <View style={{
        width: bubbleSize,
        height: bubbleSize,
        borderRadius: bubbleSize / 2,
        backgroundColor: sel ? tc.c : '#FFFFFF',
        borderWidth: sel ? 0 : 2,
        borderColor: tc.c,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: tc.c,
        shadowOffset: {width:0, height: sel ? 5 : 3},
        shadowOpacity: sel ? 0.45 : 0.25,
        shadowRadius: sel ? 10 : 6,
        elevation: sel ? 10 : 5,
      }}>
        <Text style={{fontSize, lineHeight: fontSize + 4}}>{emoji}</Text>
      </View>
      {/* Pointer tip */}
      <View style={{
        width: 0, height: 0,
        borderLeftWidth: 5, borderRightWidth: 5, borderTopWidth: 7,
        borderLeftColor: 'transparent', borderRightColor: 'transparent',
        borderTopColor: sel ? tc.c : tc.c,
        marginTop: -1,
        opacity: sel ? 1 : 0.7,
      }}/>
    </View>
  );
}

function FocusedMarker({name}:{name:string}) {
  return (
    <View style={{alignItems:'center'}}>
      {/* Circle */}
      <View style={{
        width:54, height:54, borderRadius:27,
        backgroundColor:Colors.primary,
        borderWidth:3, borderColor:'#fff',
        alignItems:'center', justifyContent:'center',
        shadowColor:Colors.primary,
        shadowOffset:{width:0,height:6},
        shadowOpacity:0.55, shadowRadius:10, elevation:12,
      }}>
        {/* inner ring */}
        <View style={{
          position:'absolute', width:46, height:46, borderRadius:23,
          borderWidth:2, borderColor:'rgba(255,255,255,0.4)',
        }}/>
        <Text style={{fontSize:24}}>📍</Text>
      </View>
      {/* Name chip */}
      <View style={{
        backgroundColor:Colors.primary, borderRadius:10,
        paddingHorizontal:10, paddingVertical:4,
        marginTop:3, maxWidth:160,
        shadowColor:Colors.primary,
        shadowOffset:{width:0,height:3},
        shadowOpacity:0.3, shadowRadius:6, elevation:6,
      }}>
        <Text style={{fontFamily:Fonts.bold,fontSize:10,color:'#fff',textAlign:'center'}} numberOfLines={1}>
          {name.length>22?name.slice(0,22)+'…':name}
        </Text>
      </View>
      {/* Tip */}
      <View style={{
        width:0, height:0,
        borderLeftWidth:10, borderRightWidth:10, borderTopWidth:14,
        borderLeftColor:'transparent', borderRightColor:'transparent',
        borderTopColor:Colors.primary,
        marginTop:-1,
      }}/>
    </View>
  );
}

/* ═══ DETAIL CARD ═══ */
function DetailCard({fac,onClose}:{fac:any;onClose:()=>void}) {
  const { t } = useI18n();
  const tc=TC[fac.typeKey]??{c:Colors.primary,bg:Colors.bgMint,emoji:'📍'};
  return (
    <View style={{backgroundColor:Colors.white,borderRadius:24,overflow:'hidden',shadowColor:tc.c,shadowOffset:{width:0,height:6},shadowOpacity:0.15,shadowRadius:16,elevation:10,borderWidth:1.5,borderColor:tc.c+'25'}}>
      {/* Color header */}
      <View style={{backgroundColor:tc.bg,paddingHorizontal:16,paddingVertical:10,flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
        <TouchableOpacity onPress={onClose} style={{width:28,height:28,borderRadius:14,backgroundColor:Colors.white,alignItems:'center',justifyContent:'center'}}>
          <X size={13} color={tc.c} strokeWidth={2.5}/>
        </TouchableOpacity>
        <View style={{flexDirection:'row',alignItems:'center',gap:6}}>
          {[1,2,3,4,5].map(i=><Text key={i} style={{fontSize:10,color:i<=Math.round(fac.rating)?'#F59E0B':'#D1D5DB'}}>★</Text>)}
          <Text style={{fontFamily:Fonts.bold,fontSize:12,color:tc.c}}>{fac.rating}</Text>
          <View style={{backgroundColor:fac.open?'#DCFCE7':'#FEE2E2',borderRadius:20,paddingHorizontal:7,paddingVertical:2}}>
            <Text style={{fontFamily:Fonts.bold,fontSize:11,color:fac.open?'#16A34A':'#DC2626'}}>{fac.open?t('map.open'):t('map.closed_label')}</Text>
          </View>
        </View>
      </View>

      <View style={{padding:16}}>
        {/* Name + type */}
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:8}}>
          <View style={{backgroundColor:tc.bg,borderRadius:20,paddingHorizontal:10,paddingVertical:4,flexDirection:'row',alignItems:'center',gap:4}}>
            <Text style={{fontSize:14}}>{tc.emoji}</Text>
            <Text style={{fontFamily:Fonts.semiBold,fontSize:11,color:tc.c}}>{fac.type}</Text>
          </View>
          <Text style={{fontFamily:Fonts.black,fontSize:16,color:'#1A1A1A',textAlign:'right',flex:1,marginLeft:10}}>{fac.name}</Text>
        </View>

        {/* Doctor card */}
        <View style={{flexDirection:'row',alignItems:'center',gap:10,justifyContent:'flex-end',marginBottom:10,backgroundColor:'#F8FFFE',borderRadius:14,paddingHorizontal:12,paddingVertical:10}}>
          <View style={{flex:1,alignItems:'flex-end'}}>
            <Text style={{fontFamily:Fonts.bold,fontSize:14,color:Colors.primary}}>{fac.doctor}</Text>
            <Text style={{fontFamily:Fonts.regular,fontSize:12,color:Colors.textMuted,marginTop:1}}>{fac.specialty}</Text>
          </View>
          <View style={{width:40,height:40,borderRadius:20,backgroundColor:Colors.bgMint,alignItems:'center',justifyContent:'center'}}>
            <Stethoscope size={18} color={Colors.primary} strokeWidth={1.8}/>
          </View>
        </View>

        {/* Info row */}
        <View style={{flexDirection:'row',gap:8,marginBottom:8}}>
          <View style={{flex:1,flexDirection:'row',alignItems:'center',gap:5,justifyContent:'center',backgroundColor:'#F8F8F8',borderRadius:10,paddingVertical:7}}>
            <MapPin size={12} color={tc.c}/>
            <Text style={{fontFamily:Fonts.semiBold,fontSize:12,color:tc.c}}>{fac.distKm} {t('map.km')}</Text>
          </View>
          <View style={{flex:1,flexDirection:'row',alignItems:'center',gap:5,justifyContent:'center',backgroundColor:'#F8F8F8',borderRadius:10,paddingVertical:7}}>
            <Clock size={12} color={Colors.textMuted}/>
            <Text style={{fontFamily:Fonts.semiBold,fontSize:12,color:Colors.textMuted}}>{fac.hours}</Text>
          </View>
        </View>

        {/* Address */}
        <View style={{flexDirection:'row',alignItems:'center',gap:5,justifyContent:'flex-end',marginBottom:10}}>
          <Text style={{fontFamily:Fonts.regular,fontSize:12,color:Colors.textMuted}}>{fac.address}</Text>
          <MapPin size={11} color={Colors.textMuted}/>
        </View>

        {/* Services */}
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:6,justifyContent:'flex-end',marginBottom:14}}>
          {fac.services.map((s:string,i:number)=>(
            <View key={i} style={{backgroundColor:tc.bg,borderRadius:20,paddingHorizontal:10,paddingVertical:4}}>
              <Text style={{fontFamily:Fonts.semiBold,fontSize:10,color:tc.c}}>{s}</Text>
            </View>
          ))}
        </View>

        {/* Buttons */}
        <View style={{flexDirection:'row',gap:10}}>
          <TouchableOpacity onPress={()=>Linking.openURL(`tel:${fac.phone}`)}
            style={{width:52,height:52,borderRadius:16,backgroundColor:tc.bg,alignItems:'center',justifyContent:'center',borderWidth:1.5,borderColor:tc.c+'30'}}>
            <Phone size={22} color={tc.c} strokeWidth={2}/>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={()=>{const url=Platform.select({ios:`maps:${fac.coordinate.latitude},${fac.coordinate.longitude}?q=${encodeURIComponent(fac.name)}`,android:`geo:${fac.coordinate.latitude},${fac.coordinate.longitude}?q=${fac.coordinate.latitude},${fac.coordinate.longitude}(${encodeURIComponent(fac.name)})`});if(url)Linking.openURL(url);}}
            style={{flex:1,backgroundColor:tc.c,borderRadius:16,height:52,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,shadowColor:tc.c,shadowOffset:{width:0,height:4},shadowOpacity:0.35,shadowRadius:10,elevation:6}}>
            <Navigation size={18} color='#fff' strokeWidth={2}/>
            <Text style={{fontFamily:Fonts.bold,fontSize:14,color:'#fff'}}>{t('map.view_location')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

/* ═══ DOCTOR DETAIL CARD ═══ */
function DoctorDetailCard({fac,onClose}:{fac:Fac;onClose:()=>void}) {
  const { t } = useI18n();
  const tc = TC['doctors'];
  return (
    <View style={{backgroundColor:Colors.white,borderRadius:24,overflow:'hidden',shadowColor:tc.c,shadowOffset:{width:0,height:6},shadowOpacity:0.15,shadowRadius:16,elevation:10,borderWidth:1.5,borderColor:tc.c+'25'}}>
      {/* Color header */}
      <View style={{backgroundColor:tc.bg,paddingHorizontal:16,paddingVertical:10,flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
        <TouchableOpacity onPress={onClose} style={{width:28,height:28,borderRadius:14,backgroundColor:Colors.white,alignItems:'center',justifyContent:'center'}}>
          <X size={13} color={tc.c} strokeWidth={2.5}/>
        </TouchableOpacity>
        <View style={{flexDirection:'row',alignItems:'center',gap:6}}>
          {[1,2,3,4,5].map(i=><Text key={i} style={{fontSize:10,color:i<=Math.round(fac.rating)?'#F59E0B':'#D1D5DB'}}>★</Text>)}
          <Text style={{fontFamily:Fonts.bold,fontSize:12,color:tc.c}}>{fac.rating}</Text>
          <View style={{backgroundColor:fac.open?'#DCFCE7':'#FEE2E2',borderRadius:20,paddingHorizontal:7,paddingVertical:2}}>
            <Text style={{fontFamily:Fonts.bold,fontSize:11,color:fac.open?'#16A34A':'#DC2626'}}>{fac.open?t('map.open'):t('map.closed_label')}</Text>
          </View>
        </View>
      </View>

      <View style={{padding:16}}>
        {/* Name + type */}
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:8}}>
          <View style={{backgroundColor:tc.bg,borderRadius:20,paddingHorizontal:10,paddingVertical:4,flexDirection:'row',alignItems:'center',gap:4}}>
            <Text style={{fontSize:14}}>{SPEC_EMOJI[fac.specKey] ?? tc.emoji}</Text>
            <Text style={{fontFamily:Fonts.semiBold,fontSize:11,color:tc.c}}>{t('map.type_doctor')}</Text>
          </View>
          <Text style={{fontFamily:Fonts.black,fontSize:16,color:'#1A1A1A',textAlign:'right',flex:1,marginLeft:10}}>{fac.name}</Text>
        </View>

        {/* Specialty chip */}
        <View style={{flexDirection:'row',justifyContent:'flex-end',marginBottom:8}}>
          <View style={{backgroundColor:tc.bg,borderRadius:20,paddingHorizontal:10,paddingVertical:4}}>
            <Text style={{fontFamily:Fonts.semiBold,fontSize:11,color:tc.c}}>{fac.specialty}</Text>
          </View>
        </View>

        {/* Info row */}
        <View style={{flexDirection:'row',gap:8,marginBottom:8}}>
          <View style={{flex:1,flexDirection:'row',alignItems:'center',gap:5,justifyContent:'center',backgroundColor:'#F8F8F8',borderRadius:10,paddingVertical:7}}>
            <MapPin size={12} color={tc.c}/>
            <Text style={{fontFamily:Fonts.semiBold,fontSize:12,color:tc.c}}>{fac.distKm} {t('map.km')}</Text>
          </View>
          <View style={{flex:1,flexDirection:'row',alignItems:'center',gap:5,justifyContent:'center',backgroundColor:'#F8F8F8',borderRadius:10,paddingVertical:7}}>
            <Star size={12} color='#F59E0B' fill='#F59E0B'/>
            <Text style={{fontFamily:Fonts.semiBold,fontSize:12,color:'#F59E0B'}}>{fac.rating}</Text>
          </View>
        </View>

        {/* Address */}
        <View style={{flexDirection:'row',alignItems:'center',gap:5,justifyContent:'flex-end',marginBottom:14}}>
          <Text style={{fontFamily:Fonts.regular,fontSize:12,color:Colors.textMuted}}>{fac.address}</Text>
          <MapPin size={11} color={Colors.textMuted}/>
        </View>

        {/* Buttons */}
        <View style={{flexDirection:'row',gap:10}}>
          <TouchableOpacity
            onPress={()=>router.push(`/(patient)/doctor/${fac.doctorId}` as any)}
            style={{flex:1,backgroundColor:tc.bg,borderRadius:16,height:52,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,borderWidth:1.5,borderColor:tc.c+'40'}}>
            <User size={18} color={tc.c} strokeWidth={2}/>
            <Text style={{fontFamily:Fonts.bold,fontSize:13,color:tc.c}}>{t('map.view_profile')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={()=>router.push(`/(patient)/booking/${fac.doctorId}` as any)}
            style={{flex:1,backgroundColor:tc.c,borderRadius:16,height:52,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,shadowColor:tc.c,shadowOffset:{width:0,height:4},shadowOpacity:0.35,shadowRadius:10,elevation:6}}>
            <Stethoscope size={18} color='#fff' strokeWidth={2}/>
            <Text style={{fontFamily:Fonts.bold,fontSize:13,color:'#fff'}}>{t('map.book_appt')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

/* ═══ LIST CARD ═══ */
function ListCard({fac,nearest,onPress}:{fac:any;nearest:boolean;onPress:()=>void}) {
  const { t } = useI18n();
  const tc=TC[fac.typeKey]??{c:Colors.primary,bg:Colors.bgMint,emoji:'📍'};
  /* Use the same specialty-specific emoji as the map marker for doctors */
  const cardEmoji = fac.typeKey === 'doctors'
    ? (SPEC_EMOJI[fac.specKey] ?? '🩺')
    : tc.emoji;
  const handlePress = () => {
    if (fac.isDoctor && fac.doctorId) {
      router.push(`/(patient)/doctor/${fac.doctorId}` as any);
    } else {
      onPress();
    }
  };
  return (
    <TouchableOpacity onPress={handlePress} activeOpacity={0.82}
      style={{backgroundColor:Colors.white,borderRadius:18,padding:14,marginBottom:10,flexDirection:'row',alignItems:'center',gap:12,shadowColor:'#000',shadowOffset:{width:0,height:2},shadowOpacity:0.06,shadowRadius:8,elevation:3,borderWidth:nearest?2:0,borderColor:nearest?tc.c:'transparent'}}>
      <View style={{width:50,height:50,borderRadius:16,backgroundColor:tc.bg,alignItems:'center',justifyContent:'center',flexShrink:0}}>
        <Text style={{fontSize:22}}>{cardEmoji}</Text>
      </View>
      <View style={{flex:1}}>
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:3}}>
          {/* Name — first child = rightmost in RTL row */}
          <Text style={{fontFamily:Fonts.bold,fontSize:13,color:'#1A1A1A',textAlign:'right',flex:1,marginLeft:6}} numberOfLines={1}>{fac.name}</Text>
          {/* Badges grouped on the left */}
          <View style={{flexDirection:'row',alignItems:'center',gap:4,flexShrink:0}}>
            {nearest&&<View style={{backgroundColor:'#FEF3C7',borderRadius:20,paddingHorizontal:7,paddingVertical:2}}><Text style={{fontFamily:Fonts.bold,fontSize:11,color:'#D97706'}}>⭐ {t('map.nearest')}</Text></View>}
            <View style={{backgroundColor:fac.open?'#DCFCE7':'#FEE2E2',borderRadius:20,paddingHorizontal:7,paddingVertical:2}}>
              <Text style={{fontFamily:Fonts.bold,fontSize:11,color:fac.open?'#16A34A':'#DC2626'}}>{fac.open?t('map.open'):t('map.closed_label')}</Text>
            </View>
          </View>
        </View>
        <Text style={{fontFamily:Fonts.regular,fontSize:11,color:Colors.primary,textAlign:'right',marginBottom:4}}>{fac.doctor} • {fac.specialty}</Text>
        <View style={{flexDirection:'row',justifyContent:'flex-end',gap:12,alignItems:'center'}}>
          <View style={{flexDirection:'row',alignItems:'center',gap:3}}>
            <Text style={{fontFamily:Fonts.bold,fontSize:11,color:'#F59E0B'}}>{fac.rating}</Text>
            <Star size={11} color="#F59E0B" fill="#F59E0B"/>
          </View>
          <View style={{flexDirection:'row',alignItems:'center',gap:3}}>
            <Text style={{fontFamily:Fonts.regular,fontSize:11,color:Colors.textMuted}}>{fac.hours}</Text>
            <Clock size={11} color={Colors.textMuted}/>
          </View>
          <View style={{flexDirection:'row',alignItems:'center',gap:3}}>
            <Text style={{fontFamily:Fonts.semiBold,fontSize:12,color:tc.c}}>{fac.distKm} {t('map.km')}</Text>
            <MapPin size={11} color={tc.c}/>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

/* ═══════════════════════════════════════════════════════════
   MAIN SCREEN
═══════════════════════════════════════════════════════════ */
export default function MapScreen() {
  const insets=useSafeAreaInsets();
  const mapRef=useRef<MapView>(null);
  const params=useLocalSearchParams<{focusLat?:string;focusLng?:string;focusName?:string;focusType?:string;focusPhone?:string;focusSpecialty?:string;focusHours?:string;focusRating?:string;focusDoctor?:string;aiTypeKey?:string}>();

  const { t, lang } = useI18n();
  const TYPES    = useTypes();
  const rawFacilities = useFacilities();
  const [location,setLocation]=useState<Location.LocationObject|null>(null);
  const [loading,setLoading]=useState(true);
  const [denied,setDenied]=useState(false);
  const [typeF,setTypeF]=useState(params.aiTypeKey&&params.aiTypeKey!=='all'?params.aiTypeKey:'all');
  const [searchQ,setSearchQ]=useState('');
  const [selId,setSelId]=useState<string|null>(null);
  const [showFilter,setShowFilter]=useState(false);
  const [filters,setFilters]=useState({spec:'all',time:'any',maxDist:99,minRating:0,gender:'any',availableNow:false});
  const [dbDoctors,setDbDoctors]=useState<Doctor[]>([]);

  useEffect(()=>{
    getDoctors().then(setDbDoctors).catch(()=>{});
  },[]);

  const focusMode=!!(params.focusLat&&params.focusLng);
  const focusedFac=focusMode?{coordinate:{latitude:parseFloat(params.focusLat!),longitude:parseFloat(params.focusLng!)},name:params.focusName??'',type:params.focusType??'',phone:params.focusPhone??'',specialty:params.focusSpecialty??'',hours:params.focusHours??'—',rating:parseFloat(params.focusRating??'0'),doctor:params.focusDoctor??''}:null;

  useEffect(()=>{(async()=>{
    const{status}=await Location.requestForegroundPermissionsAsync();
    if(status!=='granted'){setDenied(true);setLoading(false);return;}
    try{const l=await Location.getLastKnownPositionAsync({});if(l){setLocation(l);setLoading(false);}}catch{}
    try{const l=await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Low});setLocation(l);}catch{}
    setLoading(false);
  })();},[]);

  useEffect(()=>{if(focusedFac&&mapRef.current&&!loading)setTimeout(()=>mapRef.current?.animateToRegion({latitude:focusedFac.coordinate.latitude,longitude:focusedFac.coordinate.longitude,latitudeDelta:0.020,longitudeDelta:0.020},600),800);},[loading]);

  const facilities=useMemo(()=>{
    if(!location) return [];
    return rawFacilities.map(f=>({...f,coordinate:{latitude:location.coords.latitude+f.latD,longitude:location.coords.longitude+f.lngD}}));
  },[location,rawFacilities]);

  // Doctor entries derived from DB, placed on the map with computed coordinates
  const docFacilities=useMemo(():Fac[]=>{
    if(!location) return [];
    return dbDoctors.map((doc,idx)=>{
      const coord=getDoctorCoord(doc.id,idx,location.coords.latitude,location.coords.longitude);
      const distKm=Math.round(haversine(location.coords.latitude,location.coords.longitude,coord.latitude,coord.longitude)*10)/10;
      return {
        id:       doc.id,
        typeKey:  'doctors',
        name:     localized(doc,'full_name',lang),
        type:     t('map.type_doctor'),
        doctor:   localized(doc,'full_name',lang),
        specialty:localized(doc,'specialty',lang),
        specKey:  specialtyToSpecKey(localized(doc,'specialty',lang)),
        gender:   'any' as const,
        address:  localized(doc,'hospital',lang),
        rating:   doc.rating,
        distKm,
        open:     doc.is_available,
        hours:    doc.is_available ? '09:00 – 17:00' : '—',
        availTime:'both' as const,
        phone:    doc.phone,
        latD:     0, lngD: 0,
        services: doc.specializations || [],
        coordinate: coord,
        isDoctor: true,
        doctorId: doc.id,
      };
    });
  },[dbDoctors,location,lang,t]);

  const allFacilities=useMemo(()=>[...facilities,...docFacilities],[facilities,docFacilities]);

  const filtered=useMemo(()=>{
    let list=allFacilities;
    if(typeF!=='all') list=list.filter(f=>f.typeKey===typeF);
    if(filters.spec!=='all') list=list.filter(f=>f.specKey===filters.spec);
    if(filters.availableNow) {
      list=list.filter(f=>f.open);
    } else if(filters.time!=='any') {
      list=list.filter(f=>{
        if(f.isDoctor) return f.open; // doctors: use availability
        if(filters.time==='morning') return f.availTime==='morning'||f.availTime==='both';
        if(filters.time==='evening') return f.availTime==='evening'||f.availTime==='both';
        if(filters.time==='night')   return f.availTime==='both';
        return true;
      });
    }
    if(filters.maxDist<99) list=list.filter(f=>f.distKm<=filters.maxDist);
    if(filters.minRating>0) list=list.filter(f=>f.rating>=filters.minRating);
    // doctors bypass gender filter (gender not stored in DB)
    if(filters.gender!=='any') list=list.filter(f=>f.isDoctor?true:f.gender===filters.gender);
    if(searchQ.trim()){const q=searchQ.trim().toLowerCase();list=list.filter(f=>f.name.toLowerCase().includes(q)||f.doctor.toLowerCase().includes(q)||f.specialty.toLowerCase().includes(q));}
    return list;
  },[allFacilities,typeF,filters,searchQ]);

  const nearestId=useMemo(()=>filtered.length?[...filtered].sort((a,b)=>a.distKm-b.distKm)[0]?.id:null,[filtered]);
  const selectedFac=useMemo(()=>selId?allFacilities.find(f=>f.id===selId):null,[selId,allFacilities]);
  const focusRealDist=useMemo(()=>{if(!location||!focusedFac)return null;return fmtD(haversine(location.coords.latitude,location.coords.longitude,focusedFac.coordinate.latitude,focusedFac.coordinate.longitude),t);},[location,focusedFac,t]);

  const handleSelect=(id:string)=>{
    const fac=allFacilities.find(f=>f.id===id);
    if(!fac) return;
    if(fac.isDoctor&&fac.doctorId){
      router.push(`/(patient)/doctor/${fac.doctorId}` as any);
      return;
    }
    setSelId(id);
    if(fac&&mapRef.current)mapRef.current.animateToRegion({latitude:fac.coordinate!.latitude-0.005,longitude:fac.coordinate!.longitude,latitudeDelta:0.018,longitudeDelta:0.018},400);
  };

  if(loading)return(<View style={{flex:1,backgroundColor:Colors.bgLight,alignItems:'center',justifyContent:'center',gap:16}}><ActivityIndicator size="large" color={Colors.primary}/><Text style={{fontFamily:Fonts.semiBold,fontSize:15,color:Colors.textMuted}}>{t('map.locating_you')}</Text></View>);
  if(denied||!location)return(<View style={{flex:1,backgroundColor:Colors.bgLight,alignItems:'center',justifyContent:'center',paddingHorizontal:32,gap:16}}><View style={{width:80,height:80,borderRadius:40,backgroundColor:Colors.bgMint,alignItems:'center',justifyContent:'center'}}><AlertCircle size={36} color={Colors.primary}/></View><Text style={{fontFamily:Fonts.black,fontSize:18,color:'#1A1A1A',textAlign:'center'}}>{t('map.perm_title')}</Text><TouchableOpacity onPress={()=>Linking.openSettings()} style={{backgroundColor:Colors.primary,borderRadius:14,paddingVertical:14,paddingHorizontal:32}}><Text style={{fontFamily:Fonts.bold,fontSize:15,color:'#fff'}}>{t('map.open_settings_btn')}</Text></TouchableOpacity><TouchableOpacity onPress={()=>router.back()}><Text style={{fontFamily:Fonts.semiBold,fontSize:14,color:Colors.primary}}>{t('map.back')}</Text></TouchableOpacity></View>);

  const initReg=focusedFac?{latitude:focusedFac.coordinate.latitude,longitude:focusedFac.coordinate.longitude,latitudeDelta:0.025,longitudeDelta:0.025}:{latitude:location.coords.latitude,longitude:location.coords.longitude,latitudeDelta:0.030,longitudeDelta:0.030};

  return (
    <View style={{flex:1}}>
      <StatusBar barStyle="dark-content" translucent backgroundColor="transparent"/>

      <MapView ref={mapRef} style={{flex:1}} provider={Platform.OS==='android'?PROVIDER_GOOGLE:PROVIDER_DEFAULT} initialRegion={initReg} customMapStyle={MAP_STYLE} showsPointsOfInterest={false} showsBuildings={false} showsTraffic={false} showsIndoors={false} showsUserLocation showsMyLocationButton={false} showsCompass={false} onPress={()=>setSelId(null)}>
        <Circle center={{latitude:location.coords.latitude,longitude:location.coords.longitude}} radius={150} fillColor="rgba(56,199,181,0.12)" strokeColor="rgba(56,199,181,0.4)" strokeWidth={2}/>
        {focusedFac&&(<><Marker coordinate={focusedFac.coordinate} tracksViewChanges={Platform.OS === 'android'} anchor={{x:0.5,y:1}}><FocusedMarker name={focusedFac.name}/></Marker><Polyline coordinates={[{latitude:location.coords.latitude,longitude:location.coords.longitude},focusedFac.coordinate]} strokeColor={Colors.primary} strokeWidth={2.5} lineDashPattern={[8,6]}/></>)}
        {!focusMode&&filtered.map(f=>(
          <Marker
            key={f.id}
            coordinate={f.coordinate!}
            onPress={()=>handleSelect(f.id)}
            tracksViewChanges={Platform.OS === 'android'}
            anchor={{x:0.5, y:1}}
          >
            <FacMarker fac={f} sel={selId===f.id}/>
          </Marker>
        ))}
      </MapView>

      {/* ═══ TOP OVERLAY ═══ */}
      <View style={{position:'absolute',top:0,left:0,right:0,paddingTop:insets.top+8,paddingHorizontal:16}}>
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:10}}>
          <View style={{backgroundColor:Colors.bgMint,borderRadius:12,paddingHorizontal:12,paddingVertical:7,flexDirection:'row',alignItems:'center',gap:5}}>
            <Text style={{fontFamily:Fonts.semiBold,fontSize:12,color:Colors.primary}}>{filtered.length} {t('map.facility_unit')}</Text>
            <MapPin size={12} color={Colors.primary} strokeWidth={2}/>
          </View>
          <TouchableOpacity onPress={()=>router.back()} style={{width:40,height:40,borderRadius:14,backgroundColor:Colors.white,alignItems:'center',justifyContent:'center',shadowColor:'#000',shadowOffset:{width:0,height:2},shadowOpacity:0.12,shadowRadius:6,elevation:4}}>
            <ArrowLeft size={20} color={Colors.primary} strokeWidth={2.5}/>
          </TouchableOpacity>
        </View>

        {!focusMode&&(
          <View style={{flexDirection:'row',gap:8,marginBottom:10}}>
            {/* Search bar */}
            <View style={{flex:1,backgroundColor:Colors.white,borderRadius:18,paddingHorizontal:14,flexDirection:'row',alignItems:'center',gap:8,shadowColor:'#000',shadowOffset:{width:0,height:3},shadowOpacity:0.1,shadowRadius:10,elevation:6}}>
              <Search size={17} color={Colors.primary} strokeWidth={2}/>
              <TextInput value={searchQ} onChangeText={setSearchQ} placeholder={t('map.search_ph')} placeholderTextColor={Colors.textMuted} textAlign="right" style={{flex:1,fontFamily:Fonts.regular,fontSize:13,color:'#1A1A1A',paddingVertical:12}}/>
              {searchQ.length>0&&<TouchableOpacity onPress={()=>setSearchQ('')}><X size={15} color={Colors.textMuted}/></TouchableOpacity>}
            </View>
            {/* Filter button */}
            <TouchableOpacity onPress={()=>setShowFilter(true)}
              style={{width:rs(50),height:rs(50),borderRadius:16,backgroundColor:Colors.white,alignItems:'center',justifyContent:'center',shadowColor:'#000',shadowOffset:{width:0,height:3},shadowOpacity:0.1,shadowRadius:10,elevation:6}}>
              <Filter size={20} color={Colors.primary} strokeWidth={2}/>
              {[filters.spec!=='all',filters.availableNow,!filters.availableNow&&filters.time!=='any',filters.maxDist<99,filters.minRating>0,filters.gender!=='any'].some(Boolean)&&(
                <View style={{position:'absolute',top:4,right:4,width:16,height:16,borderRadius:8,backgroundColor:Colors.primary,alignItems:'center',justifyContent:'center'}}>
                  <Text style={{fontFamily:Fonts.bold,fontSize:11,color:'#fff'}}>{[filters.spec!=='all',filters.availableNow,!filters.availableNow&&filters.time!=='any',filters.maxDist<99,filters.minRating>0,filters.gender!=='any'].filter(Boolean).length}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        )}

        {!focusMode&&(
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8,paddingBottom:4}}>
            {TYPES.map(tp=>{const active=typeF===tp.key;return(
              <TouchableOpacity key={tp.key} onPress={()=>{setTypeF(tp.key);setSelId(null);}} style={{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:14,paddingVertical:8,borderRadius:24,backgroundColor:active?(TC[tp.key]?.c??Colors.primary):Colors.white,borderWidth:1.5,borderColor:active?(TC[tp.key]?.c??Colors.primary):'#E5E7EB'}}>
                <Text style={{fontSize:14}}>{tp.emoji}</Text>
                <Text style={{fontFamily:active?Fonts.bold:Fonts.semiBold,fontSize:12,color:active?'#fff':'#374151'}}>{tp.label}</Text>
              </TouchableOpacity>
            );})}
          </ScrollView>
        )}
      </View>

      {/* My location */}
      <TouchableOpacity onPress={()=>mapRef.current?.animateToRegion({latitude:location.coords.latitude,longitude:location.coords.longitude,latitudeDelta:0.020,longitudeDelta:0.020},400)} style={{position:'absolute',right:16,bottom:selId?420:380,width:46,height:46,borderRadius:14,backgroundColor:Colors.white,alignItems:'center',justifyContent:'center',shadowColor:'#000',shadowOffset:{width:0,height:2},shadowOpacity:0.15,shadowRadius:8,elevation:6}}>
        <Navigation size={20} color={Colors.primary} strokeWidth={2}/>
      </TouchableOpacity>

      {/* ═══ BOTTOM PANEL ═══ */}
      <View style={{backgroundColor:Colors.white,borderTopLeftRadius:28,borderTopRightRadius:28,paddingTop:10,shadowColor:'#000',shadowOffset:{width:0,height:-4},shadowOpacity:0.12,shadowRadius:14,elevation:14}}>
        <View style={{width:40,height:4,borderRadius:2,backgroundColor:'#E0E0E0',alignSelf:'center',marginBottom:12}}/>

        {focusMode&&focusedFac?(
          <View style={{paddingHorizontal:16,paddingBottom:insets.bottom+16}}>
            <View style={{backgroundColor:Colors.primary,borderRadius:18,padding:16,marginBottom:14,flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
              <TouchableOpacity onPress={()=>router.back()} style={{width:34,height:34,borderRadius:12,backgroundColor:'rgba(255,255,255,0.25)',alignItems:'center',justifyContent:'center'}}><X size={16} color="#fff" strokeWidth={2.5}/></TouchableOpacity>
              <View style={{alignItems:'flex-end',flex:1,marginLeft:12}}>
                <Text style={{fontFamily:Fonts.bold,fontSize:13,color:'rgba(255,255,255,0.85)'}}>{t('map.dist_from_you')}</Text>
                <Text style={{fontFamily:Fonts.black,fontSize:28,color:'#fff',marginTop:2}}>{focusRealDist??'...'}</Text>
              </View>
              <View style={{width:52,height:52,borderRadius:26,backgroundColor:'rgba(255,255,255,0.22)',alignItems:'center',justifyContent:'center'}}><Navigation size={24} color="#fff" strokeWidth={2}/></View>
            </View>
            <View style={{backgroundColor:Colors.bgLight,borderRadius:22,padding:18}}>
              <Text style={{fontFamily:Fonts.black,fontSize:17,color:'#1A1A1A',textAlign:'right',marginBottom:6}}>{focusedFac.name}</Text>
              {focusedFac.doctor?<Text style={{fontFamily:Fonts.semiBold,fontSize:13,color:Colors.primary,textAlign:'right',marginBottom:6}}>{focusedFac.doctor} • {focusedFac.specialty}</Text>:null}
              <View style={{flexDirection:'row',gap:10}}>
                <TouchableOpacity onPress={()=>Linking.openURL(`tel:${focusedFac.phone}`)} style={{width:50,height:50,borderRadius:16,backgroundColor:Colors.bgMint,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:Colors.primarySoft}}><Phone size={20} color={Colors.primary} strokeWidth={2}/></TouchableOpacity>
                <TouchableOpacity onPress={()=>mapRef.current?.animateToRegion({latitude:focusedFac.coordinate.latitude,longitude:focusedFac.coordinate.longitude,latitudeDelta:0.012,longitudeDelta:0.012},400)} style={{flex:1,backgroundColor:Colors.primary,borderRadius:16,height:50,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8}}><MapPin size={16} color="#fff" strokeWidth={2}/><Text style={{fontFamily:Fonts.bold,fontSize:14,color:'#fff'}}>{t('map.view_location')}</Text></TouchableOpacity>
              </View>
            </View>
          </View>
        ):(
          <View style={{maxHeight:selId?430:340}}>
            {selectedFac?(
              <View style={{paddingHorizontal:16,paddingBottom:insets.bottom+14}}>
                {selectedFac.isDoctor
                  ? <DoctorDetailCard fac={selectedFac} onClose={()=>setSelId(null)}/>
                  : <DetailCard fac={selectedFac} onClose={()=>setSelId(null)}/>
                }
              </View>
            ):(
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingHorizontal:16,paddingBottom:insets.bottom+14}}>
                {filtered.length===0?(
                  <View style={{alignItems:'center',paddingVertical:30,gap:10}}>
                    <Text style={{fontSize:40}}>🔍</Text>
                    <Text style={{fontFamily:Fonts.semiBold,fontSize:14,color:Colors.textMuted}}>{t('map.no_results')}</Text>
                    <Text style={{fontFamily:Fonts.regular,fontSize:12,color:Colors.textMuted}}>{t('map.no_results_sub')}</Text>
                  </View>
                ):(
                  filtered.map(f=><ListCard key={f.id} fac={f} nearest={f.id===nearestId} onPress={()=>handleSelect(f.id)}/>)
                )}
              </ScrollView>
            )}
          </View>
        )}
      </View>

      {/* ═══ FILTER SHEET ═══ */}
      <FilterSheet visible={showFilter} onClose={()=>setShowFilter(false)} filters={filters} setFilters={setFilters} resultCount={filtered.length}/>
    </View>
  );
}