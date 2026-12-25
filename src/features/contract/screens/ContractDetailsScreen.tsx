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
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  FileSignature,
  FileText,
  Percent,
  ShieldCheck,
  Target,
  XCircle,
} from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import CommonHeader from '../../../components/ui/CommonHeader';
import BrandFooter from '../../../components/ui/BrandFooter';
import Button from '../../../components/ui/Button';
import {toast} from '../../../components/ui/ToastProvider';
import {colors, fontSize, radius, scale, shadows, spacing} from '../../../theme';
import {useAppDispatch, useAppSelector} from '../../../redux/hooks';
import {fetchContractDetailSlice, respondContractSlice} from '../../../redux/ContractSlice';
import {getProfile} from '../../../api/AuthProvider';
import {setAuth} from '../../../redux/AuthSlice';
import {invalidateRequests} from '../../../api/requestCache';
import {MainStackParamList} from '../../../navigation/types';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {fmtDate, fmtMoney, getAfterTargetLabel, getContractMeta} from '../contractUtils';

type Route = RouteProp<MainStackParamList, 'ContractDetails'>;

const TermRow = ({
  icon: Icon,
  label,
  value,
  valueColor,
}: {
  icon: React.ComponentType<{size: number; color: string; strokeWidth?: number}>;
  label: string;
  value: React.ReactNode;
  valueColor?: string;
}) => (
  <View style={styles.termRow}>
    <View style={styles.termLabel}>
      <Icon size={scale(14)} color={colors.textMuted} strokeWidth={2} />
      <Text style={styles.termLabelText}>{label}</Text>
    </View>
    <Text style={[styles.termValue, valueColor ? {color: valueColor} : null]}>
      {value ?? '-'}
    </Text>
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
      .catch(() => undefined);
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
      toast.success('Contract accepted', res?.message || 'You are now an Axnol dealer.');
      await refreshAfterAccept();
      load(true);
    } catch (e: any) {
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
      toast.success('Contract rejected', res?.message || 'Your response was submitted.');
      setMode('none');
      setRejectReason('');
      load(true);
    } catch (e: any) {
      toast.error('Could not reject', e?.message || 'Please try again.');
    }
  };

  if (contractDetailLoading && !contract) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <CommonHeader title="Contract Details" />
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.loadingText}>Loading contract...</Text>
        </View>
      </View>
    );
  }

  if (!contract) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <CommonHeader title="Contract Details" />
        <View style={styles.center}>
          <View style={styles.stateIcon}>
            <FileSignature size={scale(30)} color={colors.primary} strokeWidth={1.8} />
          </View>
          <Text style={styles.stateTitle}>Contract not found</Text>
          <Text style={styles.stateText}>Unable to load this contract. Please try again.</Text>
          <TouchableOpacity style={styles.retryBtn} activeOpacity={0.85} onPress={() => load(true)}>
            <Text style={styles.retryText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const meta = getContractMeta(contract.state);
  const pct = Math.max(0, Math.min(100, Number(contract.progress_percent || 0)));
  const daysLeft = Number(contract.days_left || 0);
  const isAccepted =
    contract.state === 'active' ||
    contract.state === 'achieved' ||
    contract.state === 'upcoming' ||
    contract.state === 'completed';

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <CommonHeader title="Contract Details" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={contractDetailLoading}
            onRefresh={onRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={[
          styles.content,
          {paddingBottom: insets.bottom + scale(30)},
        ]}>

        <LinearGradient
          colors={[colors.primary, colors.primaryDark]}
          start={{x: 0, y: 0}}
          end={{x: 1, y: 1}}
          style={styles.hero}>
          <View style={styles.heroDecorOne} />
          <View style={styles.heroDecorTwo} />

          <View style={styles.heroTop}>
            <View style={styles.heroIdentity}>
              <View style={styles.heroIcon}>
                <FileSignature size={scale(20)} color="#FFFFFF" strokeWidth={2} />
              </View>
              <View style={styles.flex1}>
                <Text style={styles.heroEyebrow}>DEALER CONTRACT</Text>
                <Text style={styles.contractNo} numberOfLines={1}>
                  {contract.contract_number || `Contract #${contract.id}`}
                </Text>
              </View>
            </View>
            <View style={[styles.stateBadge, {backgroundColor: meta.bg}]}>
              <View style={[styles.stateDot, {backgroundColor: meta.dot}]} />
              <Text style={[styles.badgeText, {color: meta.text}]}>
                {meta.shortLabel}
              </Text>
            </View>
          </View>

          <View style={styles.heroDates}>
            <CalendarDays size={scale(11)} color="rgba(255,255,255,0.8)" strokeWidth={2.2} />
            <Text style={styles.heroDatesText}>
              {fmtDate(contract.start_date)}  to  {fmtDate(contract.end_date)}
            </Text>
          </View>

          <View style={styles.heroDivider} />

          <View style={styles.progressRow}>
            <Text style={styles.progressLabel}>Target progress</Text>
            <Text style={styles.progressPct}>{pct}%</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, {width: `${pct}%`}]} />
          </View>

          <View style={styles.heroBottom}>
            <View>
              <Text style={styles.heroTotalLabel}>Target Amount</Text>
              <Text style={styles.heroTotal}>{fmtMoney(contract.target_amount)}</Text>
            </View>
            <View style={styles.heroDaysPill}>
              <Clock size={scale(11)} color="#FFFFFF" strokeWidth={2.2} />
              <Text style={styles.heroDaysText}>
                {daysLeft > 0 ? `${daysLeft} days left` : daysLeft === 0 ? 'Ends today' : 'Ended'}
              </Text>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Performance</Text>
          <View style={styles.metricRow}>
            <View style={styles.metricCard}>
              <View style={[styles.metricIcon, {backgroundColor: colors.successLight}]}>
                <CheckCircle2 size={scale(15)} color={colors.approved} strokeWidth={2.2} />
              </View>
              <Text style={styles.metricLabel}>Achieved</Text>
              <Text style={[styles.metricValue, {color: colors.approved}]}>
                {fmtMoney(contract.achieved_amount)}
              </Text>
            </View>
            <View style={styles.metricCard}>
              <View style={[styles.metricIcon, {backgroundColor: colors.warningLight}]}>
                <Target size={scale(15)} color={colors.warning} strokeWidth={2.2} />
              </View>
              <Text style={styles.metricLabel}>Remaining</Text>
              <Text style={[styles.metricValue, {color: colors.warning}]}>
                {fmtMoney(contract.remaining_amount)}
              </Text>
            </View>
            <View style={styles.metricCard}>
              <View style={[styles.metricIcon, {backgroundColor: colors.primaryLight}]}>
                <Clock size={scale(15)} color={colors.primary} strokeWidth={2.2} />
              </View>
              <Text style={styles.metricLabel}>Days left</Text>
              <Text style={[styles.metricValue, {color: colors.primary}]}>{daysLeft}</Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Contract Terms</Text>
          <View style={styles.panel}>
            <TermRow
              icon={Percent}
              label="Discount"
              value={contract.discount_percent != null ? `${contract.discount_percent}%` : '-'}
              valueColor={colors.primary}
            />
            <TermRow
              icon={ArrowUpRight}
              label="After target"
              value={getAfterTargetLabel(contract)}
            />
            <TermRow icon={CalendarDays} label="Start date" value={fmtDate(contract.start_date)} />
            <TermRow icon={CalendarDays} label="End date" value={fmtDate(contract.end_date)} />
            {contract.reject_reason ? (
              <TermRow
                icon={XCircle}
                label="Reject reason"
                value={contract.reject_reason}
                valueColor={colors.danger}
              />
            ) : null}
          </View>
        </View>

        {contract.terms ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Terms & Conditions</Text>
            <View style={styles.panel}>
              <View style={styles.panelHeader}>
                <View style={styles.panelIcon}>
                  <FileText size={scale(17)} color={colors.primary} strokeWidth={2.1} />
                </View>
                <Text style={styles.panelHeaderTitle}>Agreement details</Text>
              </View>
              <Text style={styles.termsText}>{String(contract.terms)}</Text>
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Contract Document</Text>
          <View style={styles.panel}>
            <View style={styles.documentRow}>
              <View style={styles.documentIcon}>
                <FileText size={scale(21)} color={colors.primary} strokeWidth={1.9} />
              </View>
              <View style={styles.flex1}>
                <Text style={styles.documentTitle}>Official Contract PDF</Text>
                <Text style={styles.documentSub}>
                  Review the agreement before responding.
                </Text>
              </View>
            </View>
            <Button
              title="View Contract PDF"
              variant="navy"
              onPress={openPdf}
              iconRight={<FileText color="#FFFFFF" size={scale(16)} />}
              style={styles.pdfBtn}
            />
          </View>
        </View>

        {contract.can_respond ? (
          <View style={styles.section}>
            <View style={styles.actionHeader}>
              <View style={styles.actionHeaderIcon}>
                <FileSignature size={scale(21)} color="#FFFFFF" strokeWidth={2.1} />
              </View>
              <View style={styles.flex1}>
                <Text style={styles.actionHeaderTitle}>Your Response</Text>
                <Text style={styles.actionHeaderSub}>
                  Review the contract and submit your decision
                </Text>
              </View>
              <View style={styles.actionRequiredPill}>
                <Text style={styles.actionRequiredText}>ACTION REQUIRED</Text>
              </View>
            </View>

            <View style={styles.panel}>
              <Text style={styles.responseHint}>
                Accepting makes you an Axnol dealer and updates your pricing.
              </Text>

              <TouchableOpacity
                style={styles.checkRow}
                activeOpacity={0.8}
                onPress={() => setTermsAccepted(v => !v)}>
                <View style={[styles.checkbox, termsAccepted && styles.checkboxChecked]}>
                  {termsAccepted ? <Check size={scale(15)} color="#FFFFFF" strokeWidth={3} /> : null}
                </View>
                <Text style={styles.checkLabel}>I have read and accept the contract terms</Text>
              </TouchableOpacity>

              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.acceptBtn, respondLoading && styles.actionBtnDisabled]}
                  activeOpacity={0.85}
                  disabled={respondLoading}
                  onPress={handleAccept}>
                  <Check size={scale(16)} color="#FFFFFF" strokeWidth={2.8} />
                  <Text style={styles.actionBtnText}>
                    {respondLoading && mode === 'none' ? 'Submitting...' : 'Accept Contract'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.actionBtn,
                    styles.rejectBtn,
                    mode === 'reject' && styles.rejectBtnActive,
                    respondLoading && styles.actionBtnDisabled,
                  ]}
                  activeOpacity={0.85}
                  disabled={respondLoading}
                  onPress={() => setMode(m => (m === 'reject' ? 'none' : 'reject'))}>
                  <XCircle size={scale(16)} color={mode === 'reject' ? '#FFFFFF' : colors.danger} strokeWidth={2.4} />
                  <Text style={[styles.actionBtnText, mode !== 'reject' && styles.rejectBtnText]}>
                    {mode === 'reject' ? 'Cancel' : 'Reject'}
                  </Text>
                </TouchableOpacity>
              </View>

              {mode === 'reject' ? (
                <View style={styles.rejectBox}>
                  <Text style={styles.inputLabel}>Reason for rejection</Text>
                  <TextInput
                    style={styles.reasonInput}
                    placeholder="Tell Axnol why you are rejecting this contract"
                    placeholderTextColor={colors.textMuted}
                    value={rejectReason}
                    onChangeText={setRejectReason}
                    multiline
                  />
                  <Button
                    title={respondLoading ? 'Submitting...' : 'Submit Rejection'}
                    onPress={handleReject}
                    loading={respondLoading}
                    disabled={respondLoading}
                    variant="danger"
                  />
                </View>
              ) : null}
            </View>
          </View>
        ) : null}

        {!contract.can_respond && contract.state === 'rejected' ? (
          <View style={[styles.infoBanner, styles.infoBannerDanger]}>
            <View style={[styles.infoIcon, styles.infoIconDanger]}>
              <XCircle size={scale(17)} color={colors.danger} strokeWidth={2.3} />
            </View>
            <View style={styles.flex1}>
              <Text style={[styles.infoBannerTitle, styles.infoTextDanger]}>
                Contract rejected
              </Text>
              <Text style={[styles.infoBannerSub, styles.infoTextDanger]}>
                You rejected this contract.
              </Text>
            </View>
          </View>
        ) : null}

        {!contract.can_respond && isAccepted ? (
          <View style={[styles.infoBanner, styles.infoBannerSuccess]}>
            <View style={[styles.infoIcon, styles.infoIconSuccess]}>
              <ShieldCheck size={scale(17)} color={colors.approved} strokeWidth={2.3} />
            </View>
            <View style={styles.flex1}>
              <Text style={[styles.infoBannerTitle, styles.infoTextSuccess]}>
                Contract accepted
              </Text>
              <Text style={[styles.infoBannerSub, styles.infoTextSuccess]}>
                This contract is active on your account.
              </Text>
            </View>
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
  content: {paddingHorizontal: spacing.lg, paddingTop: spacing.lg},
  center: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl},
  loadingText: {marginTop: spacing.md, color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600'},
  stateIcon: {
    width: scale(72),
    height: scale(72),
    borderRadius: scale(36),
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  stateTitle: {fontSize: fontSize.lg, fontWeight: '800', color: colors.text},
  stateText: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    marginTop: scale(6),
    textAlign: 'center',
    lineHeight: scale(19),
  },
  retryBtn: {
    height: scale(38),
    marginTop: spacing.lg,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {fontSize: fontSize.sm, fontWeight: '700', color: '#FFFFFF'},

  hero: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    overflow: 'hidden',
    ...shadows.medium,
  },
  heroDecorOne: {
    position: 'absolute',
    top: -scale(55),
    right: -scale(35),
    width: scale(160),
    height: scale(160),
    borderRadius: scale(80),
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  heroDecorTwo: {
    position: 'absolute',
    bottom: -scale(70),
    left: -scale(40),
    width: scale(150),
    height: scale(150),
    borderRadius: scale(75),
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  heroTop: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm},
  heroIdentity: {flexDirection: 'row', alignItems: 'center', flex: 1, gap: spacing.md},
  heroIcon: {
    width: scale(40),
    height: scale(40),
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroEyebrow: {
    fontSize: scale(8.5),
    fontWeight: '800',
    letterSpacing: scale(1.2),
    color: 'rgba(255,255,255,0.68)',
  },
  contractNo: {
    fontSize: scale(15.5),
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
    marginTop: scale(2),
  },
  stateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(5),
    paddingHorizontal: scale(9),
    paddingVertical: scale(5),
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  stateDot: {width: scale(5), height: scale(5), borderRadius: scale(3)},
  badgeText: {fontSize: scale(9.5), fontWeight: '800'},
  heroDates: {flexDirection: 'row', alignItems: 'center', gap: scale(6), marginTop: spacing.md},
  heroDatesText: {
    fontSize: scale(10.5),
    fontWeight: '600',
    color: 'rgba(255,255,255,0.82)',
  },
  heroDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginVertical: spacing.md,
  },
  progressRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: scale(7)},
  progressLabel: {fontSize: scale(11), fontWeight: '600', color: 'rgba(255,255,255,0.78)'},
  progressPct: {fontSize: scale(13), fontWeight: '800', color: '#FFFFFF'},
  progressTrack: {
    height: scale(8),
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  progressFill: {height: '100%', backgroundColor: '#FFFFFF', borderRadius: radius.pill},
  heroBottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  heroTotalLabel: {fontSize: scale(10.5), fontWeight: '600', color: 'rgba(255,255,255,0.72)'},
  heroTotal: {
    fontSize: scale(20),
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.4,
    marginTop: scale(2),
  },
  heroDaysPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
    paddingHorizontal: scale(10),
    paddingVertical: scale(6),
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  heroDaysText: {fontSize: scale(10.5), fontWeight: '700', color: '#FFFFFF'},

  section: {marginTop: spacing.xl},
  sectionTitle: {
    fontSize: scale(11),
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.textMuted,
    marginBottom: spacing.sm,
    marginLeft: scale(2),
  },
  panel: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...shadows.small,
  },
  metricRow: {flexDirection: 'row', gap: spacing.sm},
  metricCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: radius.lg,
    padding: spacing.md,
    ...shadows.small,
  },
  metricIcon: {
    width: scale(30),
    height: scale(30),
    borderRadius: scale(10),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  metricLabel: {
    fontSize: scale(9.5),
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  metricValue: {
    fontSize: scale(11),
    fontWeight: '800',
    letterSpacing: -0.2,
    marginTop: scale(4),
  },
  termRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: scale(10),
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    gap: spacing.md,
  },
  termLabel: {flexDirection: 'row', alignItems: 'center', gap: scale(8), flex: 1},
  termLabelText: {fontSize: scale(11.5), fontWeight: '600', color: colors.textSecondary},
  termValue: {
    fontSize: scale(11.5),
    fontWeight: '700',
    color: colors.text,
    flex: 1,
    textAlign: 'right',
    lineHeight: scale(17),
  },
  panelHeader: {flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md},
  panelIcon: {
    width: scale(34),
    height: scale(34),
    borderRadius: scale(11),
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelHeaderTitle: {fontSize: scale(12.5), fontWeight: '800', color: colors.text},
  termsText: {
    fontSize: scale(12),
    lineHeight: scale(20),
    color: colors.textSecondary,
  },
  documentRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
  documentIcon: {
    width: scale(48),
    height: scale(48),
    borderRadius: radius.md,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  documentTitle: {fontSize: scale(13), fontWeight: '800', color: colors.text},
  documentSub: {fontSize: scale(10.5), color: colors.textMuted, marginTop: scale(3)},
  pdfBtn: {marginTop: spacing.md},
  actionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.primaryDark,
    marginBottom: scale(10),
    gap: spacing.md,
    ...shadows.small,
  },
  actionHeaderIcon: {
    width: scale(40),
    height: scale(40),
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionHeaderTitle: {fontSize: scale(13.5), fontWeight: '800', color: '#FFFFFF'},
  actionHeaderSub: {
    fontSize: scale(10),
    color: 'rgba(255,255,255,0.78)',
    marginTop: scale(2),
  },
  actionRequiredPill: {
    paddingHorizontal: scale(8),
    paddingVertical: scale(4),
    borderRadius: radius.pill,
    backgroundColor: colors.warningLight,
  },
  actionRequiredText: {
    fontSize: scale(8),
    fontWeight: '800',
    color: '#B45309',
    letterSpacing: 0.4,
  },
  responseHint: {
    fontSize: scale(11.5),
    color: colors.textSecondary,
    lineHeight: scale(18),
    marginBottom: spacing.md,
  },
  checkRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
  checkbox: {
    width: scale(24),
    height: scale(24),
    borderRadius: scale(7),
    borderWidth: 2,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {backgroundColor: colors.approved, borderColor: colors.approved},
  checkLabel: {flex: 1, fontSize: scale(12), color: colors.text, fontWeight: '600', lineHeight: scale(18)},
  actionRow: {flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md},
  actionBtn: {
    flex: 1,
    height: scale(46),
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(7),
  },
  acceptBtn: {backgroundColor: colors.approved},
  rejectBtn: {
    backgroundColor: colors.dangerLight,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  rejectBtnActive: {backgroundColor: colors.danger, borderColor: colors.danger},
  rejectBtnText: {color: colors.danger},
  actionBtnDisabled: {opacity: 0.55},
  actionBtnText: {color: '#FFFFFF', fontSize: scale(12), fontWeight: '800'},
  rejectBox: {marginTop: spacing.md, gap: spacing.sm},
  inputLabel: {fontSize: scale(11.5), color: colors.text, fontWeight: '700'},
  reasonInput: {
    minHeight: scale(90),
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    fontSize: scale(12),
    color: colors.text,
    textAlignVertical: 'top',
    backgroundColor: colors.background,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    padding: spacing.md,
    borderRadius: radius.lg,
    marginTop: spacing.xl,
  },
  infoIcon: {
    width: scale(36),
    height: scale(36),
    borderRadius: scale(18),
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBannerTitle: {fontSize: scale(12), fontWeight: '800'},
  infoBannerSub: {fontSize: scale(10.5), fontWeight: '600', marginTop: scale(2)},
  infoBannerDanger: {backgroundColor: colors.dangerLight, borderColor: '#FECACA'},
  infoBannerSuccess: {backgroundColor: colors.successLight, borderColor: '#BBF7D0'},
  infoIconDanger: {backgroundColor: '#FEE2E2'},
  infoIconSuccess: {backgroundColor: '#D1FAE5'},
  infoTextDanger: {color: '#B91C1C'},
  infoTextSuccess: {color: '#166534'},
  flex1: {flex: 1},
  footerWrap: {marginTop: spacing.xxl, marginBottom: -spacing.lg},
});

export default ContractDetailsScreen;
