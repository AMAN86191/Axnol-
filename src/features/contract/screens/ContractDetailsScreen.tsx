import React, {useCallback, useState} from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {RouteProp, useFocusEffect, useNavigation, useRoute} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {CalendarDays, CheckCircle2, Clock, FileText, Percent, ShieldCheck, Target, XCircle} from 'lucide-react-native';
import CommonHeader from '../../../components/ui/CommonHeader';
import BrandFooter from '../../../components/ui/BrandFooter';
import Button from '../../../components/ui/Button';
import {toast} from '../../../components/ui/ToastProvider';
import {colors, fontSize, radius, scale, spacing} from '../../../theme';
import {useAppDispatch, useAppSelector} from '../../../redux/hooks';
import {fetchContractDetailSlice, respondContractSlice} from '../../../redux/ContractSlice';
import {getProfile} from '../../../api/AuthProvider';
import {setAuth} from '../../../redux/AuthSlice';
import {invalidateRequests} from '../../../api/requestCache';
import {MainStackParamList} from '../../../navigation/types';
import AsyncStorage from '@react-native-async-storage/async-storage';

type Route = RouteProp<MainStackParamList, 'ContractDetails'>;

const STATE_META: Record<string, {label: string; bg: string; text: string; dot: string}> = {
  sent: {label: 'Waiting for your answer', bg: '#FEF3C7', text: '#B45309', dot: '#F59E0B'},
  upcoming: {label: 'Accepted, starts later', bg: '#DBEAFE', text: '#1D4ED8', dot: '#3B82F6'},
  active: {label: 'Active', bg: '#DCFCE7', text: '#15803D', dot: '#22C55E'},
  achieved: {label: 'Target reached', bg: '#D1FAE5', text: '#047857', dot: '#10B981'},
  completed: {label: 'Completed', bg: '#E0E7FF', text: '#4338CA', dot: '#6366F1'},
  possible_breach: {label: 'Ended, target not reached', bg: '#FEE2E2', text: '#B91C1C', dot: '#EF4444'},
  breached: {label: 'Breached', bg: '#FEE2E2', text: '#B91C1C', dot: '#EF4444'},
  rejected: {label: 'Rejected', bg: '#F1F5F9', text: '#475569', dot: '#94A3B8'},
};
const getMeta = (state?: string) => STATE_META[String(state || '').toLowerCase()] || {label: state || 'Unknown', bg: '#F1F5F9', text: '#475569', dot: '#94A3B8'};
const fmtMoney = (v?: number) => `Rs. ${Number(v || 0).toLocaleString('en-IN', {maximumFractionDigits: 2})}`;
const fmtDate = (v?: string | null) => {
  if (!v) return '-';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString('en-IN', {day: '2-digit', month: 'short', year: 'numeric'});
};
const fmtDateTime = (v?: string | null) => {
  if (!v) return '-';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString('en-IN', {day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'});
};

const Row = ({label, value, valueColor}: {label: string; value: React.ReactNode; valueColor?: string}) => (
  <View style={styles.row}>
    <Text style={styles.rowLabel}>{label}</Text>
    <Text style={[styles.rowValue, valueColor ? {color: valueColor} : null]}>{value ?? '-'}</Text>
  </View>
);

export const ContractDetailsScreen: React.FC = () => {
  const route = useRoute<Route>();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const {contractDetail: contract, contractDetailLoading, respondLoading} = useAppSelector((s: any) => s.contract);
  const token = useAppSelector((s: any) => s.auth?.token);
  const contractId = route.params?.contractId;

  const [termsAccepted, setTermsAccepted] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [mode, setMode] = useState<'none' | 'reject'>('none');

  const load = useCallback((force = false) => {
    if (!contractId) return;
    if (force) {
      invalidateRequests(`/contracts/${contractId}`);
    }
    dispatch(fetchContractDetailSlice(contractId))
      .unwrap()
      .then(data => console.log('[ContractDetails] detail:', data))
      .catch(err => console.log('[ContractDetails] detail error:', err));
  }, [dispatch, contractId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = () => load(true);

  const openPdf = () => {
    if (!contract?.pdf_url) {
      toast.error('PDF unavailable', 'Contract PDF is not available.');
      return;
    }
    navigation.navigate('ContractPdf', {
      url: String(contract.pdf_url),
      title: contract.contract_number || `Contract #${contract?.id ?? ''}`,
    });
  };

  const refreshAfterAccept = async () => {
    try {
      const res = await getProfile();
      const user = res?.data?.user ?? res?.user ?? res?.data ?? res;
      console.log('[ContractDetails] profile after accept:', res);
      if (user) {
        await AsyncStorage.setItem('axnol_user', JSON.stringify(user));
        dispatch(setAuth({token, user}));
      }
    } catch (e) {
      console.log('[ContractDetails] profile refresh after accept failed:', e);
    }
    invalidateRequests('/products');
    invalidateRequests('/cart');
    invalidateRequests('/contracts');
  };

  const handleAccept = async () => {
    if (!contract) return;
    if (!termsAccepted) {
      toast.error('Terms required', 'Please accept the terms before accepting the contract.');
      return;
    }
    try {
      const res = await dispatch(respondContractSlice({
        contractId: contract.id,
        body: {response: 'accepted', terms_accepted: true},
      })).unwrap();
      console.log('[ContractDetails] accept response:', res);
      toast.success('Contract accepted', res?.message || 'You are now an Axnol dealer.');
      await refreshAfterAccept();
      load(true);
    } catch (e: any) {
      console.log('[ContractDetails] accept error:', e);
      toast.error('Could not accept', e?.message || 'Please try again.');
    }
  };

  const handleReject = async () => {
    if (!contract) return;
    const reason = rejectReason.trim();
    if (!reason) {
      toast.error('Reason required', 'Please enter a reason for rejection.');
      return;
    }
    try {
      const res = await dispatch(respondContractSlice({
        contractId: contract.id,
        body: {response: 'rejected', reason},
      })).unwrap();
      console.log('[ContractDetails] reject response:', res);
      toast.success('Contract rejected', res?.message || 'Your response was submitted.');
      setMode('none');
      setRejectReason('');
      load(true);
    } catch (e: any) {
      console.log('[ContractDetails] reject error:', e);
      toast.error('Could not reject', e?.message || 'Please try again.');
    }
  };

  if (contractDetailLoading && !contract) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <CommonHeader title="Contract Details" />
        <View style={styles.center}><ActivityIndicator color={colors.primary} /><Text style={styles.loadingText}>Loading contract...</Text></View>
      </View>
    );
  }

  if (!contract) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <CommonHeader title="Contract Details" />
        <View style={styles.center}><Text style={styles.emptyTitle}>Contract not found</Text><Text style={styles.emptyText}>Unable to load this contract.</Text></View>
      </View>
    );
  }

  const meta = getMeta(contract.state);
  const pct = Math.max(0, Math.min(100, Number(contract.progress_percent || 0)));
  const aboveRule = String(contract.above_target_rule || '');
  const aboveRuleLabel =
    aboveRule === 'same' ? 'Same discount continues'
      : aboveRule === 'percent' ? `Discount becomes ${contract.above_target_percent ?? '-'}%`
      : aboveRule === 'none' ? 'No discount after target'
      : aboveRule === 'approval' ? 'Needs Axnol approval after target'
      : aboveRule || '-';

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <CommonHeader title="Contract Details" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={contractDetailLoading} onRefresh={onRefresh} colors={[colors.primary]} tintColor={colors.primary} />}
        contentContainerStyle={[styles.content, {paddingBottom: insets.bottom + scale(30)}]}>

        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={{flex: 1}}>
              <Text style={styles.contractNo}>{contract.contract_number || `Contract #${contract.id}`}</Text>
              <Text style={styles.heroDates}>{fmtDate(contract.start_date)}  to  {fmtDate(contract.end_date)}</Text>
            </View>
            <View style={[styles.stateBadge, {backgroundColor: meta.bg}]}>
              <View style={[styles.stateDot, {backgroundColor: meta.dot}]} />
              <Text style={[styles.stateText, {color: meta.text}]}>{meta.label}</Text>
            </View>
          </View>

          <View style={styles.progressRow}>
            <Text style={styles.progressLabel}>Target progress</Text>
            <Text style={styles.progressPct}>{pct}%</Text>
          </View>
          <View style={styles.progressTrack}><View style={[styles.progressFill, {width: `${pct}%`}]} /></View>

          <View style={styles.amountGrid}>
            <View style={styles.amountBox}>
              <Text style={styles.amountLabel}>Target</Text>
              <Text style={styles.amountValue}>{fmtMoney(contract.target_amount)}</Text>
            </View>
            <View style={styles.amountBox}>
              <Text style={styles.amountLabel}>Achieved</Text>
              <Text style={[styles.amountValue, {color: '#15803D'}]}>{fmtMoney(contract.achieved_amount)}</Text>
            </View>
          </View>
          <View style={styles.amountGrid}>
            <View style={styles.amountBox}>
              <Text style={styles.amountLabel}>Remaining</Text>
              <Text style={[styles.amountValue, {color: '#B45309'}]}>{fmtMoney(contract.remaining_amount)}</Text>
            </View>
            <View style={styles.amountBox}>
              <Text style={styles.amountLabel}>Days left</Text>
              <Text style={styles.amountValue}>{Number(contract.days_left || 0)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Contract Terms</Text>
          <Row label="Discount" value={contract.discount_percent != null ? `${contract.discount_percent}%` : '-'} />
          <Row label="Commission" value={contract.commission_percent != null ? `${contract.commission_percent}%` : '-'} />
          <Row label="After target" value={aboveRuleLabel} />
          <Row label="Start date" value={fmtDate(contract.start_date)} />
          <Row label="End date" value={fmtDate(contract.end_date)} />
          {/* <Row label="Sent at" value={fmtDateTime(contract.sent_at)} />
          <Row label="Responded at" value={fmtDateTime(contract.responded_at)} /> */}
          {contract.reject_reason ? <Row label="Reject reason" value={contract.reject_reason} valueColor="#B91C1C" /> : null}
        </View>

        {contract.terms ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Terms & Conditions</Text>
            <Text style={styles.termsText}>{String(contract.terms)}</Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Contract PDF</Text>
          <Text style={styles.pdfHint}>Open the official contract PDF before responding.</Text>
          <TouchableOpacity style={styles.pdfBtn} activeOpacity={0.85} onPress={openPdf}>
            <FileText size={scale(18)} color={colors.primary} />
            <Text style={styles.pdfBtnText}>View Contract PDF</Text>
          </TouchableOpacity>
        </View>

        {contract.can_respond ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Your Response</Text>
            <Text style={styles.pdfHint}>Accepting makes you an Axnol dealer and updates your pricing.</Text>

            <TouchableOpacity style={styles.checkRow} activeOpacity={0.8} onPress={() => setTermsAccepted(v => !v)}>
              <View style={[styles.checkbox, termsAccepted && styles.checkboxChecked]}>
                {termsAccepted ? <CheckCircle2 size={scale(16)} color="#FFFFFF" /> : null}
              </View>
              <Text style={styles.checkLabel}>I have read and accept the contract terms</Text>
            </TouchableOpacity>

            <Button title={respondLoading ? 'Please wait...' : 'Accept Contract'} onPress={handleAccept} loading={respondLoading} disabled={respondLoading} style={{marginTop: spacing.md}} />

            <TouchableOpacity style={styles.rejectToggle} activeOpacity={0.8} onPress={() => setMode(m => (m === 'reject' ? 'none' : 'reject'))}>
              <XCircle size={scale(16)} color="#DC2626" />
              <Text style={styles.rejectToggleText}>{mode === 'reject' ? 'Cancel rejection' : 'Reject contract instead'}</Text>
            </TouchableOpacity>

            {mode === 'reject' ? (
              <View style={styles.rejectBox}>
                <Text style={styles.inputLabel}>Reason for rejection</Text>
                <TextInput
                  style={styles.reasonInput}
                  placeholder="Tell Axnol why you are rejecting this contract"
                  placeholderTextColor="#94A3B8"
                  value={rejectReason}
                  onChangeText={setRejectReason}
                  multiline
                />
                <Button title={respondLoading ? 'Submitting...' : 'Submit Rejection'} onPress={handleReject} loading={respondLoading} disabled={respondLoading} variant="outline" />
              </View>
            ) : null}
          </View>
        ) : null}

        {!contract.can_respond && contract.state === 'rejected' ? (
          <View style={styles.infoBanner}>
            <XCircle size={scale(18)} color="#B91C1C" />
            <Text style={styles.infoBannerText}>You rejected this contract.</Text>
          </View>
        ) : null}
        {!contract.can_respond && (contract.state === 'active' || contract.state === 'achieved' || contract.state === 'upcoming' || contract.state === 'completed') ? (
          <View style={[styles.infoBanner, {backgroundColor: '#F0FDF4', borderColor: '#BBF7D0'}]}>
            <ShieldCheck size={scale(18)} color="#15803D" />
            <Text style={[styles.infoBannerText, {color: '#166534'}]}>This contract has been accepted.</Text>
          </View>
        ) : null}

        <View style={styles.footerWrap}>
          <BrandFooter title={'Stronger partnerships,\nbuilt on trust'} />
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#F8FAFC'},
  content: {padding: spacing.lg, gap: spacing.md},
  footerWrap: {marginHorizontal: -spacing.lg},
  center: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl},
  loadingText: {marginTop: spacing.sm, color: '#64748B', fontSize: fontSize.sm},
  emptyTitle: {fontSize: fontSize.md, fontWeight: '800', color: '#0F172A'},
  emptyText: {fontSize: fontSize.sm, color: '#94A3B8', marginTop: scale(6), textAlign: 'center'},
  heroCard: {backgroundColor: '#FFFFFF', borderRadius: radius.xl, borderWidth: 1, borderColor: '#E8EEF4', padding: spacing.lg},
  heroTop: {flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm},
  contractNo: {fontSize: scale(15), fontWeight: '800', color: '#0F172A'},
  heroDates: {fontSize: scale(11), color: '#64748B', marginTop: scale(4)},
  stateBadge: {alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: scale(6), paddingHorizontal: scale(10), paddingVertical: scale(5), borderRadius: radius.pill},
  stateDot: {width: scale(6), height: scale(6), borderRadius: scale(3)},
  stateText: {fontSize: scale(10), fontWeight: '700'},
  progressRow: {flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.lg, marginBottom: scale(6)},
  progressLabel: {fontSize: scale(11), color: '#64748B', fontWeight: '600'},
  progressPct: {fontSize: scale(11), color: colors.primary, fontWeight: '800'},
  progressTrack: {height: scale(9), backgroundColor: '#E2E8F0', borderRadius: radius.pill, overflow: 'hidden'},
  progressFill: {height: '100%', backgroundColor: colors.primary, borderRadius: radius.pill},
  amountGrid: {flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md},
  amountBox: {flex: 1, backgroundColor: '#F8FAFC', borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: '#EEF2F6'},
  amountLabel: {fontSize: scale(10), color: '#94A3B8', fontWeight: '700', marginBottom: scale(4)},
  amountValue: {fontSize: scale(13), color: '#0F172A', fontWeight: '800'},
  card: {backgroundColor: '#FFFFFF', borderRadius: radius.xl, borderWidth: 1, borderColor: '#E8EEF4', padding: spacing.lg},
  sectionTitle: {fontSize: scale(13), fontWeight: '800', color: '#0F172A', marginBottom: spacing.md},
  row: {flexDirection: 'row', justifyContent: 'space-between', paddingVertical: scale(8), borderBottomWidth: 1, borderBottomColor: '#F1F5F9', gap: spacing.md},
  rowLabel: {fontSize: scale(11.5), color: '#64748B', fontWeight: '500'},
  rowValue: {fontSize: scale(11.5), color: '#0F172A', fontWeight: '700', flex: 1, textAlign: 'right'},
  termsText: {fontSize: scale(12), color: '#475569', lineHeight: scale(20)},
  pdfHint: {fontSize: scale(11.5), color: '#64748B', marginBottom: spacing.md, lineHeight: scale(18)},
  pdfBtn: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: scale(8), paddingVertical: spacing.md, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.primary, backgroundColor: '#F0F7FF'},
  pdfBtnText: {fontSize: scale(13), fontWeight: '700', color: colors.primary},
  checkRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
  checkbox: {width: scale(24), height: scale(24), borderRadius: scale(6), borderWidth: 2, borderColor: '#CBD5E1', backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center'},
  checkboxChecked: {backgroundColor: colors.primary, borderColor: colors.primary},
  checkLabel: {flex: 1, fontSize: scale(12), color: '#334155', fontWeight: '600', lineHeight: scale(18)},
  rejectToggle: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: scale(8), marginTop: spacing.lg, paddingVertical: scale(6)},
  rejectToggleText: {fontSize: scale(12), color: '#DC2626', fontWeight: '700'},
  rejectBox: {marginTop: spacing.sm},
  inputLabel: {fontSize: scale(12), color: '#334155', fontWeight: '600', marginBottom: scale(8)},
  reasonInput: {minHeight: scale(90), borderWidth: 1, borderColor: '#E2E8F0', borderRadius: radius.md, padding: spacing.md, fontSize: scale(12), color: '#0F172A', textAlignVertical: 'top', backgroundColor: '#F8FAFC', marginBottom: spacing.md},
  infoBanner: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', padding: spacing.md, borderRadius: radius.md},
  infoBannerText: {fontSize: scale(12), color: '#B91C1C', fontWeight: '600', flex: 1},
});

export default ContractDetailsScreen;
