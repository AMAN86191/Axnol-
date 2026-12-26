import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Camera,
  Check,
  ChevronDown,
  MapPin,
  Phone,
  Truck,
  User,
} from 'lucide-react-native';
import {
  ImageLibraryOptions,
  ImagePickerResponse,
  launchImageLibrary,
} from 'react-native-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import Logo from '../../components/ui/Logo';
import { toast } from '../../components/ui/ToastProvider';
import images from '../../assets/images';
import { colors, radius, scale, spacing } from '../../theme';
import { getProfile, updateProfile, updateProfileTransport } from '../../api/AuthProvider';
import { useAppDispatch, useAppSelector } from '../../redux/hooks';
import { setAuth } from '../../redux/AuthSlice';

type CompanyForm = {
  name: string;
  phone: string;
  company_name: string;
  pan_number: string;
  exim_code: string;
  address: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  avatar: string;
  avatarFileName: string;
  avatarMime: string;
};  

type TransportForm = {
  transport_type: 'axnol' | 'own';
  transporter_name: string;
  transporter_phone: string;
  transporter_gstin: string;
  transport_notes: string;
};

const makeCompanyForm = (user: any): CompanyForm => {
  const company = user?.company ?? {};
  return {
    name: user?.name ?? '',
    phone: user?.phone ?? '',
    company_name:
      (typeof company === 'string' ? company : company?.company_name) ?? '',
    pan_number: user?.pan_number ?? company?.pan_number ?? '',
    exim_code: user?.exim_code ?? company?.exim_code ?? '',
    address: user?.address ?? '',
    city: user?.city ?? '',
    state: user?.state ?? '',
    country: user?.country ?? 'India',
    pincode: user?.pincode ?? '',
    avatar: user?.profile_pic_url ?? user?.profile_pic ?? '',
    avatarFileName: '',
    avatarMime: '',
  };
};

const makeTransportForm = (user: any): TransportForm => ({
  transport_type: user?.transport_type === 'own' ? 'own' : 'axnol',
  transporter_name: user?.transporter_name ?? '',
  transporter_phone: user?.transporter_phone ?? '',
  transporter_gstin: user?.transporter_gstin ?? '',
  transport_notes: user?.transport_notes ?? '',
});

const STEPS = [
  { n: 1, label: 'Company' },
  { n: 2, label: 'Transport' },
];

const TRANSPORT_OPTIONS: { value: TransportForm['transport_type']; label: string }[] = [
  { value: 'axnol', label: "Axnol" },
  { value: 'own', label: 'Other' },
];

