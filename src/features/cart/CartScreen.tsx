import React from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  CSSTransitionProperties,
  Easing,
  Keyframe,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import { ChevronDown, ShoppingBag, Tag, Trash2 } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { colors, radius, scale, spacing } from '../../theme';
import { useAppDispatch, useAppSelector } from '../../store';
import { selectCartItems, selectCartTotals } from './cartSelectors';
import { getCartItemMutationKey, useCart } from './useCart';
import CommonHeader from '../../components/ui/CommonHeader';
import EditableQuantity from './components/EditableQuantity';
import PageHero, { PRODUCT_HERO_IMAGES } from '../../components/ui/PageHero';
import BrandFooter from '../../components/ui/BrandFooter';
import { applyCoupon, clearCouponResult, removeCoupon } from './couponSlice';
import { formatDiscountLabel } from '../../utils/productCardData';
import { formatCurrency } from '../../utils/formatPrice';

// A removed item eases out to the left while fading, then the rest glide up.
const REMOVE_EXIT = new Keyframe({
  0: { opacity: 1, transform: [{ translateX: 0 }] },
  100: {
    opacity: 0,
    transform: [{ translateX: -Dimensions.get('window').width }],
    easing: Easing.in(Easing.cubic),
  },
}).duration(380);
const EMPTY_DELAY_MS = 420;
// Cards and the footer share this, so they glide up together.
const CARD_LAYOUT = LinearTransition.duration(280).delay(140);
// Smooth fade to red when a card starts being removed.
const CARD_COLOR_TRANSITION: CSSTransitionProperties = {
  transitionProperty: ['backgroundColor', 'borderColor'],
  transitionDuration: 250,
};

