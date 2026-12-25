import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, MapPin, Pencil, Phone, Plus, Trash2 } from 'lucide-react-native';
import CommonHeader from '../../components/ui/CommonHeader';
import EmptyState from '../../components/ui/EmptyState';
import Button from '../../components/ui/Button';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { toast } from '../../components/ui/ToastProvider';
import { deleteAddress, DeliveryAddress, getAddresses } from '../../api/AddressProvider';
import { colors, radius, scale, shadows, spacing } from '../../theme';
import BrandFooter from '../../components/ui/BrandFooter';

const AddressesScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const [addresses, setAddresses] = useState<DeliveryAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [removing, setRemoving] = useState<DeliveryAddress | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async (refresh = false) => {
    refresh ? setRefreshing(true) : setLoading(true);
    try {
      setAddresses(await getAddresses());
    } catch (error: any) {
      toast.error('Could not load addresses', error?.message ?? 'Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const confirmDelete = async () => {
    if (!removing) return;
    setDeleting(true);
    try {
      await deleteAddress(removing.id);
      setAddresses(current => current.filter(item => item.id !== removing.id));
      toast.success('Address removed', 'The delivery address has been removed.');
      setRemoving(null);
    } catch (error: any) {
      toast.error('Could not remove address', error?.message ?? 'Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <View style={styles.container}>
      <CommonHeader title="Saved Addresses" />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + scale(30) },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => load(true)}
            tintColor={colors.primary}
          />
        }>
        <LinearGradient
          colors={[colors.primary, colors.primaryDark]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}>
          <View style={styles.heroIcon}>
            <MapPin size={scale(22)} color="#FFFFFF" strokeWidth={2.1} />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.heroTitle}>Delivery addresses</Text>
            <Text style={styles.heroSubtitle}>
              Manage the places where we deliver your orders.
            </Text>
          </View>
          {!loading && addresses.length > 0 ? (
            <View style={styles.heroCountPill}>
              <Text style={styles.heroCountText}>{addresses.length}</Text>
            </View>
          ) : null}
        </LinearGradient>

        <Button
          title="Add new address"
          onPress={() => navigation.navigate('AddressForm', {})}
          iconLeft={<Plus size={scale(16)} color={colors.primary} />}
          style={styles.addButton}
          variant='outline'

        />

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.loadingText}>Loading addresses...</Text>
          </View>
        ) : addresses.length === 0 ? (
          <EmptyState
            icon={MapPin}
            title="No saved addresses"
            subtitle="Add a delivery address to make your next order easier."
            actionLabel="Add address"
            onAction={() => navigation.navigate('AddressForm', {})}
          />
        ) : (
          <>
            <View style={styles.listHeader}>
              <Text style={styles.listTitle}>Your addresses</Text>
              <Text style={styles.listCount}>
                {addresses.length} saved
              </Text>
            </View>
            {addresses.map(item => (
              <View
                key={String(item.id)}
                style={[
                  styles.card,
                  item.is_default && styles.cardDefault,
                ]}>
                {item.is_default ? <View style={styles.defaultBar} /> : null}
                <View style={styles.cardBody}>
                  <View style={styles.cardTitleRow}>
                    <View style={styles.labelIcon}>
                      <MapPin size={scale(16)} color={colors.primary} strokeWidth={2.2} />
                    </View>
                    <Text style={styles.label} numberOfLines={1}>
                      {item.label || 'Address'}
                    </Text>
                    {item.is_default ? (
                      <View style={styles.defaultBadge}>
                        <Check size={scale(10)} color={colors.success} strokeWidth={2.8} />
                        <Text style={styles.defaultBadgeText}>DEFAULT</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.address}>{item.address}</Text>
                  <Text style={styles.meta}>
                    {[item.city, item.state, item.pincode].filter(Boolean).join(', ')}
                  </Text>
                  <View style={styles.phoneRow}>
                    <Phone size={scale(13)} color={colors.textMuted} strokeWidth={2} />
                    <Text style={styles.phone}>{item.phone}</Text>
                  </View>
                </View>
                <View style={styles.actions}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${item.label}`}
                    onPress={() => navigation.navigate('AddressForm', { address: item })}
                    style={styles.actionBtn}>
                    <Pencil size={scale(14)} color={colors.primary} strokeWidth={2.1} />
                    <Text style={styles.actionText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${item.label}`}
                    onPress={() => setRemoving(item)}
                    style={styles.actionBtnDanger}>
                    <Trash2 size={scale(14)} color={colors.danger} strokeWidth={2.1} />
                    <Text style={styles.actionTextDanger}>Remove</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </>
        )}
        <BrandFooter title={'Every delivery,\nhandled with care'} />
      </ScrollView>
      <ConfirmModal
        visible={!!removing}
        title="Remove address"
        message={`Remove “${removing?.label || 'Address'}” from your saved addresses?`}
        confirmLabel="Remove"
        destructive
        loading={deleting}
        onCancel={() => !deleting && setRemoving(null)}
        onConfirm={confirmDelete}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
    flexGrow: 1,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    overflow: 'hidden',
    ...shadows.small,
  },
  heroIcon: {
    width: scale(46),
    height: scale(46),
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCopy: {
    flex: 1,
    minWidth: 0,
  },
  heroTitle: {
    fontSize: scale(16.5),
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  heroSubtitle: {
    fontSize: scale(11.5),
    color: 'rgba(255,255,255,0.82)',
    marginTop: scale(3),
    lineHeight: scale(16),
  },
  heroCountPill: {
    minWidth: scale(30),
    height: scale(30),
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: scale(8),
  },
  heroCountText: {
    fontSize: scale(12),
    fontWeight: '800',
    color: '#FFFFFF',
  },
  addButton: {
    marginTop: spacing.lg,
    marginBottom: spacing.lg,
  },
  loadingWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(10),
    paddingVertical: scale(44),
  },
  loadingText: {
    fontSize: scale(12),
    color: colors.textMuted,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  listTitle: {
    fontSize: scale(13),
    fontWeight: '800',
    color: colors.text,
    letterSpacing: 0.2,
  },
  listCount: {
    fontSize: scale(11),
    fontWeight: '700',
    color: colors.textMuted,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    overflow: 'hidden',
    ...shadows.small,
  },
  cardDefault: {
    borderColor: colors.primaryMuted,
  },
  defaultBar: {
    height: scale(3),
    backgroundColor: colors.primary,
  },
  cardBody: {
    padding: spacing.lg,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  labelIcon: {
    width: scale(30),
    height: scale(30),
    borderRadius: radius.sm,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    flex: 1,
    fontSize: scale(14.5),
    fontWeight: '800',
    color: colors.text,
  },
  defaultBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(3),
    backgroundColor: colors.successLight,
    paddingHorizontal: scale(8),
    paddingVertical: scale(5),
    borderRadius: radius.pill,
  },
  defaultBadgeText: {
    fontSize: scale(8.5),
    fontWeight: '800',
    letterSpacing: 0.5,
    color: colors.success,
  },
  address: {
    fontSize: scale(13),
    lineHeight: scale(19),
    color: colors.text,
    marginTop: spacing.md,
  },
  meta: {
    fontSize: scale(12),
    color: colors.textSecondary,
    marginTop: scale(3),
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  phone: {
    fontSize: scale(12),
    fontWeight: '600',
    color: colors.textSecondary,
  },
  actions: {
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(5),
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: scale(12),
    paddingVertical: scale(8),
    borderRadius: radius.sm,
  },
  actionBtnDanger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(5),
    backgroundColor: colors.dangerLight,
    paddingHorizontal: scale(12),
    paddingVertical: scale(8),
    borderRadius: radius.sm,
  },
  actionText: {
    fontSize: scale(11.5),
    fontWeight: '700',
    color: colors.primary,
  },
  actionTextDanger: {
    fontSize: scale(11.5),
    fontWeight: '700',
    color: colors.danger,
  },
});

export default AddressesScreen;