export const CompleteProfileScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const { token, user } = useAppSelector(state => state.auth);
  const scrollRef = useRef<ScrollView>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [savingCompany, setSavingCompany] = useState(false);
  const [savingTransport, setSavingTransport] = useState(false);
  const [transportPickerOpen, setTransportPickerOpen] = useState(false);
  const [companyForm, setCompanyForm] = useState<CompanyForm>(() => makeCompanyForm(user));
  const [transportForm, setTransportForm] = useState<TransportForm>(() => makeTransportForm(user));

  const didHydrateRef = useRef(false);
  useEffect(() => {
    if (didHydrateRef.current || !user) return;
    didHydrateRef.current = true;
    setCompanyForm(makeCompanyForm(user));
    setTransportForm(makeTransportForm(user));
  }, [user]);

  const setCompanyField = useCallback(
    (key: keyof CompanyForm) => (value: string) =>
      setCompanyForm(prev => ({ ...prev, [key]: value })),
    [],
  );
  const setTransportField = useCallback(
    (key: keyof TransportForm) => (value: string) =>
      setTransportForm(prev => ({ ...prev, [key]: value as any })),
    [],
  );

  const pickImage = async () => {
    try {
      const options: ImageLibraryOptions = {
        mediaType: 'photo',
        quality: 0.8,
        selectionLimit: 1,
        maxWidth: 800,
        maxHeight: 800,
      };
      const result: ImagePickerResponse = await launchImageLibrary(options);
      if (result.didCancel) return;
      if (result.errorCode) {
        toast.error('Image Error', result.errorMessage ?? 'Could not open image picker.');
        return;
      }
      const asset = result.assets?.[0];
      if (asset?.uri) {
        setCompanyForm(prev => ({
          ...prev,
          avatar: asset.uri as string,
          avatarFileName: asset.fileName ?? `profile-${Date.now()}.jpg`,
          avatarMime: asset.type ?? 'image/jpeg',
        }));
      }
    } catch {
      toast.error('Image Error', 'Could not open the image picker.');
    }
  };

  const persistUser = async (nextUser: any) => {
    if (!nextUser) return;
    await AsyncStorage.setItem('axnol_user', JSON.stringify(nextUser)).catch(() => { });
    dispatch(setAuth({ token, user: nextUser }));
  };

  const submitCompany = async () => {
    const name = companyForm.name.trim();
    const phone = companyForm.phone.trim();
    const companyName = companyForm.company_name.trim();
    const country = companyForm.country.trim() || 'India';
    const isIndia = country.toLowerCase() === 'india';
    const pincode = companyForm.pincode.trim();

    if (!name) {
      toast.warning('Missing Name', 'Please enter your name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(phone)) {
      toast.warning('Invalid Phone', 'Please enter a valid 10-digit phone number.');
      return;
    }
    if (!companyName) {
      toast.warning('Missing Company', 'Please enter your company name.');
      return;
    }
    if (pincode && !/^\d{6}$/.test(pincode)) {
      toast.warning('Invalid Pincode', 'Please enter a valid 6-digit pincode.');
      return;
    }

    setSavingCompany(true);
    try {
      const hasNewPhoto = !!companyForm.avatar && !/^https?:\/\//i.test(companyForm.avatar);
      const eximCode = isIndia ? '' : companyForm.exim_code.trim();
      const fields: Record<string, string> = {
        name,
        phone,
        company_name: companyName,
        vat_number: companyForm.pan_number.trim(),
        exim_code: eximCode,
        address: companyForm.address.trim(),
        city: companyForm.city.trim(),
        state: companyForm.state.trim(),
        country,
        pincode,
      };

      let payload: any;
      if (hasNewPhoto) {
        const fd = new FormData();
        Object.entries(fields).forEach(([key, value]) => fd.append(key, value));
        fd.append('profile_pic', {
          uri: companyForm.avatar,
          name: companyForm.avatarFileName || `profile-${Date.now()}.jpg`,
          type: companyForm.avatarMime || 'image/jpeg',
        } as any);
        payload = fd;
      } else {
        payload = fields;
      }

      const res = await updateProfile(payload);
      const data = res?.data ?? res;
      const nextUser = data?.user ?? data;
      await persistUser(nextUser);
      toast.success('Company Details Saved', 'Now complete transport details.');
      setStep(2);
      scrollRef.current?.scrollTo({y: 0, animated: false});
    } catch (e: any) {
      toast.error('Update Failed', e?.message ?? 'Could not save company details.');
    } finally {
      setSavingCompany(false);
    }
  };

  const submitTransport = async () => {
    const type = transportForm.transport_type;
    if (type === 'own') {
      if (!transportForm.transporter_name.trim()) {
        toast.warning('Missing Transporter', 'Please enter transporter name.');
        return;
      }
      if (!transportForm.transporter_phone.trim()) {
        toast.warning('Missing Phone', 'Please enter transporter phone.');
        return;
      }
    }

    setSavingTransport(true);
    try {
      const payload: any = { transport_type: type };
      if (type === 'own') {
        payload.transporter_name = transportForm.transporter_name.trim();
        payload.transporter_phone = transportForm.transporter_phone.trim();
        if (transportForm.transporter_gstin.trim()) {
          payload.transporter_gstin = transportForm.transporter_gstin.trim();
        }
        if (transportForm.transport_notes.trim()) {
          payload.transport_notes = transportForm.transport_notes.trim();
        }
      }
      const res = await updateProfileTransport(payload);
      const data = res?.data ?? res;
      let finalUser = data?.user ?? data;
      try {
        const fresh = await getProfile();
        const freshData = fresh?.data ?? fresh;
        finalUser = freshData?.user ?? finalUser;
      } catch {
        // ignore
      }
      await persistUser(finalUser);
      toast.success('Profile Completed', 'Welcome to Axnol.');
    } catch (e: any) {
      toast.error('Update Failed', e?.message ?? 'Could not save transport details.');
    } finally {
      setSavingTransport(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />
      <View pointerEvents="none" style={styles.blobBlue} />
      <View pointerEvents="none" style={styles.blobAmber} />
      <View pointerEvents="none" style={styles.blobSky} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top : 0}>
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={[
            styles.scroll,
            { paddingTop: insets.top + scale(56), paddingBottom: insets.bottom + scale(140) },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          contentInsetAdjustmentBehavior="never">
          <View style={[styles.header, { paddingTop: insets.top + scale(6) }]}>
            {step === 2 ? (
              <TouchableOpacity
                style={styles.backBtn}
                onPress={() => {
                  setStep(1);
                  scrollRef.current?.scrollTo({y: 0, animated: false});
                }}
                activeOpacity={0.75}>
                <ArrowLeft size={scale(20)} color="#1E293B" />
              </TouchableOpacity>
            ) : (
              <View style={styles.backBtnPlaceholder} />
            )}
            <Logo height={scale(36)} />
            <View style={styles.backBtnPlaceholder} />
          </View>

          <Image source={images.register_corner_bg} style={styles.cornerBg} resizeMode="contain" />

          <View style={styles.titleSection}>
            <Text style={styles.eyebrow}>ONE LAST STEP</Text>
            <Text style={styles.title}>Complete Your Profile</Text>
            <Text style={styles.subtitle}>
              Add your company and transport details so we can serve you better.
            </Text>
          </View>

          <View style={styles.stepperContainer}>
            <View style={styles.stepperTrack}>
              {STEPS.map((s, idx) => {
                const done = s.n < step;
                const active = s.n === step;
                return (
                  <React.Fragment key={s.n}>
                    {idx > 0 && <View style={[styles.stepLine, s.n <= step && styles.stepLineDone]} />}
                    <View style={styles.stepItem}>
                      <View style={[styles.stepCircle, active && styles.stepCircleActive, done && styles.stepCircleDone]}>
                        {done ? <Check size={scale(12)} color="#FFFFFF" strokeWidth={3} /> : <Text style={active ? styles.stepNumActive : styles.stepNum}>{s.n}</Text>}
                      </View>
                      <Text style={active || done ? styles.stepLabelActive : styles.stepLabel}>{s.label}</Text>
                    </View>
                  </React.Fragment>
                );
              })}
            </View>
          </View>

          <View style={styles.mainCard}>
            <LinearGradient
              colors={['rgba(255,255,255,0.55)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.glassSheen}
            />

            {step === 1 ? (
              <>
                <View style={styles.sectionHeaderRow}>
                  <View style={[styles.sectionBadge, styles.badgeBlue]}>
                    <Building2 size={scale(19)} color="#0284C7" strokeWidth={2.2} />
                  </View>
                  <View style={styles.sectionHeaderTexts}>
                    <Text style={styles.sectionHeaderTitle}>Company Details</Text>
                    <Text style={styles.sectionHeaderSubtitle}>Tell us about your business</Text>
                  </View>
                </View>

                <TouchableOpacity style={styles.avatarRow} onPress={pickImage} activeOpacity={0.8}>
                  {companyForm.avatar ? (
                    <Image source={{ uri: companyForm.avatar }} style={styles.avatar} />
                  ) : (
                    <View style={styles.avatarPlaceholder}>
                      <Camera size={scale(20)} color={colors.primary} />
                    </View>
                  )}
                  <View style={styles.avatarTextWrap}>
                    <Text style={styles.avatarTitle}>Profile Photo</Text>
                    <Text style={styles.avatarHint}>Optional · Tap to upload</Text>
                  </View>
                </TouchableOpacity>

                <Input variant="clean" required label="Full Name" placeholder="Enter your full name" value={companyForm.name} onChangeText={setCompanyField('name')} leftIcon={User} containerStyle={styles.fieldSpacing} />
                <Input variant="clean" required label="Mobile Number" placeholder="Enter mobile number" value={companyForm.phone} onChangeText={setCompanyField('phone')} keyboardType="phone-pad" maxLength={10} leftIcon={Phone} containerStyle={styles.fieldSpacing} />
                <Input variant="clean" required label="Company Name" placeholder="Enter company name" value={companyForm.company_name} onChangeText={setCompanyField('company_name')} leftIcon={Building2} containerStyle={styles.fieldSpacing} />
                {companyForm.country.trim().toLowerCase() !== 'india' ? (
                  <>
                <Input variant="clean" label="PAN / VAT No." placeholder="Enter PAN / VAT number" value={companyForm.pan_number} onChangeText={setCompanyField('pan_number')} autoCapitalize="characters" containerStyle={styles.fieldSpacing} />
                
                  <Input variant="clean" label="EXIM Code" placeholder="Enter EXIM code" value={companyForm.exim_code} onChangeText={setCompanyField('exim_code')} autoCapitalize="characters" containerStyle={styles.fieldSpacing} />
                  </>
                ) : null}

                <View style={styles.divider} />
                <View style={styles.sectionHeaderRow}>
                  <View style={[styles.sectionBadge, styles.badgeGreen]}>
                    <MapPin size={scale(19)} color="#16A34A" strokeWidth={2.2} />
                  </View>
                  <View style={styles.sectionHeaderTexts}>
                    <Text style={styles.sectionHeaderTitle}>Address</Text>
                    <Text style={styles.sectionHeaderSubtitle}>Where should we reach you</Text>
                  </View>
                </View>

                <Input variant="clean" label="Address" placeholder="Enter address" value={companyForm.address} onChangeText={setCompanyField('address')} multiline containerStyle={styles.fieldSpacing} />
                <View style={styles.row}>
                  <Input variant="clean" label="City" placeholder="City" value={companyForm.city} onChangeText={setCompanyField('city')} containerStyle={[styles.fieldSpacing, styles.half]} />
                  <Input variant="clean" label="State" placeholder="State" value={companyForm.state} onChangeText={setCompanyField('state')} containerStyle={[styles.fieldSpacing, styles.half]} />
                </View>
                <Input variant="clean" label="Country" placeholder="Enter country" value={companyForm.country} onChangeText={setCompanyField('country')} containerStyle={styles.fieldSpacing} />
                <Input variant="clean" label="Pincode" placeholder="Enter 6-digit pincode" value={companyForm.pincode} onChangeText={setCompanyField('pincode')} keyboardType="number-pad" maxLength={6} containerStyle={styles.fieldSpacing} />

                <Button title="Save & Continue" variant="outline" size="medium" onPress={submitCompany} loading={savingCompany} iconRight={<ArrowRight size={scale(18)} color={colors.primary} strokeWidth={2.2} />} textStyle={styles.primaryBtnText} />
              </>
            ) : (
              <>
                <View style={styles.sectionHeaderRow}>
                  <View style={[styles.sectionBadge, styles.badgeOrange]}>
                    <Truck size={scale(19)} color="#EA580C" strokeWidth={2.2} />
                  </View>
                  <View style={styles.sectionHeaderTexts}>
                    <Text style={styles.sectionHeaderTitle}>Transport Details</Text>
                    <Text style={styles.sectionHeaderSubtitle}>How should we ship your orders</Text>
                  </View>
                </View>

                <Text style={styles.fieldLabel}>Transport <Text style={styles.req}>*</Text></Text>
                <TouchableOpacity
                  style={styles.dropdownTrigger}
                  activeOpacity={0.85}
                  onPress={() => setTransportPickerOpen(v => !v)}>
                  <View style={styles.dropdownTriggerLeft}>
                    <Truck size={scale(18)} color={colors.primary} />
                    <Text style={styles.dropdownValue}>
                      {TRANSPORT_OPTIONS.find(o => o.value === transportForm.transport_type)?.label}
                    </Text>
                  </View>
                  <ChevronDown size={scale(18)} color="#64748B" />
                </TouchableOpacity>
                {transportPickerOpen ? (
                  <View style={styles.dropdownList}>
                    {TRANSPORT_OPTIONS.map(opt => {
                      const active = transportForm.transport_type === opt.value;
                      return (
                        <TouchableOpacity
                          key={opt.value}
                          style={[styles.dropdownOption, active && styles.dropdownOptionActive]}
                          activeOpacity={0.85}
                          onPress={() => {
                            setTransportField('transport_type')(opt.value);
                            setTransportPickerOpen(false);
                          }}>
                          <Text style={[styles.dropdownOptionLabel, active && styles.dropdownOptionLabelActive]}>
                            {opt.label}
                          </Text>
                          {active ? <Check size={scale(18)} color={colors.primary} /> : null}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ) : null}

                {transportForm.transport_type === 'own' ? (
                  <>
                    <Input variant="clean" required label="Transporter Name" placeholder="Enter transporter name" value={transportForm.transporter_name} onChangeText={setTransportField('transporter_name')} leftIcon={Truck} containerStyle={styles.fieldSpacing} />
                    <Input variant="clean" required label="Transporter Phone" placeholder="Enter transporter phone" value={transportForm.transporter_phone} onChangeText={setTransportField('transporter_phone')} keyboardType="phone-pad" leftIcon={Phone} containerStyle={styles.fieldSpacing} />
                    <Input variant="clean" label="Transporter GSTIN" placeholder="Enter GSTIN (optional)" value={transportForm.transporter_gstin} onChangeText={setTransportField('transporter_gstin')} autoCapitalize="characters" containerStyle={styles.fieldSpacing} />
                    <Input variant="clean" label="Transport Notes" placeholder="Notes (optional)" value={transportForm.transport_notes} onChangeText={setTransportField('transport_notes')} multiline containerStyle={styles.fieldSpacing} />
                  </>
                ) : (
                  // <View style={styles.axnolNote}>
                  //   <CheckCircle2 size={scale(18)} color={colors.success} />
                  //   <View style={styles.axnolNoteCopy}>
                  //     <Text style={styles.axnolNoteTitle}>Axnol will handle delivery</Text>
                  //     <Text style={styles.axnolNoteText}>You can change this later from your profile.</Text>
                  //   </View>
                  // </View>
                  <></>
                )}

                <View style={styles.footerRow}>
                  <TouchableOpacity
                    style={styles.backStepBtn}
                    onPress={() => {
                      setStep(1);
                      scrollRef.current?.scrollTo({y: 0, animated: false});
                    }}
                    disabled={savingTransport}>
                    <Text style={styles.backStepText}>Back</Text>
                  </TouchableOpacity>
                  <View style={styles.flexBtn}>
                    <Button title="Complete Profile" variant="outline" size="medium" onPress={submitTransport} loading={savingTransport} iconRight={<ArrowRight size={scale(18)} color={colors.primary} strokeWidth={2.2} />} textStyle={styles.primaryBtnText} />
                  </View>
                </View>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  flex: { flex: 1 },
  cornerBg: { position: 'absolute', top: 0, right: -spacing.lg, width: scale(230), height: scale(220), zIndex: 0 },
  header: {
    position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: spacing.lg, zIndex: 10,
  },
  backBtn: {
    width: scale(30), height: scale(30), borderRadius: scale(20), alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0',
  },
  backBtnPlaceholder: { width: scale(30), height: scale(30) },
  scroll: { flexGrow: 1, paddingHorizontal: spacing.lg },
  titleSection: { marginTop: scale(10), marginBottom: scale(16) },
  eyebrow: { fontSize: scale(11.5), fontWeight: '800', color: '#0284C7', letterSpacing: 1.5, marginBottom: scale(4) },
  title: { fontSize: scale(25), fontWeight: '700', color: '#0F172A', letterSpacing: -0.4, marginBottom: scale(4) },
  subtitle: { fontSize: scale(13), color: '#64748B', lineHeight: scale(18.5) },
  stepperContainer: { marginBottom: scale(20), paddingHorizontal: scale(4) },
  stepperTrack: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center' },
  stepItem: { alignItems: 'center', width: scale(110) },
  stepCircle: {
    width: scale(24), height: scale(24), borderRadius: scale(12), backgroundColor: '#E2E8F0',
    alignItems: 'center', justifyContent: 'center', marginBottom: scale(4),
  },
  stepCircleActive: { backgroundColor: '#063970' },
  stepCircleDone: { backgroundColor: '#063970' },
  stepNum: { fontSize: scale(11.5), fontWeight: '700', color: '#64748B' },
  stepNumActive: { fontSize: scale(11.5), fontWeight: '800', color: '#FFFFFF' },
  stepLabel: { fontSize: scale(10.5), fontWeight: '600', color: '#64748B', textAlign: 'center' },
  stepLabelActive: { fontSize: scale(11), fontWeight: '800', color: '#0F172A', textAlign: 'center' },
  stepLine: { width: scale(60), height: 1.5, backgroundColor: '#CBD5E1', marginTop: scale(11), marginHorizontal: scale(2) },
  stepLineDone: { backgroundColor: '#063970' },
  mainCard: {
    backgroundColor: 'rgba(255,255,255,0.55)', borderRadius: radius.xl, paddingVertical: scale(15),
    paddingHorizontal: scale(12), borderWidth: 1.2, borderColor: 'rgba(203,213,225,0.5)', marginBottom: scale(20),
  },
  glassSheen: { ...StyleSheet.absoluteFillObject, borderRadius: radius.xl },
  blobBlue: { position: 'absolute', top: scale(120), left: -scale(80), width: scale(240), height: scale(240), borderRadius: scale(120), backgroundColor: 'rgba(2,132,199,0.10)' },
  blobAmber: { position: 'absolute', top: scale(380), right: -scale(70), width: scale(220), height: scale(220), borderRadius: scale(110), backgroundColor: 'rgba(2,132,199,0.10)' },
  blobSky: { position: 'absolute', bottom: scale(40), left: -scale(60), width: scale(200), height: scale(200), borderRadius: scale(100), backgroundColor: 'rgba(57,184,253,0.10)' },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: scale(14), gap: scale(10) },
  sectionBadge: { width: scale(38), height: scale(38), borderRadius: scale(19), alignItems: 'center', justifyContent: 'center' },
  badgeBlue: { backgroundColor: '#EFF6FF' },
  badgeOrange: { backgroundColor: '#FFF7ED' },
  badgeGreen: { backgroundColor: '#F0FDF4' },
  sectionHeaderTexts: { justifyContent: 'center' },
  sectionHeaderTitle: { fontSize: scale(15), fontWeight: '800', color: '#0F172A', letterSpacing: -0.2 },
  sectionHeaderSubtitle: { fontSize: scale(11.5), color: '#64748B', marginTop: 1 },
  fieldSpacing: { marginBottom: scale(14) },
  avatarRow: { flexDirection: 'row', alignItems: 'center', marginBottom: scale(16) },
  avatar: { width: scale(58), height: scale(58), borderRadius: scale(29), backgroundColor: '#EEF4FA' },
  avatarPlaceholder: {
    width: scale(58), height: scale(58), borderRadius: scale(29), backgroundColor: '#EFF6FF',
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#BFDBFE', borderStyle: 'dashed',
  },
  avatarTextWrap: { marginLeft: spacing.md },
  avatarTitle: { fontSize: scale(13), fontWeight: '700', color: '#0F172A' },
  avatarHint: { fontSize: scale(11), color: '#64748B', marginTop: 2 },
  divider: { height: 1, backgroundColor: '#EDF2F7', marginVertical: scale(8) },
  row: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1 },
  primaryBtnText: { fontSize: scale(13.5), fontWeight: '700', letterSpacing: 0.2 },
  fieldLabel: { fontSize: scale(13), fontWeight: '600', color: '#1E293B', marginBottom: spacing.sm },
  req: { color: '#EF4444' },
  dropdownTrigger: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: spacing.md, paddingHorizontal: spacing.md, marginBottom: spacing.md,
    borderRadius: radius.md, borderWidth: 1.5, borderColor: '#E2E8F0', backgroundColor: '#F8FAFC',
  },
  dropdownTriggerLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 },
  dropdownValue: { fontSize: scale(13), color: '#0F172A', fontWeight: '700' },
  dropdownList: {
    borderRadius: radius.md, borderWidth: 1, borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF', marginBottom: spacing.lg, overflow: 'hidden',
  },
  dropdownOption: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: spacing.md, paddingHorizontal: spacing.md,
    borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  dropdownOptionActive: { backgroundColor: '#F0F7FF' },
  dropdownOptionLabel: { fontSize: scale(13), color: '#475569', fontWeight: '600' },
  dropdownOptionLabelActive: { color: colors.primary, fontWeight: '700' },
  axnolNote: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, backgroundColor: '#F0FDF4', padding: spacing.md, borderRadius: radius.md, marginBottom: spacing.lg, borderWidth: 1, borderColor: '#DCFCE7' },
  axnolNoteCopy: { flex: 1 },
  axnolNoteTitle: { fontSize: scale(12.5), fontWeight: '700', color: '#166534' },
  axnolNoteText: { fontSize: scale(11.5), color: '#4B7A5A', marginTop: 2 },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
  backStepBtn: { paddingVertical: spacing.md, paddingHorizontal: spacing.xxxl },
  backStepText: { color: '#0284C7', fontWeight: '700', fontSize: scale(13) },
  flexBtn: { flex: 1 },
});

export default CompleteProfileScreen;
