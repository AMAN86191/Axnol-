import React, {useState} from 'react';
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
import {useNavigation} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ArrowLeft, Lock, ShieldCheck} from 'lucide-react-native';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import Logo from '../../components/ui/Logo';
import {toast} from '../../components/ui/ToastProvider';
import images from '../../assets/images';
import {colors, radius, scale, spacing} from '../../theme';
import {useAppDispatch} from '../../redux/hooks';
import {changePasswordSlice} from '../../redux/AuthSlice';

export const ChangePasswordScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    password: '',
    password_confirmation: '',
  });

  const setPasswordField = (key: keyof typeof passwordForm) => (value: string) =>
    setPasswordForm(prev => ({...prev, [key]: value}));

  const onUpdatePassword = async () => {
    if (!passwordForm.current_password) {
      toast.warning('Current Password', 'Please enter your current password.');
      return;
    }
    if (passwordForm.password.length < 8) {
      toast.warning('Weak Password', 'New password must be at least 8 characters long.');
      return;
    }
    if (passwordForm.password !== passwordForm.password_confirmation) {
      toast.warning('Password Mismatch', 'New password and confirmation do not match.');
      return;
    }
    if (passwordForm.password === passwordForm.current_password) {
      toast.warning('Same Password', 'New password must be different from the current password.');
      return;
    }
    setUpdatingPassword(true);
    try {
      await dispatch(changePasswordSlice(passwordForm)).unwrap();
      setPasswordForm({current_password: '', password: '', password_confirmation: ''});
      toast.success('Password Updated', 'Your password has been changed successfully.');
      navigation.goBack();
    } catch (e: any) {
      toast.error('Update Failed', e?.message ?? 'Could not update your password. Please try again.');
    } finally {
      setUpdatingPassword(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />
      <View pointerEvents="none" style={styles.blobBlue} />
      <View pointerEvents="none" style={styles.blobAmber} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.scroll, {paddingTop: insets.top + scale(56), paddingBottom: insets.bottom + scale(32)}]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          <View style={[styles.header, {paddingTop: insets.top + scale(6)}]}>
            <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} activeOpacity={0.75}>
              <ArrowLeft size={scale(20)} color="#1E293B" />
            </TouchableOpacity>
            <Logo height={scale(36)} />
            <View style={styles.backBtnPlaceholder} />
          </View>

          <Image source={images.register_corner_bg} style={styles.cornerBg} resizeMode="contain" />

          <View style={styles.titleSection}>
            <Text style={styles.eyebrow}>ACCOUNT SECURITY</Text>
            <Text style={styles.title}>Change Password</Text>
            <Text style={styles.subtitle}>Update your login password to keep your account secure.</Text>
          </View>

          <View style={styles.mainCard}>
            <LinearGradient
              colors={['rgba(255,255,255,0.55)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 1}}
              style={styles.glassSheen}
            />

            <View style={styles.sectionHeaderRow}>
              <View style={[styles.sectionBadge, styles.badgePurple]}>
                <Lock size={scale(19)} color="#7C3AED" strokeWidth={2.2} />
              </View>
              <View style={styles.sectionHeaderTexts}>
                <Text style={styles.sectionHeaderTitle}>Update Password</Text>
                <Text style={styles.sectionHeaderSubtitle}>Choose a strong, unique password</Text>
              </View>
            </View>

            <Input variant="clean" required label="Current Password" placeholder="Enter current password" value={passwordForm.current_password} onChangeText={setPasswordField('current_password')} secureTextEntry leftIcon={Lock} containerStyle={styles.fieldSpacing} />
            <Input variant="clean" required label="New Password" placeholder="Enter new password" value={passwordForm.password} onChangeText={setPasswordField('password')} secureTextEntry leftIcon={Lock} helperText="Use at least 8 characters" containerStyle={styles.fieldSpacing} />
            <Input variant="clean" required label="Confirm New Password" placeholder="Re-enter new password" value={passwordForm.password_confirmation} onChangeText={setPasswordField('password_confirmation')} secureTextEntry leftIcon={ShieldCheck} containerStyle={styles.fieldSpacing} />

            <Button title="Update Password" variant="outline" size="medium" onPress={onUpdatePassword} loading={updatingPassword} iconRight={<Lock size={scale(17)} color={colors.primary} strokeWidth={2.2} />} textStyle={styles.saveBtnText} />

            <View style={styles.secureRow}>
              <ShieldCheck size={scale(14)} color="#16A34A" />
              <Text style={styles.secureText}>Your password is encrypted and secure</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#F8FAFC'},
  flex: {flex: 1},
  cornerBg: {position: 'absolute', top: 0, right: -spacing.lg, width: scale(230), height: scale(220), zIndex: 0},
  header: {position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, zIndex: 10},
  backBtn: {width: scale(30), height: scale(30), borderRadius: scale(20), alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0'},
  backBtnPlaceholder: {width: scale(30), height: scale(30)},
  scroll: {flexGrow: 1, paddingHorizontal: spacing.lg},
  titleSection: {marginTop: scale(10), marginBottom: scale(16)},
  eyebrow: {fontSize: scale(11.5), fontWeight: '800', color: '#0284C7', letterSpacing: 1.5, marginBottom: scale(4)},
  title: {fontSize: scale(25), fontWeight: '700', color: '#0F172A', letterSpacing: -0.4, marginBottom: scale(4)},
  subtitle: {fontSize: scale(13), color: '#64748B', lineHeight: scale(18.5)},
  mainCard: {backgroundColor: 'rgba(255,255,255,0.55)', borderRadius: radius.xl, paddingVertical: scale(15), paddingHorizontal: scale(12), borderWidth: 1.2, borderColor: 'rgba(203,213,225,0.5)', marginBottom: scale(20)},
  glassSheen: {...StyleSheet.absoluteFillObject, borderRadius: radius.xl},
  blobBlue: {position: 'absolute', top: scale(120), left: -scale(80), width: scale(240), height: scale(240), borderRadius: scale(120), backgroundColor: 'rgba(2,132,199,0.10)'},
  blobAmber: {position: 'absolute', top: scale(380), right: -scale(70), width: scale(220), height: scale(220), borderRadius: scale(110), backgroundColor: 'rgba(124,58,237,0.08)'},
  sectionHeaderRow: {flexDirection: 'row', alignItems: 'center', marginBottom: scale(14), gap: scale(10)},
  sectionBadge: {width: scale(38), height: scale(38), borderRadius: scale(19), alignItems: 'center', justifyContent: 'center'},
  badgePurple: {backgroundColor: '#F5F3FF'},
  sectionHeaderTexts: {justifyContent: 'center'},
  sectionHeaderTitle: {fontSize: scale(15), fontWeight: '800', color: '#0F172A', letterSpacing: -0.2},
  sectionHeaderSubtitle: {fontSize: scale(11.5), color: '#64748B', marginTop: 1},
  fieldSpacing: {marginBottom: scale(14)},
  saveBtnText: {fontSize: scale(13.5), fontWeight: '700', letterSpacing: 0.2},
  secureRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, marginTop: spacing.lg},
  secureText: {fontSize: scale(11.5), color: '#64748B'},
});

export default ChangePasswordScreen;