export const CartScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const items = useAppSelector(selectCartItems);
  const totals = useAppSelector(selectCartTotals);
  const couponState = useAppSelector(state => state.cartCoupon);
  const { setQuantity, remove, fetchCart, isMutating, getDisplayQuantity } =
    useCart();
  const [refreshing, setRefreshing] = React.useState(false);
  const [removingItems, setRemovingItems] = React.useState<Set<string>>(
    () => new Set(),
  );
  const [couponInput, setCouponInput] = React.useState('');
  const [couponFocused, setCouponFocused] = React.useState(false);
  const [summaryExpanded, setSummaryExpanded] = React.useState(false);
  const summaryDetailsHeight = useSharedValue(0);
  const summaryProgress = useSharedValue(0);

  React.useEffect(() => {
    summaryProgress.value = withTiming(summaryExpanded ? 1 : 0, {
      duration: 260,
      easing: Easing.inOut(Easing.cubic),
    });
  }, [summaryExpanded, summaryProgress]);

  const summaryDetailsStyle = useAnimatedStyle(() => ({
    height: summaryDetailsHeight.value * summaryProgress.value,
    opacity: summaryProgress.value,
  }));
  const summaryChevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${summaryProgress.value * 180}deg` }],
  }));

  // Show the "empty" screen only after the last item's exit animation is done.
  const [showEmpty, setShowEmpty] = React.useState(items.length === 0);
  React.useEffect(() => {
    if (items.length > 0) {
      setShowEmpty(false);
      return undefined;
    }
    const timer = setTimeout(() => setShowEmpty(true), EMPTY_DELAY_MS);
    return () => clearTimeout(timer);
  }, [items.length]);

  React.useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchCart(true, true);
    } finally {
      setRefreshing(false);
    }
  }, [fetchCart]);
  const handleCheckout = () => {
    navigation.navigate('RequestPrice');
  };

  const handleApplyCoupon = async () => {
    const code = couponInput.trim();
    if (!code || couponState.loading) {
      return;
    }
    const result = await dispatch(applyCoupon(code));
    if (applyCoupon.fulfilled.match(result)) {
      setCouponInput('');
      await fetchCart(true, true);
    }
  };

  const handleRemoveCoupon = async () => {
    if (couponState.loading) {
      return;
    }
    const result = await dispatch(removeCoupon());
    if (removeCoupon.fulfilled.match(result)) {
      await fetchCart(true, true);
    }
  };

  const couponMessage =
    couponState.error ??
    couponState.response?.message ??
    couponState.response?.data?.message ??
    (couponState.response ? 'Coupon response received.' : null);
  const couponIsError =
    Boolean(couponState.error) || couponState.response?.status === false;

  const openProduct = (id: string | number) => {
    navigation.navigate('ProductDetails', { productId: String(id) });
  };

  const handleRemove = async (id: string | number) => {
    const key = String(id);
    // Marks the card as "being removed" (red) until the server has answered.
    setRemovingItems(current => new Set(current).add(key));
    try {
      await remove(id);
    } finally {
      setRemovingItems(current => {
        const next = new Set(current);
        next.delete(key);
        return next;
      });
    }
  };

  if (items.length === 0 && showEmpty) {
    return (
      <View style={[styles.container]}>
        <CommonHeader title='Cart' />
        <ScrollView
          style={styles.scrollFlex}
          contentContainerStyle={[
            styles.fillHeight,
            { paddingBottom: insets.bottom + scale(24) },
          ]}
          showsVerticalScrollIndicator={false}>
          <PageHero
            title="Your Cart"
            subtitle="Ready to Order"
            images={PRODUCT_HERO_IMAGES}
          />
          <EmptyState
            variant="minimal"
            icon={ShoppingBag}
            title="Your cart is empty"
            subtitle="Add products to your cart and they'll show up here."
            actionLabel="Browse Products"
            onAction={() => navigation.goBack()}
          />
          <View style={styles.footerPinned}>
            <BrandFooter title={'Quality delivered,\nto your door'} />
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.container]}>
      <CommonHeader title='Cart' />

      <ScrollView
        style={styles.scrollFlex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
        }>
        <View style={styles.heroWrap}>
          <PageHero
            title="Your Cart"
            subtitle="Ready to Order"
            images={PRODUCT_HERO_IMAGES}
          />
        </View>

        <View style={styles.couponCard}>
          <View style={styles.couponHeading}>
            <View style={styles.couponIconWrap}>
              <Tag
                size={scale(16)}
                color={colors.primary}
                strokeWidth={1.9}
              />
            </View>
            <View style={styles.couponHeadingText}>
              <Text style={styles.couponTitle}>
                {totals.couponCode ? 'Coupon applied' : 'Have a coupon?'}
              </Text>
              <Text style={styles.couponHint}>
                {totals.couponCode
                  ? 'Your discount is active on this cart'
                  : 'Apply it to your cart'}
              </Text>
            </View>
          </View>
          {totals.couponCode ? (
            <View style={styles.appliedCouponRow}>
              <View style={styles.appliedCouponInfo}>
                <Tag
                  size={scale(14)}
                  color={colors.success}
                  strokeWidth={2}
                />
                <Text style={styles.appliedCouponCode} numberOfLines={1}>
                  {totals.couponCode}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.removeCouponBtn}
                activeOpacity={0.7}
                disabled={couponState.loading}
                accessibilityRole="button"
                accessibilityLabel={`Remove coupon ${totals.couponCode}`}
                onPress={handleRemoveCoupon}>
                {couponState.loading ? (
                  <ActivityIndicator size="small" color={colors.danger} />
                ) : (
                  <Text style={styles.removeCouponText}>Remove</Text>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.couponInputRow}>
              <TextInput
                value={couponInput}
                onChangeText={value => {
                  setCouponInput(value);
                  if (couponState.response || couponState.error) {
                    dispatch(clearCouponResult());
                  }
                }}
                onFocus={() => setCouponFocused(true)}
                onBlur={() => setCouponFocused(false)}
                style={[
                  styles.couponInput,
                  couponFocused && styles.couponInputFocused,
                ]}
                placeholder="Enter coupon code"
                placeholderTextColor={colors.textMuted}
                selectionColor={colors.primary}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={48}
                returnKeyType="done"
                onSubmitEditing={handleApplyCoupon}
                accessibilityLabel="Coupon code"
              />
              <Button
                title="Apply"
                size="small"
                fullWidth={false}
                onPress={handleApplyCoupon}
                loading={couponState.loading}
                disabled={!couponInput.trim()}
                style={styles.applyCouponButton}
              />
            </View>
          )}
          {couponMessage ? (
            <Text
              style={[
                styles.couponMessage,
                couponIsError && styles.couponError,
              ]}>
              {couponMessage}
            </Text>
          ) : null}
        </View>

        {/* <View style={styles.itemsHeader}>
          <Text style={styles.itemsCount}>
            {items.length} {items.length === 1 ? 'Product' : 'Products'}
          </Text>
          <Text style={styles.itemsCountHint}>
            {totals.itemCount} {totals.itemCount === 1 ? 'unit' : 'units'} total
          </Text>
        </View> */}

        {/* {totals.savings > 0 ? (
          <View style={styles.savingsBanner}>
            <Text style={styles.savingsBannerText}>
              You're saving {formatPrice(totals.savings)} on this order
            </Text>
          </View>
        ) : null} */}

        {items.map(item => {
          const lineTotal = item.lineTotal ?? item.price * item.quantity;
          const originalUnitPrice = Number(item.originalPrice ?? item.mrp);
          const hasDiscount =
            Number.isFinite(originalUnitPrice) &&
            originalUnitPrice > Number(item.price);
          const originalLineTotal = hasDiscount
            ? originalUnitPrice * item.quantity
            : 0;
          const savings = hasDiscount
            ? Math.max(0, originalLineTotal - lineTotal)
            : 0;
          const discountLabel = hasDiscount
            ? formatDiscountLabel(
              item.discountLabel,
              originalUnitPrice,
              Number(item.price),
            )?.toUpperCase()
            : undefined;
          const packLabel = item.packSize || item.size || item.unit;
          const itemId = item.cartItemId ?? item.id;
          const isDeleteLoading = removingItems.has(String(itemId));
          const isItemMutating =
            item.cartItemId != null &&
            isMutating(getCartItemMutationKey(item.cartItemId));

          return (
            // Slides out to the left when removed; the cards below glide up.
            <Animated.View
              key={String(item.cartItemId ?? item.id)}
              style={[
                styles.card,
                isDeleteLoading && styles.cardRemoving,
                CARD_COLOR_TRANSITION,
              ]}
              exiting={REMOVE_EXIT}
              layout={CARD_LAYOUT}>
              <TouchableOpacity
                style={styles.imageWrap}
                activeOpacity={0.8}
                onPress={() => openProduct(item.productId ?? item.id)}>
                <Image
                  source={{ uri: item.image }}
                  style={styles.image}
                  resizeMode="contain"
                />
              </TouchableOpacity>

              <View style={styles.info}>
                <TouchableOpacity
                  style={styles.productLink}
                  activeOpacity={0.8}
                  onPress={() => openProduct(item.productId ?? item.id)}>
                  <Text style={styles.name} numberOfLines={2}>
                    {item.name}
                  </Text>
                </TouchableOpacity>
                <Pressable
                  style={({ pressed }) => [
                    styles.removeBtn,
                    pressed && styles.removeBtnPressed,
                  ]}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  disabled={isDeleteLoading || isItemMutating}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${item.name} from cart`}
                  accessibilityState={{
                    disabled: isDeleteLoading || isItemMutating,
                    busy: isDeleteLoading,
                  }}
                  onPress={() => handleRemove(itemId)}>
                  {isDeleteLoading ? (
                    <ActivityIndicator size="small" color={colors.danger} />
                  ) : (
                    <Trash2
                      size={scale(16)}
                      color={colors.textMuted}
                      strokeWidth={1.9}
                    />
                  )}
                </Pressable>

                <View style={styles.priceRow}>
                  <Text style={styles.lineTotal} numberOfLines={1}>
                    {formatCurrency(lineTotal)}
                  </Text>
                  {hasDiscount ? (
                    <Text style={styles.mrp} numberOfLines={1}>
                      {formatCurrency(originalLineTotal)}
                    </Text>
                  ) : null}
                </View>

                {packLabel || item.code || (discountLabel && savings > 0) ? (
                  <>
                    {packLabel || item.code ? (
                      <Text style={styles.packInline}>
                        {packLabel || item.code}
                      </Text>
                    ) : null}
                  <View style={styles.savingsRow}>
                  
                    {/* {packLabel || item.code ? (
                      discountLabel && savings > 0 ? (
                        <Text style={styles.savingsSeparator}>·</Text>
                      ) : null
                    ) : null} */}
                    {discountLabel && savings > 0 ? (
                      <>
                        <Tag
                          size={scale(11)}
                          color={colors.success}
                          strokeWidth={1.9}
                        />
                        <Text style={styles.savingsText}>
                          {discountLabel}
                          <Text style={styles.savingsSeparator}> · </Text>
                          Save {formatCurrency(savings)}
                        </Text>
                      </>
                    ) : null}
                  </View>
                  </>
                ) : null}

                <View style={styles.qtyRow}>
                  <EditableQuantity
                    style={styles.qty}
                    value={getDisplayQuantity(item)}
                    min={0}
                    onChange={next => {
                      if (next <= 0) {
                        handleRemove(itemId);
                      } else {
                        setQuantity(itemId, next);
                      }
                    }}
                  />
                </View>
              </View>
            </Animated.View>
          );
        })}

        {/* Moves with the cards (same timing) so it never overlaps a leaving one */}
        <Animated.View style={styles.footerWrap} layout={CARD_LAYOUT}>
          <BrandFooter title={'Quality delivered,\nto your door'} />
        </Animated.View>
      </ScrollView>

      {items.length > 0 ? (
        <View
          style={[
            styles.summary,
            { paddingBottom: Math.max(insets.bottom, spacing.md) },
          ]}>
          <Animated.View
            style={[styles.summaryDetailsWrap, summaryDetailsStyle]}
            pointerEvents={summaryExpanded ? 'auto' : 'none'}>
            <View
              style={styles.summaryDetails}
              onLayout={event => {
                summaryDetailsHeight.value = event.nativeEvent.layout.height;
              }}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>
                  Subtotal ({totals.uniqueCount}{' '}
                  {totals.uniqueCount === 1 ? 'product' : 'products'},{' '}
                  {totals.itemCount}{' '}
                  {totals.itemCount === 1 ? 'unit' : 'units'})
                </Text>
                <Text style={styles.summaryValue}>
                  {formatCurrency(
                    totals.discountTotal > 0
                      ? totals.subtotal + totals.discountTotal
                      : totals.subtotal,
                  )}
                </Text>
              </View>
              {totals.discountTotal > 0 ? (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>
                    {totals.couponCode
                      ? `Discount (${totals.couponCode})`
                      : 'Discount'}
                  </Text>
                  <Text style={styles.summarySave}>
                    {formatCurrency(-totals.discountTotal)}
                  </Text>
                </View>
              ) : null}

              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Taxable Amount</Text>
                <Text style={styles.summaryValue}>
                  {formatCurrency(totals.subtotal)}
                </Text>
              </View>

              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>
                  GST ({totals.gstRate ?? 18}%)
                </Text>
                <Text style={styles.summaryValue}>
                  {formatCurrency(totals.gstAmount ?? 0)}
                </Text>
              </View>

              {totals.roundOff !== 0 ? (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Round Off</Text>
                  <Text style={styles.summaryValue}>
                    {formatCurrency(totals.roundOff)}
                  </Text>
                </View>
              ) : null}

              <View style={styles.summaryDivider} />
            </View>
          </Animated.View>

          <TouchableOpacity
            style={styles.summaryToggleRow}
            activeOpacity={0.7}
            onPress={() => setSummaryExpanded(open => !open)}
            accessibilityRole="button"
            accessibilityLabel={
              summaryExpanded ? 'Hide price details' : 'Show price details'
            }
            accessibilityState={{ expanded: summaryExpanded }}>
            <Text style={styles.totalLabel}>Total Payable</Text>
            <View style={styles.totalRight}>
              <Text style={styles.totalValue}>
                {formatCurrency(totals.total)}
              </Text>
              <Animated.View style={summaryChevronStyle}>
                <ChevronDown
                  size={scale(16)}
                  color="#64748B"
                  strokeWidth={2.2}
                />
              </Animated.View>
            </View>
          </TouchableOpacity>

          <Button
            title="Proceed to Checkout"
            onPress={handleCheckout}
            style={styles.checkoutBtn}
          />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  scrollFlex: { flex: 1 },
  // Hero and footer pad themselves, so cancel this list's padding and gap.
  heroWrap: {
    marginHorizontal: -spacing.lg,
    marginTop: -spacing.md,
    marginBottom: -spacing.md,
  },
  // The footer sits at the bottom of the screen when the content is short, so
  // it does not jump up while items are leaving or the cart is empty.
  fillHeight: {
    flexGrow: 1,
  },
  footerPinned: {
    marginTop: 'auto',
  },
  footerWrap: {
    marginHorizontal: -spacing.lg,
    marginTop: 'auto',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
  couponCard: {
    backgroundColor: colors.surface,
    borderRadius: scale(18),
    borderWidth: 1,
    borderColor: colors.border,
    padding: scale(12),
    ...Platform.select({
      ios: {
        shadowColor: colors.shadow,
        shadowOpacity: 0.05,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 3 },
      },
      default: {},
    }),
  },
  couponHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(9),
    marginBottom: scale(10),
  },
  couponIconWrap: {
    width: scale(34),
    height: scale(34),
    borderRadius: scale(11),
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  couponHeadingText: { flex: 1, minWidth: 0 },
  couponTitle: {
    color: colors.text,
    fontSize: scale(13.5),
    fontWeight: '800',
  },
  couponHint: {
    color: colors.textMuted,
    fontSize: scale(10.5),
    fontWeight: '500',
    marginTop: scale(2),
  },
  couponInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
  },
  couponInput: {
    flex: 1,
    minWidth: 0,
    height: scale(40),
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: scale(11),
    backgroundColor: colors.surface,
    paddingHorizontal: scale(12),
    color: colors.text,
    fontSize: scale(12),
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  couponInputFocused: {
    borderColor: colors.primary,
  },
  applyCouponButton: {
    width: scale(76),
    height: scale(40),
    borderRadius: scale(11),
    paddingHorizontal: 0,
  },
  couponMessage: {
    color: colors.success,
    fontSize: scale(11),
    fontWeight: '600',
    marginTop: scale(8),
  },
  couponError: { color: colors.danger },
  appliedCouponRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: scale(8),
    minHeight: scale(40),
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: scale(11),
    backgroundColor: '#F8FAFC',
    paddingHorizontal: scale(11),
    paddingVertical: scale(6),
  },
  appliedCouponInfo: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(7),
  },
  appliedCouponCode: {
    flexShrink: 1,
    fontSize: scale(12),
    fontWeight: '800',
    color: colors.success,
    letterSpacing: 0.4,
  },
  removeCouponBtn: {
    paddingHorizontal: scale(8),
    paddingVertical: scale(5),
    borderRadius: scale(8),
  },
  removeCouponText: {
    fontSize: scale(11),
    fontWeight: '700',
    color: colors.danger,
  },
  itemsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: scale(2),
  },
  itemsCount: {
    fontSize: scale(12.5),
    fontWeight: '700',
    color: '#334155',
  },
  itemsCountHint: {
    fontSize: scale(10.5),
    fontWeight: '600',
    color: '#94A3B8',
  },
  savingsBanner: {
    backgroundColor: '#ECFDF5',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingVertical: scale(10),
    paddingHorizontal: spacing.md,
  },
  savingsBannerText: {
    fontSize: scale(12.5),
    fontWeight: '700',
    color: '#047857',
  },
  // Horizontal item card: photo | name, price, savings & quantity | remove.
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(11),
    backgroundColor: colors.surface,
    borderRadius: scale(18),
    padding: scale(11),
    // Android draws elevation as a dark edge around a white card, so use a thin
    // light border there and keep the soft shadow for iOS only.
    borderWidth: 1,
    borderColor: colors.border,
    ...Platform.select({
      ios: {
        shadowColor: colors.shadow,
        shadowOpacity: 0.05,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 3 },
      },
      default: {},
    }),
  },
  // While a removal is waiting on the server: fade to red so it is clear.
  cardRemoving: {
    backgroundColor: colors.dangerLight,
    borderColor: '#FCA5A5',
  },
  imageWrap: {
    width: scale(74),
    height: scale(78),
    borderRadius: scale(12),
    borderWidth: 1,
    borderColor: colors.borderLight,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
  info: { flex: 1, minWidth: 0, gap: scale(4) },
  productLink: { flex: 1, minWidth: 0, paddingRight: scale(30) },
  name: {
    fontSize: scale(13.5),
    fontWeight: '700',
    color: colors.text,
    lineHeight: scale(17),
    letterSpacing: -0.2,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: scale(7),
    minWidth: 0,
  },
  lineTotal: {
    fontSize: scale(15.5),
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: -0.3,
    flexShrink: 0,
  },
  mrp: {
    fontSize: scale(11),
    fontWeight: '600',
    color: colors.textMuted,
    textDecorationLine: 'line-through',
    flexShrink: 0,
  },
  savingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: scale(5),
    rowGap: scale(2),
  },
  packInline: {
    fontSize: scale(10.5),
    fontWeight: '600',
    color: colors.textSecondary,
    flexShrink: 1,
  },
  savingsText: {
    fontSize: scale(10.5),
    fontWeight: '700',
    color: colors.success,
    flexShrink: 1,
  },
  savingsSeparator: {
    color: colors.textMuted,
    fontWeight: '600',
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: scale(1),
  },
  qty: {
    height: scale(32),
    flexShrink: 0,
    borderWidth: 0,
    borderRadius: scale(10),
    backgroundColor: colors.surfaceAlt,
  },
  removeBtn: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: scale(26),
    height: scale(26),
    borderRadius: scale(9),
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeBtnPressed: {
    backgroundColor: colors.dangerLight,
    transform: [{ scale: 0.92 }],
  },
  summary: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  summaryDetailsWrap: {
    overflow: 'hidden',
  },
  summaryDetails: {
    gap: scale(8),
    paddingBottom: scale(6),
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  summaryLabel: {
    flex: 1,
    minWidth: 0,
    fontSize: scale(12.5),
    fontWeight: '600',
    color: '#64748B',
  },
  summaryValue: {
    flexShrink: 0,
    textAlign: 'right',
    fontSize: scale(12.5),
    fontWeight: '700',
    color: '#0F172A',
  },
  summaryMrp: {
    fontSize: scale(12.5),
    fontWeight: '600',
    color: '#94A3B8',
    textDecorationLine: 'line-through',
  },
  summarySave: {
    flexShrink: 0,
    textAlign: 'right',
    fontSize: scale(12.5),
    fontWeight: '800',
    color: '#047857',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: scale(2),
  },
  summaryToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  totalRight: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: scale(5),
  },
  totalLabel: {
    flex: 1,
    minWidth: 0,
    fontSize: scale(15),
    fontWeight: '800',
    color: '#0F172A',
  },
  totalValue: {
    flexShrink: 0,
    textAlign: 'right',
    fontSize: scale(17),
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: -0.3,
  },
  checkoutBtn: { marginTop: scale(8) },
});

export default CartScreen;
