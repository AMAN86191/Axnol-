import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import {
  Check,
  CheckCircle2,
  ClipboardList,
  Home as HomeIcon,
  MapPin,
  MessageSquare,
  Minus,
  Phone,
  Plus,
  Tag,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'react-native';
import { colors, fontSize, radius, scale, spacing } from '../../theme';
import { formatPrice } from '../../utils/formatPrice';
import { formatDiscountLabel } from '../../utils/productCardData';
import CommonHeader from '../../components/ui/CommonHeader';
import Input from '../../components/ui/Input';
import { toast } from '../../components/ui/ToastProvider';
import { useAppDispatch, useAppSelector } from '../../store';
import { confirmOrderSlice } from '../../redux/OrderSlice';
import { ConfirmOrderItem } from '../../api/OrderProvider';
import { DeliveryAddress, getAddresses } from '../../api/AddressProvider';
import { useCart } from '../cart/useCart';
import { selectCartItems, selectCartTotals } from '../cart/cartSelectors';

const MIN_QUANTITY = 1;

const formatCheckoutPrice = (value: number): string =>
  `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

interface SubmitSuccessModalProps {
  visible: boolean;
  onOrderHistory: () => void;
  onHome: () => void;
}

const CONFETTI_COLORS = ['#F59E0B', '#EF4444', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899'];
const CONFETTI_COUNT = 16;

const ConfettiParticle: React.FC<{ active: boolean; index: number; color: string }> = ({
  active,
  index,
  color,
}) => {
  const progress = useSharedValue(0);
  useEffect(() => {
    if (active) {
      progress.value = withDelay(
        160 + index * 22,
        withRepeat(withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }), -1, false),
      );
    }
    return () => {
      cancelAnimation(progress);
    };
  }, [active, index, progress]);

  const angle = (index / CONFETTI_COUNT) * Math.PI * 2;
  const distance = scale(52 + (index % 3) * 12);
  const particleStyle = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: p === 0 ? 0 : 1 - p,
      transform: [
        { translateX: Math.cos(angle) * distance * p },
        { translateY: Math.sin(angle) * distance * p },
        { scale: 1 - p * 0.5 },
        { rotate: `${p * 320}deg` },
      ],
    };
  });
  const shape =
    index % 3 === 0 ? styles.confettiCircle : index % 3 === 1 ? styles.confettiSquare : styles.confettiSliver;
  return <Animated.View style={[styles.confettiPiece, shape, { backgroundColor: color }, particleStyle]} />;
};

const SubmitSuccessModal: React.FC<SubmitSuccessModalProps> = ({ visible, onOrderHistory, onHome }) => {
  const cardScale = useSharedValue(0.8);
  const iconScale = useSharedValue(0);
  useEffect(() => {
    if (visible) {
      cardScale.value = withSpring(1, { damping: 15, stiffness: 180, mass: 0.8 });
      iconScale.value = withDelay(140, withSpring(1, { damping: 9, stiffness: 220 }));
    } else {
      cardScale.value = 0.8;
      iconScale.value = 0;
    }
  }, [visible, cardScale, iconScale]);
  const cardStyle = useAnimatedStyle(() => ({ transform: [{ scale: cardScale.value }] }));
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: iconScale.value }] }));

  return (
    <Modal transparent visible={visible} animationType="fade" statusBarTranslucent onRequestClose={onHome}>
      <View style={styles.modalOverlay}>
        <Animated.View style={[styles.modalCard, cardStyle]}>
          <View style={styles.modalIconArea}>
            <Animated.View style={[styles.modalIconWrap, iconStyle]}>
              <Check size={scale(34)} color="#FFFFFF" strokeWidth={3} />
            </Animated.View>
            {visible
              ? Array.from({ length: CONFETTI_COUNT }).map((_, i) => (
                  <ConfettiParticle key={i} index={i} active={visible} color={CONFETTI_COLORS[i % CONFETTI_COLORS.length]} />
                ))
              : null}
          </View>
          <Text style={styles.modalTitle}>Order Confirmed</Text>
          <Text style={styles.modalMessage}>Your order has been confirmed successfully.</Text>
          <View style={styles.modalActions}>
            <TouchableOpacity style={[styles.modalBtn, styles.modalBtnPrimary]} activeOpacity={0.85} onPress={onOrderHistory}>
              <ClipboardList size={scale(17)} color="#FFFFFF" strokeWidth={2.4} />
              <Text style={styles.modalBtnText}>Order History</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.modalBtn, styles.modalBtnSecondary]} activeOpacity={0.85} onPress={onHome}>
              <HomeIcon size={scale(17)} color={colors.primary} strokeWidth={2.4} />
              <Text style={[styles.modalBtnText, styles.modalBtnTextSecondary]}>Home</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

export const PricingRequestsScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const route = useRoute<any>();
  const dispatch = useAppDispatch();
  const submitting = useAppSelector(s => s.order.loading);
  const cartLoading = useAppSelector(s => s.cart.loading);
  const cartItems = useAppSelector(selectCartItems);
  const cartTotals = useAppSelector(selectCartTotals);
  const { fetchCart, clear } = useCart();

  const hasDirectProduct = Boolean(route.params?.productId || route.params?.productName);
  const isCartCheckout = !hasDirectProduct;
  const directProductId = route.params?.productId as string | number | undefined;
  const directProductName = route.params?.productName ?? 'Product';
  const directCategory = route.params?.category ?? '';
  const directPrice = route.params?.price as number | undefined;
  const directMrp = route.params?.mrp as number | undefined;
  const directImage = route.params?.productImage as string | undefined;
  const directRateChartId = route.params?.rateChartId as string | number | undefined;
  const directDiscountLabel = route.params?.discountLabel as string | undefined;
  const directUnit = route.params?.unit as string | undefined;
  const directPack = route.params?.packSize as string | undefined;

  const [quantity, setQuantity] = useState(route.params?.quantity != null ? String(route.params.quantity) : '1');
  const [remark, setRemark] = useState('');
  const [addresses, setAddresses] = useState<DeliveryAddress[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [selectedAddressId, setSelectedAddressId] = useState<string | number | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const loadAddresses = useCallback(async () => {
    setAddressesLoading(true);
    try {
      const rows = await getAddresses();
      setAddresses(rows);
      setSelectedAddressId(current => {
        if (current && rows.some(a => String(a.id) === String(current))) return current;
        const def = rows.find(a => a.is_default) ?? rows[0];
        return def ? def.id : null;
      });
    } catch (error: any) {
      toast.error('Could not load addresses', error?.message ?? 'Please try again.');
    } finally {
      setAddressesLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadAddresses(); }, [loadAddresses]));

  useEffect(() => {
    if (isCartCheckout) {
      fetchCart(true, true);
    }
  }, [fetchCart, isCartCheckout]);

  const clearError = (key: string) =>
    setErrors(prev => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });

  const qtyNum = Number(quantity);
  const validQty = !quantity.trim() || isNaN(qtyNum) || qtyNum <= 0 ? 0 : qtyNum;
  const canDecrement = !isNaN(Number(quantity)) && Number(quantity) > MIN_QUANTITY;
  const adjustQuantity = (delta: number) => {
    const current = Number(quantity);
    const base = isNaN(current) ? 0 : Math.floor(current);
    setQuantity(String(Math.max(MIN_QUANTITY, base + delta)));
    clearError('quantity');
  };

  const directBasePrice = directPrice != null && validQty > 0 ? directPrice * validQty : null;
  const gstRate = isCartCheckout ? (cartTotals.gstRate ?? 18) : 18;
  const gstAmount = isCartCheckout ? cartTotals.gstAmount : directBasePrice == null ? null : Math.round((directBasePrice * gstRate) / 100);
  const calculatedPrice = isCartCheckout
    ? cartTotals.total ?? cartTotals.subtotal + (cartTotals.gstAmount ?? 0) + cartTotals.roundOff
    : directBasePrice == null || gstAmount == null
      ? null
      : directBasePrice + gstAmount;
  const basePrice = isCartCheckout ? cartTotals.subtotal : directBasePrice;

  const orderItems: ConfirmOrderItem[] = isCartCheckout
    ? cartItems
        .map(item => ({
          product_id: Number(item.productId ?? item.id),
          rate_chart_id: Number(item.rateChartId),
          qty: Number(item.quantity),
        }))
        .filter(item => Number.isFinite(item.product_id) && item.product_id > 0 && Number.isFinite(item.rate_chart_id) && item.rate_chart_id > 0 && Number.isFinite(item.qty) && item.qty > 0)
    : directProductId != null && directRateChartId != null && Number.isFinite(Number(directProductId)) && Number.isFinite(Number(directRateChartId)) && validQty > 0
      ? [{ product_id: Number(directProductId), rate_chart_id: Number(directRateChartId), qty: validQty }]
      : [];

  const handleSubmit = async () => {
    const e: Record<string, string> = {};
    if (!isCartCheckout) {
      if (!quantity.trim()) e.quantity = 'Quantity is required';
      else if (isNaN(Number(quantity)) || Number(quantity) <= 0) e.quantity = 'Enter a valid quantity';
    }
    if (isCartCheckout && cartItems.length === 0) e.calculatedPrice = 'Your cart is empty';
    if (!isCartCheckout && calculatedPrice == null) e.calculatedPrice = 'Calculated price is not available';
    if (orderItems.length === 0) e.items = isCartCheckout ? 'Cart items are missing product or rate chart details' : 'A valid pack size is required to place this order';
    else if (isCartCheckout && orderItems.length !== cartItems.length) e.items = 'Some cart items are missing rate chart details';
    if (!selectedAddressId) e.address = 'Please select a delivery address';
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    try {
      const payload: any = {
        address_id: selectedAddressId as any,
        remark: remark.trim(),
        ...(cartTotals.couponCode ? { coupon_code: cartTotals.couponCode } : {}),
        ...(isCartCheckout ? {} : { items: orderItems }),
      };
      if (isCartCheckout) {
        // whole cart order: backend reads cart; items not required
      } else {
        payload.items = orderItems;
      }
      console.log('[Checkout] Confirm order payload:', JSON.stringify(payload, null, 2));
      const response = await dispatch(confirmOrderSlice(payload)).unwrap();
      console.log('[Checkout] Confirm order response:', JSON.stringify(response, null, 2));
      if (response?.status !== true) {
        throw new Error(response?.message || 'Unable to confirm your order. Please try again.');
      }
      Keyboard.dismiss();
      setSubmitted(true);
      setShowSuccess(true);
      if (isCartCheckout) {
        await clear();
      }
    } catch (err: any) {
      console.log('[Checkout] Confirm order error:', JSON.stringify(err?.response?.data ?? err?.message ?? err, null, 2));
      toast.error('Order Failed', err?.message || err?.error || 'Unable to confirm your order. Please try again.');
    }
  };

  const handleOrderHistory = () => {
    setShowSuccess(false);
    navigation.popToTop();
    navigation.navigate('Drawer', { screen: 'HomeTabs', params: { screen: 'Orders', params: { screen: 'OrdersList' } } });
  };
  const handleHome = () => {
    setShowSuccess(false);
    navigation.popToTop();
    navigation.navigate('Drawer', { screen: 'HomeTabs', params: { screen: 'Home' } });
  };

  const renderCartItem = (item: any, index: number) => {
    const lineTotal = item.lineTotal ?? item.price * item.quantity;
    const originalUnitPrice = Number(item.originalPrice ?? item.mrp);
    const hasDiscount = Number.isFinite(originalUnitPrice) && originalUnitPrice > Number(item.price);
    const originalLineTotal = hasDiscount ? originalUnitPrice * item.quantity : 0;
    const savings = hasDiscount ? Math.max(0, originalLineTotal - lineTotal) : 0;
    const discountLabel = hasDiscount
      ? formatDiscountLabel(item.discountLabel, originalUnitPrice, Number(item.price))?.toUpperCase()
      : undefined;
    const packLabel = item.packSize || item.size || item.unit || item.code;
    return (
      <View key={String(item.cartItemId ?? item.id)} style={[styles.orderItem, index > 0 && styles.orderItemDivider]}>
        <View style={styles.itemImageWrap}>
          {item.image ? <Image source={{ uri: item.image }} style={styles.itemImage} resizeMode="contain" /> : null}
        </View>
        <View style={styles.itemInfo}>
          <Text style={styles.itemName} numberOfLines={2}>{item.name || 'Product'}</Text>
          <View style={styles.itemPriceRow}>
            <Text style={styles.itemLineTotal} numberOfLines={1}>{formatCheckoutPrice(lineTotal)}</Text>
            {hasDiscount ? <Text style={styles.itemMrp} numberOfLines={1}>{formatCheckoutPrice(originalLineTotal)}</Text> : null}
          </View>
          {packLabel || (discountLabel && savings > 0) ? (
            <View style={styles.itemMetaRow}>
              {packLabel ? <Text style={styles.itemPack} numberOfLines={1}>{packLabel}</Text> : null}
              {packLabel && discountLabel && savings > 0 ? <Text style={styles.itemDot}>·</Text> : null}
              {discountLabel && savings > 0 ? (
                <>
                  <Tag size={scale(10)} color={colors.success} strokeWidth={1.9} />
                  <Text style={styles.itemSavings} numberOfLines={2}>
                    {discountLabel}
                    <Text style={styles.itemDot}> · </Text>
                    Save {formatCheckoutPrice(savings)}
                  </Text>
                </>
              ) : null}
            </View>
          ) : null}
          <Text style={styles.itemQty}>Qty: {item.quantity}</Text>
        </View>
      </View>
    );
  };

  const directHasDiscount = directMrp != null && directPrice != null && directMrp > directPrice;
  const directSavings = directHasDiscount ? (directMrp - (directPrice ?? 0)) * validQty : 0;
  const directDiscount = directHasDiscount
    ? formatDiscountLabel(directDiscountLabel, directMrp, directPrice ?? 0)?.toUpperCase()
    : undefined;

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <CommonHeader title={'Checkout'} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + scale(50) }]}>
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>
            Order Items
            {/* {isCartCheckout ? `Order Items (${cartTotals.uniqueCount} products, ${cartTotals.itemCount} units)` : 'Order Item'} */}
          </Text>
          {isCartCheckout ? (
            cartLoading && cartItems.length === 0 ? (
              <ActivityIndicator style={styles.loader} color={colors.primary} />
            ) : cartItems.length > 0 ? (
              <View style={styles.itemsList}>{cartItems.map(renderCartItem)}</View>
            ) : (
              <Text style={styles.emptyText}>Your cart is empty. Add products before checkout.</Text>
            )
          ) : (
            <View>
              <View style={styles.orderItem}>
                <View style={styles.itemImageWrap}>
                  {directImage ? <Image source={{ uri: directImage }} style={styles.itemImage} resizeMode="contain" /> : null}
                </View>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName} numberOfLines={2}>{directProductName}</Text>
                  {directCategory ? <Text style={styles.itemPack}>{directCategory}</Text> : null}
                  <View style={styles.itemPriceRow}>
                    <Text style={styles.itemLineTotal}>{formatPrice((directPrice ?? 0) * validQty)}</Text>
                    {directHasDiscount ? <Text style={styles.itemMrp}>{formatPrice((directMrp ?? 0) * validQty)}</Text> : null}
                  </View>
                  {directDiscount && directSavings > 0 ? (
                    <View style={styles.itemMetaRow}>
                      <Tag size={scale(10)} color={colors.success} strokeWidth={1.9} />
                      <Text style={styles.itemSavings}>
                        {directDiscount}
                        <Text style={styles.itemDot}> · </Text>
                        Save {formatCheckoutPrice(directSavings)}
                      </Text>
                    </View>
                  ) : null}
                  {directPack || directUnit ? <Text style={styles.itemPack}>{directPack || directUnit}</Text> : null}
                </View>
              </View>
              {directPrice != null ? (
                <View style={styles.qtyRow}>
                  <Text style={styles.qtyRowLabel}>Quantity</Text>
                  <View style={[styles.stepper, errors.quantity ? styles.stepperError : null]}>
                    <TouchableOpacity style={[styles.stepBtn, !canDecrement && styles.stepBtnDisabled]} activeOpacity={0.7} disabled={!canDecrement} onPress={() => adjustQuantity(-1)}>
                      <Minus size={scale(16)} color={canDecrement ? '#0F172A' : '#CBD5E1'} strokeWidth={2.5} />
                    </TouchableOpacity>
                    <TextInput style={styles.stepValue} value={quantity} onChangeText={v => { setQuantity(v.replace(/[^0-9]/g, '')); clearError('quantity'); }} keyboardType="numeric" maxLength={7} selectTextOnFocus placeholder="0" placeholderTextColor="#94A3B8" />
                    <TouchableOpacity style={styles.stepBtn} activeOpacity={0.7} onPress={() => adjustQuantity(1)}>
                      <Plus size={scale(16)} color="#0F172A" strokeWidth={2.5} />
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null}
              {errors.quantity ? <Text style={styles.errorText}>{errors.quantity}</Text> : null}
            </View>
          )}

          <View style={styles.summaryBlock}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Subtotal</Text>
                <Text style={styles.summaryValue}>
                  {formatCheckoutPrice(
                    isCartCheckout && cartTotals.discountTotal > 0
                      ? cartTotals.subtotal + cartTotals.discountTotal
                      : (basePrice ?? 0),
                  )}
                </Text>
              </View>
              {isCartCheckout && cartTotals.discountTotal > 0 ? (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>
                    {cartTotals.couponCode ? `Discount (${cartTotals.couponCode})` : 'Discount'}
                  </Text>
                  <Text style={styles.summarySave}>- {formatCheckoutPrice(cartTotals.discountTotal)}</Text>
                </View>
              ) : null}
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>GST ({gstRate}%)</Text>
                <Text style={styles.summaryValue}>{formatCheckoutPrice(gstAmount ?? 0)}</Text>
              </View>
              {isCartCheckout && cartTotals.roundOff !== 0 ? (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Round Off</Text>
                  <Text style={styles.summaryValue}>
                    {cartTotals.roundOff < 0
                      ? `- ${formatCheckoutPrice(Math.abs(cartTotals.roundOff))}`
                      : `+ ${formatCheckoutPrice(cartTotals.roundOff)}`}
                  </Text>
                </View>
              ) : null}
              <View style={styles.summaryDivider} />
              <View style={styles.summaryRow}>
                <View style={styles.totalLabelWrap}>
                  <Text style={styles.totalLabel}>Total Payable</Text>
                  {isCartCheckout && cartTotals.couponMessage ? <Text style={styles.couponApplied}>{cartTotals.couponMessage}</Text> : null}
                </View>
                <Text style={styles.totalValue}>{formatCheckoutPrice(calculatedPrice ?? 0)}</Text>
              </View>
          </View>
          {errors.calculatedPrice ? <Text style={styles.errorText}>{errors.calculatedPrice}</Text> : null}
          {errors.items ? <Text style={styles.errorText}>{errors.items}</Text> : null}
        </View>

        <View style={styles.sectionCard}>
            <View style={styles.addressHeader}>
              <View style={styles.addressHeaderText}>
                <Text style={styles.sectionTitle}>Delivery Address</Text>
                <Text style={styles.sectionHint}>Select where you want this order delivered</Text>
              </View>
            <TouchableOpacity
              style={styles.addAddressBtn}
              activeOpacity={0.8}
              accessibilityRole="button"
              onPress={() => navigation.navigate('AddressForm', {})}>
              <Plus size={scale(14)} color={colors.primary} strokeWidth={2.4} />
              <Text style={styles.addAddressText}>Add New</Text>
            </TouchableOpacity>
          </View>

          {addressesLoading ? (
            <ActivityIndicator style={styles.loader} color={colors.primary} />
          ) : addresses.length === 0 ? (
            <View style={styles.noAddressBox}>
              <MapPin size={scale(20)} color={colors.textMuted} strokeWidth={1.8} />
              <Text style={styles.noAddressText}>No saved address found. Add one to continue.</Text>
            </View>
          ) : (
            <View style={styles.addressList}>
              {addresses.map(addr => {
                const selected = String(selectedAddressId) === String(addr.id);
                return (
                  <TouchableOpacity
                    key={String(addr.id)}
                    style={[styles.addressCard, selected && styles.addressCardSelected]}
                    activeOpacity={0.85}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      setSelectedAddressId(addr.id);
                      clearError('address');
                    }}>
                    <View style={[styles.radio, selected && styles.radioSelected]}>
                      {selected ? <View style={styles.radioDot} /> : null}
                    </View>
                    <View style={styles.addressCardBody}>
                      <View style={styles.addressCardTop}>
                        <Text style={styles.addressLabel} numberOfLines={1}>{addr.label || 'Address'}</Text>
                        {addr.is_default ? (
                          <View style={styles.defaultBadge}><Text style={styles.defaultBadgeText}>DEFAULT</Text></View>
                        ) : null}
                        {selected ? <CheckCircle2 size={scale(16)} color={colors.primary} strokeWidth={2.2} /> : null}
                      </View>
                      <Text style={styles.addressLine} numberOfLines={2}>{addr.address}</Text>
                      <Text style={styles.addressMeta} numberOfLines={1}>{[addr.city, addr.state, addr.pincode].filter(Boolean).join(', ')}</Text>
                      {addr.phone ? (
                        <View style={styles.addressPhoneRow}>
                          <Phone size={scale(11)} color={colors.textMuted} strokeWidth={1.8} />
                          <Text style={styles.addressPhone}>{addr.phone}</Text>
                        </View>
                      ) : null}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
          {errors.address ? <Text style={styles.errorText}>{errors.address}</Text> : null}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Remark (Optional)</Text>
          <Input
            label="Remark"
            placeholder="Add any special instructions."
            variant="clean"
            leftIcon={MessageSquare}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            value={remark}
            onChangeText={setRemark}
            containerStyle={styles.field}
          />
        </View>

        <TouchableOpacity
          style={[styles.submitBtn, submitted && styles.submitBtnDone, submitting && styles.submitBtnDisabled]}
          activeOpacity={0.85}
          disabled={submitted || submitting}
          onPress={handleSubmit}>
          {submitting ? (
            <>
              <ActivityIndicator size="small" color="#FFFFFF" />
              <Text style={styles.submitBtnText}>Confirming...</Text>
            </>
          ) : submitted ? (
            <>
              <Check size={scale(18)} color="#FFFFFF" strokeWidth={3} />
              <Text style={styles.submitBtnText}>Order Confirmed</Text>
            </>
          ) : (
            <Text style={styles.submitBtnText}>Confirm Order</Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      {showSuccess ? <SubmitSuccessModal visible onOrderHistory={handleOrderHistory} onHome={handleHome} /> : null}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  scrollContent: { padding: spacing.lg, gap: spacing.md },
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: scale(18),
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: { fontSize: fontSize.sm, fontWeight: '800', color: colors.text, letterSpacing: -0.2 },
  sectionHint: { marginTop: scale(3), fontSize: scale(11), color: colors.textMuted, fontWeight: '500' },
  loader: { marginVertical: spacing.lg },
  itemsList: { marginTop: spacing.sm },
  orderItem: { flexDirection: 'row', alignItems: 'flex-start', gap: scale(10), paddingVertical: scale(10) },
  orderItemDivider: { borderTopWidth: 1, borderTopColor: colors.borderLight },
  itemImageWrap: {
    width: scale(62),
    height: scale(66),
    borderRadius: scale(12),
    borderWidth: 1,
    borderColor: colors.borderLight,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  itemImage: { width: '90%', height: '90%' },
  itemInfo: { flex: 1, minWidth: 0, gap: scale(3) },
  itemName: { fontSize: scale(11.5), fontWeight: '600', color: colors.text, lineHeight: scale(17) },
  itemPriceRow: { flexDirection: 'row', alignItems: 'baseline', gap: scale(6), flexWrap: 'wrap' },
  itemLineTotal: { fontSize: scale(13), fontWeight: '700', color: colors.primary, letterSpacing: -0.2 },
  itemMrp: { fontSize: scale(10.5), fontWeight: '600', color: colors.textMuted, textDecorationLine: 'line-through' },
  itemMetaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: scale(4), rowGap: scale(2) },
  itemPack: { fontSize: scale(10.5), fontWeight: '600', color: colors.textSecondary, flexShrink: 1 },
  itemDot: { fontSize: scale(10.5), fontWeight: '600', color: colors.textMuted },
  itemSavings: { fontSize: scale(10.5), fontWeight: '700', color: colors.success, flexShrink: 1 },
  itemQty: { fontSize: scale(10.5), fontWeight: '600', color: colors.textMuted, marginTop: scale(1) },
  summaryBlock: { marginTop: spacing.sm, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderLight, gap: scale(8) },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  summaryLabel: { fontSize: scale(12), fontWeight: '500', color: colors.textSecondary },
  summaryValue: { fontSize: scale(12.5), fontWeight: '700', color: colors.text },
  summarySave: { fontSize: scale(12.5), fontWeight: '800', color: colors.success },
  summaryDivider: { height: 1, backgroundColor: colors.borderLight, marginVertical: scale(2) },
  totalLabel: { fontSize: scale(14), fontWeight: '800', color: colors.text },
  totalValue: { fontSize: scale(18), fontWeight: '800', color: colors.primary, letterSpacing: -0.3 },
  couponApplied: { marginTop: scale(3), fontSize: scale(10.5), fontWeight: '700', color: colors.success },
  emptyText: { paddingVertical: spacing.lg, textAlign: 'center', fontSize: fontSize.sm, color: colors.textMuted },
  errorText: { marginTop: spacing.xs, fontSize: fontSize.xs, fontWeight: '500', color: colors.danger },
  addressHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginBottom: spacing.md },
  addressHeaderText: { flex: 1 },
  totalLabelWrap: { flex: 1 },
  addAddressBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(5),
    paddingHorizontal: scale(10),
    paddingVertical: scale(7),
    borderRadius: radius.pill,
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primaryMuted,
  },
  addAddressText: { fontSize: scale(11), fontWeight: '700', color: colors.primary },
  noAddressBox: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(8),
    paddingVertical: spacing.xl,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: radius.md,
    backgroundColor: '#F8FAFC',
  },
  noAddressText: { fontSize: scale(12), color: colors.textSecondary, textAlign: 'center', paddingHorizontal: spacing.lg },
  addressList: { gap: scale(10) },
  addressCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: scale(10),
    padding: scale(12),
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  addressCardSelected: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  radio: {
    width: scale(18),
    height: scale(18),
    borderRadius: scale(9),
    borderWidth: 1.5,
    borderColor: '#B7C5D8',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: scale(2),
  },
  radioSelected: { borderColor: colors.primary },
  radioDot: { width: scale(9), height: scale(9), borderRadius: scale(5), backgroundColor: colors.primary },
  addressCardBody: { flex: 1, minWidth: 0 },
  addressCardTop: { flexDirection: 'row', alignItems: 'center', gap: scale(6) },
  addressLabel: { flex: 1, fontSize: scale(13), fontWeight: '800', color: colors.text },
  defaultBadge: { backgroundColor: colors.successLight, paddingHorizontal: scale(7), paddingVertical: scale(3), borderRadius: radius.pill },
  defaultBadgeText: { fontSize: scale(8.5), fontWeight: '800', color: colors.success, letterSpacing: 0.4 },
  addressLine: { marginTop: scale(4), fontSize: scale(11.5), lineHeight: scale(16), color: colors.textSecondary },
  addressMeta: { marginTop: scale(2), fontSize: scale(11), color: colors.textMuted },
  addressPhoneRow: { flexDirection: 'row', alignItems: 'center', gap: scale(5), marginTop: scale(5) },
  addressPhone: { fontSize: scale(11), fontWeight: '600', color: colors.textSecondary },
  field: { marginBottom: 0, marginTop: spacing.sm },
  qtyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderLight },
  qtyRowLabel: { fontSize: scale(13), fontWeight: '600', color: colors.text },
  stepper: { flexDirection: 'row', alignItems: 'center', height: scale(33), width: scale(132), backgroundColor: '#FFFFFF', borderRadius: radius.sm, borderWidth: 1.2, borderColor: '#E2E8F0', overflow: 'hidden' },
  stepperError: { borderColor: colors.danger },
  stepBtn: { width: scale(36), height: '100%', alignItems: 'center', justifyContent: 'center' },
  stepBtnDisabled: { opacity: 0.55 },
  stepValue: { flex: 1, height: '100%', textAlign: 'center', textAlignVertical: 'center', fontSize: scale(15), fontWeight: '700', color: '#0F172A', paddingVertical: 0, borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#EEF2F6' },
  submitBtn: { height: scale(48), backgroundColor: colors.primary, borderRadius: radius.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: scale(8), marginTop: spacing.sm, shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8, elevation: 3 },
  submitBtnDone: { backgroundColor: '#16A34A', shadowColor: '#16A34A' },
  submitBtnDisabled: { opacity: 0.75 },
  submitBtnText: { fontSize: fontSize.md, fontWeight: '700', color: '#FFFFFF' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
  modalCard: { width: '100%', backgroundColor: '#FFFFFF', borderRadius: radius.lg, paddingVertical: spacing.xl, paddingHorizontal: spacing.lg, alignItems: 'center', shadowColor: '#0F172A', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.22, shadowRadius: 24, elevation: 8 },
  modalIconArea: { width: scale(150), height: scale(130), alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  modalIconWrap: { width: scale(72), height: scale(72), borderRadius: scale(36), backgroundColor: '#16A34A', alignItems: 'center', justifyContent: 'center', shadowColor: '#16A34A', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 12, elevation: 5 },
  confettiPiece: { position: 'absolute', left: '50%', top: '50%', marginLeft: -scale(5), marginTop: -scale(5) },
  confettiCircle: { width: scale(10), height: scale(10), borderRadius: scale(5) },
  confettiSquare: { width: scale(9), height: scale(9), borderRadius: scale(2) },
  confettiSliver: { width: scale(5), height: scale(13), borderRadius: scale(2) },
  modalTitle: { fontSize: fontSize.lg, fontWeight: '800', color: '#0F172A', letterSpacing: -0.3, marginBottom: scale(8) },
  modalMessage: { fontSize: fontSize.sm, color: '#475569', textAlign: 'center', lineHeight: scale(20), paddingHorizontal: scale(6) },
  modalActions: { flexDirection: 'row', gap: scale(10), marginTop: spacing.xl, width: '100%' },
  modalBtn: { flex: 1, height: scale(48), borderRadius: radius.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: scale(8) },
  modalBtnPrimary: { backgroundColor: colors.primary, shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8, elevation: 3 },
  modalBtnSecondary: { backgroundColor: '#FFFFFF', borderWidth: 1.4, borderColor: colors.primary },
  modalBtnText: { fontSize: fontSize.sm, fontWeight: '700', color: '#FFFFFF' },
  modalBtnTextSecondary: { color: colors.primary },
});

export default PricingRequestsScreen;
