import React, { useCallback, useEffect, useState } from 'react';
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
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import {
  RouteProp,
  useFocusEffect,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  CalendarDays,
  Check,
  ClipboardCheck,
  Clock,
  FileText,
  MapPin,
  Package,
  PackageCheck,
  Send,
  Tag,
  Truck,
  XCircle,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { OrdersStackParamList } from '../../navigation/types';
import { Image } from 'react-native';
import { colors, radius, scale, shadows, spacing } from '../../theme';
import CommonHeader from '../../components/ui/CommonHeader';
import OrderDetailsSkeleton from './components/OrderDetailsSkeleton';
import { useAppDispatch, useAppSelector } from '../../store';
import { fetchOrderDetailSlice } from '../../redux/OrderSlice';
import { invalidateRequests } from '../../api/requestCache';
import { useRefresh } from '../../hooks/useRefresh';
import { OrderRecord, respondToOrder, sendOrderToAdmin } from '../../api/OrderProvider';
import {
  formatOrderDateTime,
  formatStatusLabel,
  getInvoicePdfUrl,
  getOrderAddress,
  getOrderErrorMessage,
  getOrderItemsTotal,
  getOrderQty,
  getStatusBadgeStyle,
  statusKey,
} from './orderUtils';
import Button from '../../components/ui/Button';
import { toast } from '../../components/ui/ToastProvider';
import {
  formatDiscountLabel,
  getDiscountBadgeLabel,
} from '../../utils/productCardData';

type Route = RouteProp<OrdersStackParamList, 'OrderDetails'>;
type Nav = NativeStackNavigationProp<OrdersStackParamList, 'OrderDetails'>;

const formatOrderPrice = (value: number): string =>
  `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

type TimelineState = 'completed' | 'current' | 'upcoming' | 'cancelled';

interface TimelineStepData {
  title: string;
  time: string;
  note: string;
  icon: LucideIcon;
  state: TimelineState;
}

interface TimelineStage {
  key: string;
  title: string;
  note: string;
  icon: LucideIcon;
}

const TIMELINE_STAGES: TimelineStage[] = [
  {
    key: 'pending',
    title: 'Order Pending',
    note: 'Order received and awaiting confirmation',
    icon: Clock,
  },
  {
    key: 'placed',
    title: 'Order Placed',
    note: 'Order confirmed and being prepared',
    icon: ClipboardCheck,
  },
  {
    key: 'shipped',
    title: 'Shipped',
    note: 'Order handed over to the delivery partner',
    icon: Truck,
  },
  {
    key: 'delivered',
    title: 'Delivered',
    note: 'Order delivered successfully',
    icon: PackageCheck,
  },
];

const STATUS_STAGE: Record<string, string> = {
  pending: 'pending',
  placed: 'placed',
  processing: 'placed',
  confirmed: 'placed',
  shipped: 'shipped',
  dispatched: 'shipped',
  delivered: 'delivered',
  completed: 'delivered',
  cancelled: 'cancelled',
};

const getOrderTimeline = (order: OrderRecord): TimelineStepData[] => {
  const status = statusKey(order.status);
  const currentStage = STATUS_STAGE[status] ?? 'pending';
  const createdAt = formatOrderDateTime(order.createdAt);
  const currentTime = formatOrderDateTime(
    order.updatedAt ?? order.createdAt,
  );

  if (currentStage === 'cancelled') {
    return [
      {
        ...TIMELINE_STAGES[0],
        time: createdAt,
        state: 'completed',
      },
      {
        title: 'Order Cancelled',
        note: 'Order was cancelled',
        icon: XCircle,
        time: currentTime,
        state: 'cancelled',
      },
    ];
  }

  const currentIndex = TIMELINE_STAGES.findIndex(
    stage => stage.key === currentStage,
  );

  return TIMELINE_STAGES.map((stage, index) => {
    const isCurrent = index === currentIndex;
    const isCompleted = index < currentIndex;

    return {
      ...stage,
      time: isCurrent
        ? currentTime
        : isCompleted
          ? index === 0
            ? createdAt
            : 'Completed'
          : 'Pending',
      note: isCompleted || isCurrent ? stage.note : 'Waiting for update',
      state: isCurrent ? 'current' : isCompleted ? 'completed' : 'upcoming',
    };
  });
};

interface TimelineStepProps {
  step: TimelineStepData;
  index: number;
  isLast: boolean;
}

const TimelineStep: React.FC<TimelineStepProps> = ({
  step,
  index,
  isLast,
}) => {
  const circleScale = useSharedValue(0);
  const contentOpacity = useSharedValue(0);
  const contentY = useSharedValue(scale(14));
  const lineScale = useSharedValue(0);
  const delay = 260 + index * 180;
  const isCurrent = step.state === 'current';
  const isCancelled = step.state === 'cancelled';
  const isUpcoming = step.state === 'upcoming';
  const isCompleted = step.state === 'completed';

  useEffect(() => {
    circleScale.value = withDelay(
      delay,
      withSpring(1, { damping: 11, stiffness: 160, mass: 0.7 }),
    );
    contentOpacity.value = withDelay(delay + 90, withTiming(1, { duration: 420 }));
    contentY.value = withDelay(
      delay + 90,
      withTiming(0, { duration: 420, easing: Easing.out(Easing.cubic) }),
    );
    if (!isLast && isCompleted) {
      lineScale.value = withDelay(
        delay + 210,
        withTiming(1, { duration: 380, easing: Easing.inOut(Easing.ease) }),
      );
    }
  }, [
    circleScale,
    contentOpacity,
    contentY,
    lineScale,
    delay,
    isLast,
    isCompleted,
  ]);

  const circleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: circleScale.value }],
  }));
  const contentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{ translateY: contentY.value }],
  }));
  const lineStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: lineScale.value }],
  }));

  const Icon = step.icon;

  return (
    <View style={styles.stepRow}>
      <View style={styles.stepIndicatorCol}>
        <Animated.View
          style={[
            styles.stepCircle,
            isCurrent && styles.stepCircleCurrent,
            isUpcoming && styles.stepCircleUpcoming,
            isCancelled && styles.stepCircleCancelled,
            circleStyle,
          ]}>
          <Icon
            size={scale(13)}
            color={isUpcoming ? '#94A3B8' : '#FFFFFF'}
            strokeWidth={2.6}
          />
        </Animated.View>
        {!isLast && (
          <View style={styles.lineTrack}>
            <Animated.View style={[styles.lineFill, lineStyle]} />
          </View>
        )}
      </View>

      <Animated.View
        style={[
          styles.stepContent,
          !isLast && styles.stepContentSpaced,
          contentStyle,
        ]}>
        <View style={styles.stepTitleRow}>
          <Text
            style={[
              styles.stepTitle,
              isCurrent && styles.stepTitleCurrent,
              isUpcoming && styles.stepTitleUpcoming,
              isCancelled && styles.stepTitleCancelled,
            ]}>
            {step.title}
          </Text>
          {isCurrent && (
            <View style={styles.currentPill}>
              <Text style={styles.currentPillText}>CURRENT</Text>
            </View>
          )}
        </View>
        <Text
          style={[
            styles.stepTime,
            isUpcoming && styles.stepTextUpcoming,
            isCancelled && styles.stepTimeCancelled,
          ]}>
          {step.time}
        </Text>
        <Text
          style={[
            styles.stepNote,
            isUpcoming && styles.stepTextUpcoming,
            isCancelled && styles.stepTimeCancelled,
          ]}>
          {step.note}
        </Text>
      </Animated.View>
    </View>
  );
};

export const OrderDetailsScreen: React.FC = () => {
  const route = useRoute<Route>();
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const orderId = route.params?.orderId;
  const orderData = useAppSelector(state => state.order.orderDetail);
  const loading = useAppSelector(state => state.order.orderDetailLoading);
  const error = useAppSelector(state => state.order.orderDetailError);
  const [actionRemark, setActionRemark] = useState('');
  const [remarkError, setRemarkError] = useState('');
  const [pendingAction, setPendingAction] = useState<'accept' | 'reject' | 'send' | null>(null);
  const isActionBusy = pendingAction !== null;

  useEffect(() => {
    setActionRemark('');
    setRemarkError('');
    setPendingAction(null);
  }, [orderId]);

  const fetchOrder = useCallback(
    (force = false) => {
      if (!orderId) return Promise.resolve();
      if (force) {
        invalidateRequests(`/orders/${orderId}`);
      }
      return dispatch(fetchOrderDetailSlice(orderId))
        .unwrap()
        .catch(() => undefined);
    },
    [dispatch, orderId],
  );

  useFocusEffect(
    useCallback(() => {
      fetchOrder();
    }, [fetchOrder]),
  );

  const { refreshing, onRefresh } = useRefresh(() => fetchOrder(true));

  const order =
    orderData && (!orderId || String(orderData.id) === String(orderId))
      ? orderData
      : null;

  if (loading && !order) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <CommonHeader title="Order Details" />
        <OrderDetailsSkeleton />
      </View>
    );
  }

  if (!order) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <CommonHeader title="Order Details" />
        <View style={styles.stateWrap}>
          <View style={styles.stateIcon}>
            <Package size={scale(30)} color={colors.primary} strokeWidth={1.8} />
          </View>
          <Text style={styles.stateTitle}>Could not load order</Text>
          <Text style={styles.stateText}>
            {error ? getOrderErrorMessage(error) : 'Order not found.'}
          </Text>
          {error ? (
            <TouchableOpacity
              style={styles.retryBtn}
              activeOpacity={0.85}
              onPress={() => {
                fetchOrder(true);
              }}>
              <Text style={styles.retryText}>Try Again</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    );
  }

  const badge = getStatusBadgeStyle(order.status);
  const paymentBadge = getStatusBadgeStyle(order.paymentStatus);
  const invoicePdfUrl = getInvoicePdfUrl(order);
  const timeline = getOrderTimeline(order);
  const summary = order.summary ?? null;
  const subtotal = summary?.products_total ?? getOrderItemsTotal(order);
  const total =
    summary?.total_amount ?? order.totalAmount ?? order.subtotal ?? subtotal;
  const offerDiscount = summary?.offer_discount ?? order.discountTotal;
  const extraDiscountAmount =
    summary?.extra_discount ?? order.extraDiscount?.amount ?? 0;
  const totalSavings = summary?.total_savings ?? 0;
  const taxableAmount = summary?.taxable_amount ?? order.subtotal;
  const roundOff = summary?.round_off ?? 0;
  const extraDiscountSuffix =
    order.extraDiscount?.type === 'percent' && order.extraDiscount?.value
      ? ` (${order.extraDiscount.value}%)`
      : '';
  const totalQty = getOrderQty(order);
  const address = getOrderAddress(order);
  const addressLines = [
    order.companyName,
    address,
    order.country ? `Country: ${order.country}` : '',
    order.phone ? `Phone: ${order.phone}` : '',
    order.email ? `Email: ${order.email}` : '',
  ].filter(Boolean);

  const handleViewInvoice = () => {
    if (!invoicePdfUrl) {
      toast.error('Invoice Unavailable', 'Invoice PDF is not available for this order.');
      return;
    }

    navigation.navigate('InvoicePreview', {
      url: invoicePdfUrl,
      title: `Invoice ${order.orderNumber || ''}`.trim(),
    });
  };

  const getActionErrorMessage = (err: any, fallback: string): string =>
    (typeof err === 'string' ? err : err?.message || err?.error) || fallback;

  const handleRespond = async (response: 'accepted' | 'rejected') => {
    if (isActionBusy || !orderId) return;
    const remark = actionRemark.trim();

    if (response === 'rejected' && !remark) {
      setRemarkError('Remark is required to reject the invoice.');
      toast.error('Remark Required', 'Please enter a reason for rejecting the invoice.');
      return;
    }

    setRemarkError('');
    setPendingAction(response === 'accepted' ? 'accept' : 'reject');
    try {
      const res = await respondToOrder(orderId, {
        response,
        ...(remark ? { remark } : {}),
      });
      if (res?.status === false) {
        throw new Error(res?.message || 'Could not submit response.');
      }
      toast.success(
        response === 'accepted' ? 'Invoice Accepted' : 'Invoice Rejected',
        res?.message || 'Response submitted successfully.',
      );
      setActionRemark('');
      await fetchOrder(true);
    } catch (e: any) {
      toast.error('Action Failed', getActionErrorMessage(e, 'Could not submit response.'));
    } finally {
      setPendingAction(null);
    }
  };

  const handleSendToAdmin = async () => {
    if (isActionBusy || !orderId) return;
    const remark = actionRemark.trim();

    if (!remark) {
      setRemarkError('Remark is required to send the invoice back to Axnol.');
      toast.error('Remark Required', 'Please enter a remark before sending back to Axnol.');
      return;
    }

    setRemarkError('');
    setPendingAction('send');
    try {
      const res = await sendOrderToAdmin(orderId, { remark });
      if (res?.status === false) {
        throw new Error(res?.message || 'Could not send invoice to Axnol.');
      }
      toast.success('Sent to Axnol', res?.message || 'Invoice sent to Axnol.');
      setActionRemark('');
      await fetchOrder(true);
    } catch (e: any) {
      toast.error('Send Failed', getActionErrorMessage(e, 'Could not send invoice to Axnol.'));
    } finally {
      setPendingAction(null);
    }
  };

  const renderDealerResponse = () => {
    if (!order.dealerResponse) return null;

    return (
      <View style={styles.responseInfo}>
        <View style={styles.responseHeaderRow}>
          <Text style={styles.responseInfoLabel}>Dealer Response</Text>
          <View
            style={[
              styles.responseStatusPill,
              statusKey(order.dealerResponse) === 'rejected'
                ? styles.responseRejectedPill
                : styles.responseAcceptedPill,
            ]}>
            <Text
              style={[
                styles.responseStatusText,
                statusKey(order.dealerResponse) === 'rejected' &&
                styles.responseStatusTextRejected,
              ]}>
              {formatStatusLabel(order.dealerResponse)}
            </Text>
          </View>
        </View>

        <View style={styles.responseDetailRow}>
          <Text style={styles.responseDetailLabel}>Remark</Text>
          <Text style={styles.responseDetailValue}>
            {order.dealerRemark || 'No remark provided'}
          </Text>
        </View>
        <View style={styles.responseDetailRow}>
          <Text style={styles.responseDetailLabel}>Responded At</Text>
          <Text style={styles.responseDetailValue}>
            {order.respondedAt
              ? formatOrderDateTime(order.respondedAt)
              : 'Not available'}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      <CommonHeader title="Order Details" />
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + scale(80) },
        ]}>
        <LinearGradient
          colors={[colors.primary, colors.primaryDark]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}>
          <View style={styles.heroDecorOne} />
          <View style={styles.heroDecorTwo} />

          <View style={styles.heroTopRow}>
            <Text style={styles.heroOrderNo}>{order.orderNumber}</Text>
            <View style={[styles.heroStatus, { backgroundColor: badge.bg }]}>
              <View
                style={[styles.heroStatusDot, { backgroundColor: badge.dot }]}
              />
              <Text style={[styles.heroStatusText, { color: badge.text }]}>
                {formatStatusLabel(order.status)}
              </Text>
            </View>
          </View>

          <View style={styles.heroMetaRow}>
            <CalendarDays
              size={scale(10.5)}
              color="rgba(255,255,255,0.8)"
              strokeWidth={2.2}
            />
            <Text style={styles.heroMetaText}>
              {formatOrderDateTime(order.createdAt)}
            </Text>

          </View>

          <View style={styles.heroDivider} />

          <View style={styles.heroBottomRow}>
            <View>
              <Text style={styles.heroTotalLabel}>Total Amount</Text>
              <Text style={styles.heroTotal}>{formatOrderPrice(total)}</Text>
            </View>
            <View style={styles.heroItemsPill}>
              <Package size={scale(10.5)} color="#FFFFFF" strokeWidth={1.5} />
              <Text style={styles.heroItemsText}>
                {totalQty} item{totalQty === 1 ? '' : 's'}
              </Text>
            </View>
          </View>
        </LinearGradient>

        {!order.canRespond ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Order Timeline</Text>
            <View style={styles.panel}>
              <View style={styles.timelineBody}>
                {timeline.map((step, index) => (
                  <TimelineStep
                    key={`${step.title}-${index}`}
                    step={step}
                    index={index}
                    isLast={index === timeline.length - 1}
                  />
                ))}
              </View>
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Items</Text>
          <View style={styles.panel}>
            {order.items.length === 0 ? (
              <Text style={styles.emptyItemsText}>No items in this order.</Text>
            ) : (
              <View style={styles.itemsList}>
                {order.items.map((item, index) => {
                  const lineTotal =
                    item.lineTotal || item.unitPrice * item.qty;
                  const originalUnitPrice = Number(item.originalPrice ?? 0);
                  const hasDiscount =
                    Number.isFinite(originalUnitPrice) &&
                    originalUnitPrice > Number(item.unitPrice);
                  const originalLineTotal = hasDiscount
                    ? originalUnitPrice * item.qty
                    : 0;
                  const savings = hasDiscount
                    ? Math.max(0, originalLineTotal - lineTotal)
                    : 0;
                  const rawDiscountLabel = item.discountParts?.length
                    ? getDiscountBadgeLabel({
                        discount_parts: item.discountParts,
                      })
                    : item.discountLabel;
                  const discountLabel = hasDiscount
                    ? formatDiscountLabel(
                        rawDiscountLabel ?? undefined,
                        originalUnitPrice,
                        Number(item.unitPrice),
                      )?.toUpperCase()
                    : undefined;
                  const packLabel = item.size || item.unit;
                  return (
                    <View
                      key={`${item.productId}-${item.rateChartId ?? index}`}
                      style={styles.itemCard}>
                      <View style={styles.itemImgWrap}>
                        <Image
                          source={{ uri: item.image }}
                          style={styles.itemImg}
                          resizeMode="contain"
                        />
                      </View>
                      <View style={styles.itemInfo}>
                        <Text style={styles.itemName} numberOfLines={1}>
                          {item.productName}
                        </Text>
                        <View style={styles.itemPriceRow}>
                          <Text style={styles.itemLineTotal} numberOfLines={1}>
                            {formatOrderPrice(lineTotal)}
                          </Text>
                          {hasDiscount ? (
                            <Text style={styles.itemMrp} numberOfLines={1}>
                              {formatOrderPrice(originalLineTotal)}
                            </Text>
                          ) : null}
                          {packLabel ? (
                          <Text style={styles.itemPackInline} numberOfLines={1}>
                            {packLabel}
                          </Text>
                        ) : null}
                        </View>
                        
                        {discountLabel && savings > 0 ? (
                          <View style={styles.itemSavingsRow}>
                            <Tag
                              size={scale(11)}
                              color={colors.success}
                              strokeWidth={1.9}
                            />
                            <Text style={styles.itemSavingsText}>
                              {discountLabel}
                              <Text style={styles.itemSavingsSeparator}> · </Text>
                              Save {formatOrderPrice(savings)}
                            </Text>
                          </View>
                        ) : null}
                        <Text style={styles.itemMeta}>
                          Qty {item.qty} • {formatOrderPrice(item.unitPrice)}/unit
                        </Text>
                        {item.hsnCode ? (
                          <Text style={styles.itemMeta}>HSN: {item.hsnCode}</Text>
                        ) : null}
                        {item.packages ? (
                          <Text style={styles.itemMeta}>
                            Packages: {item.packages}
                          </Text>
                        ) : null}
                        {item.description ? (
                          <Text style={styles.itemMeta}>{item.description}</Text>
                        ) : null}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Payment Summary</Text>
          <View style={styles.panel}>
            {summary?.list_total != null ? (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>List Total</Text>
                <Text style={styles.summaryValue}>
                  {formatOrderPrice(Number(summary.list_total))}
                </Text>
              </View>
            ) : null}
               {extraDiscountAmount > 0 ? (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>
                  Extra Discount{extraDiscountSuffix}
                </Text>
                <Text style={[styles.summaryValue, styles.discountValue]}>
                  - {formatOrderPrice(Number(extraDiscountAmount))}
                </Text>
              </View>
            ) : order.couponCode ? (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Coupon Applied</Text>
                <Text style={[styles.summaryValue, styles.discountValue]}>
                  {order.couponCode}
                </Text>
              </View>
            ) : null}
            {offerDiscount > 0 ? (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Offer Discount</Text>
                <Text style={[styles.summaryValue, styles.discountValue]}>
                  - {formatOrderPrice(Number(offerDiscount))}
                </Text>
              </View>
            ) : null}
            
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Products Total</Text>
              <Text style={styles.summaryValue}>
                {formatOrderPrice(Number(subtotal))}
              </Text>
            </View>
         
            {order.deliveryCharges.length > 0 ? (
              order.deliveryCharges.map((charge, index) => (
                <View style={styles.summaryRow} key={`delivery-${index}`}>
                  <Text style={styles.summaryLabel}>
                    {charge.label || 'Delivery Charges'}
                  </Text>
                  <Text style={styles.summaryValue}>
                    {formatOrderPrice(Number(charge.amount) || 0)}
                  </Text>
                </View>
              ))
            ) : summary?.delivery_total != null ? (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Delivery Charges</Text>
                <Text style={styles.summaryValue}>
                  {formatOrderPrice(Number(summary.delivery_total))}
                </Text>
              </View>
            ) : null}
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Taxable Amount</Text>
              <Text style={styles.summaryValue}>
                {formatOrderPrice(Number(taxableAmount))}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>
                GST ({summary?.gst_rate ?? order.gstRate}%)
              </Text>
              <Text style={styles.summaryValue}>
                {formatOrderPrice(
                  Number(summary?.gst_amount ?? order.gstAmount),
                )}
              </Text>
            </View>
            {summary?.gst_lines?.length
              ? summary.gst_lines.map((line, index) => (
                  <View style={styles.summarySubRow} key={`gst-${index}`}>
                    <Text style={styles.summarySubLabel}>
                      {line.label || 'GST'}
                    </Text>
                    <Text style={styles.summarySubValue}>
                      {formatOrderPrice(Number(line.amount) || 0)}
                    </Text>
                  </View>
                ))
              : null}
            {order.extraCharges.map((charge, index) => (
              <View style={styles.summaryRow} key={`extra-${index}`}>
                <Text style={styles.summaryLabel}>
                  {charge.label || 'Extra Charges'}
                </Text>
                <Text style={styles.summaryValue}>
                  {formatOrderPrice(Number(charge.amount) || 0)}
                </Text>
              </View>
            ))}
            {roundOff !== 0 ? (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Round Off</Text>
                <Text style={styles.summaryValue}>
                  {roundOff > 0 ? '+ ' : '- '}
                  {formatOrderPrice(Math.abs(Number(roundOff)))}
                </Text>
              </View>
            ) : null}
            <View style={styles.summaryDivider} />
            {totalSavings > 0 ? (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Total Savings</Text>
                <Text style={[styles.summaryValue, styles.discountValue]}>
                  {formatOrderPrice(Number(totalSavings))}
                </Text>
              </View>
            ) : null}
            <View style={styles.summaryRow}>
              <Text style={styles.summaryTotalLabel}>Total</Text>
              <Text style={styles.summaryTotalValue}>
                {formatOrderPrice(Number(total))}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Total Quantity</Text>
              <Text style={styles.summaryValue}>{totalQty}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Payment Status</Text>
              <Text
                style={[styles.summaryValue, { color: paymentBadge.text }]}>
                {formatStatusLabel(order.paymentStatus)}
              </Text>
            </View>
            {order.awaitingApproval ? (
              <View style={styles.approvalBanner}>
                <Text style={styles.approvalBannerText}>Awaiting approval from Axnol</Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Delivery Address</Text>
          <View style={styles.panel}>
            <View style={styles.addressRow}>
              <View style={styles.addressIcon}>
                <MapPin
                  size={scale(15)}
                  color={colors.primary}
                  strokeWidth={2.4}
                />
              </View>
              <Text style={styles.addressText}>
                {addressLines.length > 0
                  ? addressLines.join('\n')
                  : 'Address not available'}
              </Text>
            </View>
            
          </View>
        </View>

        {order.remark ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Remark</Text>
            <View style={styles.panel}>
              <Text style={styles.remarkText}>{order.remark}</Text>
            </View>
          </View>
        ) : null}
        {order.canRespond ? (
          <View style={styles.section}>
            <LinearGradient
              colors={[colors.primary, colors.primaryDark]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.proformaHeaderCard}>
              <View style={styles.proformaHeaderIcon}>
                <FileText size={scale(20)} color="#FFFFFF" strokeWidth={2.2} />
              </View>
              <View style={styles.proformaHeaderTexts}>
                <Text style={styles.proformaHeaderTitle}>Proforma Invoice</Text>
                <Text style={styles.proformaHeaderSubtitle}>
                  Review the invoice and submit your response
                </Text>
              </View>
              <View style={styles.actionRequiredPill}>
                <Text style={styles.actionRequiredText}>ACTION REQUIRED</Text>
              </View>
            </LinearGradient>

            <View style={styles.panel}>
              {renderDealerResponse()}

              <View style={styles.remarkBlock}>
                <View style={styles.remarkLabelRow}>
                  <Text style={styles.remarkLabel}>Your Remark</Text>
                  <Text style={styles.remarkRule}>OPTIONAL FOR ACCEPT</Text>
                </View>
                <TextInput
                  style={[
                    styles.remarkInput,
                    remarkError ? styles.remarkInputError : null,
                  ]}
                  placeholder="Add a remark for accept, reject, or send back"
                  placeholderTextColor="#94A3B8"
                  value={actionRemark}
                  editable={!isActionBusy}
                  onChangeText={text => {
                    setActionRemark(text);
                    if (remarkError) setRemarkError('');
                  }}
                  multiline
                  textAlignVertical="top"
                />
                {remarkError ? (
                  <View style={styles.remarkErrorRow}>
                    <XCircle size={scale(13)} color={colors.danger} strokeWidth={2.2} />
                    <Text style={styles.remarkErrorText}>{remarkError}</Text>
                  </View>
                ) : null}
                <Text style={styles.remarkHint}>
                  Mandatory when rejecting or sending back to Axnol.
                </Text>
              </View>

              {invoicePdfUrl ? (
                <View style={styles.invoiceAction}>
                  <Button
                    title="View Invoice PDF"
                    variant="navy"
                    onPress={handleViewInvoice}
                    iconRight={<FileText color="#fff" size={scale(16)} />}
                  />
                </View>
              ) : null}

              <View style={styles.responseDivider} />
              <Text style={styles.responseStepTitle}>Submit Your Decision</Text>

              {isActionBusy ? (
                <View style={styles.busyBanner}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={styles.busyBannerText}>
                    {pendingAction === 'accept'
                      ? 'Accepting invoice, please wait...'
                      : pendingAction === 'reject'
                        ? 'Rejecting invoice, please wait...'
                        : 'Sending invoice back to Axnol, please wait...'}
                  </Text>
                </View>
              ) : null}

              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[
                    styles.actionBtn,
                    styles.acceptBtn,
                    isActionBusy && styles.actionBtnDisabled,
                  ]}
                  activeOpacity={0.85}
                  disabled={isActionBusy}
                  onPress={() => handleRespond('accepted')}>
                  {pendingAction === 'accept' ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Check size={scale(16)} color="#FFFFFF" strokeWidth={2.8} />
                  )}
                  <Text style={styles.actionBtnText}>
                    {pendingAction === 'accept' ? 'Accepting...' : 'Accept'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.actionBtn,
                    styles.rejectBtn,
                    isActionBusy && styles.actionBtnDisabled,
                  ]}
                  activeOpacity={0.85}
                  disabled={isActionBusy}
                  onPress={() => handleRespond('rejected')}>
                  {pendingAction === 'reject' ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <XCircle size={scale(16)} color="#FFFFFF" strokeWidth={2.6} />
                  )}
                  <Text style={styles.actionBtnText}>
                    {pendingAction === 'reject' ? 'Rejecting...' : 'Reject'}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.sendBackBox}>
                <View style={styles.sendBackHeader}>
                  <Send size={scale(14)} color={colors.primary} strokeWidth={2.2} />
                  <Text style={styles.sendBackTitle}>Need changes?</Text>
                </View>
                <Text style={styles.sendBackText}>
                  Send this invoice back to Axnol with a remark for revision.
                </Text>
                <Button
                  title="Send Back to Axnol"
                  variant="outline"
                  onPress={handleSendToAdmin}
                  disabled={isActionBusy}
                  loading={pendingAction === 'send'}
                  iconLeft={<Send size={scale(16)} color={colors.primary} />}
                  style={styles.sendBackBtn}
                />
              </View>
            </View>
          </View>
        ) : (
          <>
            {order.dealerResponse ? (
              <View style={styles.section}>{renderDealerResponse()}</View>
            ) : null}
            {invoicePdfUrl ? (
              <View style={styles.invoiceAction}>
                <Button
                  title="View Invoice PDF"
                  variant="navy"
                  onPress={handleViewInvoice}
                  iconRight={<FileText color="#fff" size={scale(16)} />}
                />
              </View>
            ) : null}
          </>
        )}

      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },

  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },

  // Hero
  hero: {
    borderRadius: radius.xl,
    padding: scale(10),
    overflow: 'hidden',
    ...shadows.medium,
  },
  heroDecorOne: {
    position: 'absolute',
    top: -scale(50),
    right: -scale(40),
    width: scale(150),
    height: scale(150),
    borderRadius: scale(75),
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  heroDecorTwo: {
    position: 'absolute',
    bottom: -scale(60),
    left: -scale(40),
    width: scale(140),
    height: scale(140),
    borderRadius: scale(70),
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroOrderNo: {
    fontSize: scale(17),
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.4,
  },
  heroStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(5),
    paddingHorizontal: scale(8),
    paddingVertical: scale(4),
    borderRadius: radius.pill,
  },
  heroStatusDot: {
    width: scale(5),
    height: scale(5),
    borderRadius: scale(3),
  },
  heroStatusText: {
    fontSize: scale(10),
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
    marginTop: scale(7),
  },
  heroMetaText: {
    fontSize: scale(10.5),
    fontWeight: '500',
    color: 'rgba(255,255,255,0.82)',
  },
  heroDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginVertical: scale(10),
  },
  heroBottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  heroTotalLabel: {
    fontSize: scale(10.5),
    fontWeight: '600',
    color: 'rgba(255,255,255,0.75)',
  },
  heroTotal: {
    fontSize: scale(20),
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: scale(2),
    letterSpacing: -0.3,
  },
  heroItemsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
    paddingHorizontal: scale(10),
    paddingVertical: scale(5),
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  heroItemsText: {
    fontSize: scale(10.5),
    fontWeight: '600',
    color: '#FFFFFF',
  },

  // Open sections (no boxes)
  section: {
    // marginTop: scale(26),
  },
  sectionTitle: {
    fontSize: scale(11.5),
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: '#94A3B8',
    marginVertical: scale(10),
    marginLeft: scale(2),
  },
  panel: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8EEF4',
    borderRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },

  // Timeline
  timelineBody: {
    paddingTop: scale(2),
  },
  stepRow: {
    flexDirection: 'row',
  },
  stepIndicatorCol: {
    width: scale(30),
    alignItems: 'center',
  },
  stepCircle: {
    width: scale(26),
    height: scale(26),
    borderRadius: scale(14),
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
    ...shadows.small,
  },
  stepCircleCurrent: {
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: '#DCEAF7',
  },
  stepCircleUpcoming: {
    backgroundColor: '#E2E8F0',
  },
  stepCircleCancelled: {
    backgroundColor: '#DC2626',
    borderWidth: 3,
    borderColor: '#FEE2E2',
  },
  lineTrack: {
    width: scale(2),
    flex: 1,
    backgroundColor: '#E2ECF3',
    borderRadius: scale(2),
    overflow: 'hidden',
    marginVertical: scale(2),
  },
  lineFill: {
    width: scale(2),
    height: '100%',
    backgroundColor: '#16A34A',
    transformOrigin: 'top',
  },
  stepContent: {
    flex: 1,
    paddingLeft: spacing.md,
    paddingTop: scale(2),
  },
  stepContentSpaced: {
    paddingBottom: scale(20),
  },
  stepTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
  },
  stepTitle: {
    fontSize: scale(12),
    fontWeight: '700',
    color: '#0F172A',
  },
  stepTitleCurrent: {
    color: colors.primaryDark,
    fontWeight: '800',
  },
  stepTitleUpcoming: {
    color: '#94A3B8',
    fontWeight: '600',
  },
  stepTitleCancelled: {
    color: '#DC2626',
  },
  currentPill: {
    paddingHorizontal: scale(7),
    paddingVertical: scale(2),
    borderRadius: radius.pill,
    backgroundColor: '#EFF6FF',
  },
  currentPillText: {
    fontSize: scale(8.5),
    fontWeight: '800',
    letterSpacing: 0.6,
    color: '#0284C7',
  },
  stepTime: {
    fontSize: scale(10.5),
    fontWeight: '500',
    color: '#64748B',
    marginTop: scale(3),
  },
  stepNote: {
    fontSize: scale(10),
    color: '#94A3B8',
    marginTop: scale(2),
  },
  stepTextUpcoming: {
    color: '#CBD5E1',
  },
  stepTimeCancelled: {
    color: '#DC2626',
  },

  // Items
  itemsList: {
    gap: scale(10),
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(11),
    backgroundColor: colors.surface,
    borderRadius: scale(14),
    borderWidth: 1,
    borderColor: colors.border,
    padding: scale(10),
  },
  itemImgWrap: {
    width: scale(64),
    height: scale(68),
    borderRadius: scale(12),
    borderWidth: 1,
    borderColor: colors.borderLight,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    padding: scale(4),
    overflow: 'hidden',
  },
  itemImg: {
    width: '100%',
    height: '100%',
  },
  itemInfo: {
    flex: 1,
    minWidth: 0,
    gap: scale(4),
  },
  itemName: {
    fontSize: scale(12.5),
    fontWeight: '600',
    color: colors.text,
    lineHeight: scale(17),
    letterSpacing: -0.2,
  },
  itemPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: scale(7),
    minWidth: 0,
  },
  itemLineTotal: {
    fontSize: scale(13.5),
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: -0.3,
    flexShrink: 0,
  },
  itemMrp: {
    fontSize: scale(11),
    fontWeight: '600',
    color: colors.textMuted,
    textDecorationLine: 'line-through',
    flexShrink: 0,
  },
  itemPackInline: {
    fontSize: scale(10.5),
    fontWeight: '600',
    color: colors.textSecondary,
    flexShrink: 1,
  },
  itemSavingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: scale(5),
    rowGap: scale(2),
  },
  itemSavingsText: {
    fontSize: scale(10.5),
    fontWeight: '700',
    color: colors.success,
    flexShrink: 1,
  },
  itemSavingsSeparator: {
    color: colors.textMuted,
    fontWeight: '600',
  },
  itemMeta: {
    fontSize: scale(10.5),
    color: colors.textMuted,
  },
  emptyItemsText: {
    fontSize: scale(12.5),
    color: '#94A3B8',
    textAlign: 'center',
    paddingVertical: spacing.md,
  },

  // Summary
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: scale(5),
  },
  summaryLabel: {
    fontSize: scale(12.5),
    color: '#64748B',
  },
  summaryValue: {
    fontSize: scale(13),
    fontWeight: '600',
    color: '#0F172A',
  },
  discountValue: {
    color: '#059669',
    fontWeight: '700',
  },
  summarySubRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingLeft: scale(12),
    paddingVertical: scale(2),
  },
  summarySubLabel: {
    fontSize: scale(10.5),
    color: '#94A3B8',
  },
  summarySubValue: {
    fontSize: scale(11),
    fontWeight: '500',
    color: '#64748B',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#E7EDF3',
    marginVertical: scale(9),
  },
  summaryTotalLabel: {
    fontSize: scale(14),
    fontWeight: '700',
    color: '#0F172A',
  },
  summaryTotalValue: {
    fontSize: scale(17),
    fontWeight: '800',
    color: colors.primary,
  },

  // Address
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: scale(12),
  },
  addressIcon: {
    width: scale(34),
    height: scale(34),
    borderRadius: scale(17),
    backgroundColor: '#EAF3FB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addressText: {
    flex: 1,
    fontSize: scale(12.5),
    lineHeight: scale(19),
    color: '#475569',
  },
  deliveryInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(7),
    borderTopWidth: 1,
    borderTopColor: '#EDF1F6',
    marginTop: spacing.md,
    paddingTop: spacing.md,
  },
  deliveryInfoText: {
    flex: 1,
    fontSize: scale(11.5),
    fontWeight: '600',
    color: colors.textSecondary,
  },
  remarkText: {
    fontSize: scale(12.5),
    lineHeight: scale(19),
    color: '#475569',
  },

  // Loading / error state
  stateWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  stateIcon: {
    width: scale(72),
    height: scale(72),
    borderRadius: scale(36),
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  stateTitle: {
    fontSize: scale(16),
    fontWeight: '800',
    color: '#0F172A',
  },
  stateText: {
    marginTop: scale(6),
    fontSize: scale(12.5),
    lineHeight: scale(19),
    color: '#64748B',
    textAlign: 'center',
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
  retryText: {
    fontSize: scale(12.5),
    fontWeight: '700',
    color: '#FFFFFF',
  },
  invoiceAction: {
    marginTop: scale(15),
  },
  proformaHeaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: scale(14),
    borderRadius: radius.lg,
    marginBottom: scale(12),
    gap: scale(10),
    overflow: 'hidden',
    ...shadows.small,
  },
  proformaHeaderIcon: {
    width: scale(40),
    height: scale(40),
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  proformaHeaderTexts: {
    flex: 1,
  },
  proformaHeaderTitle: {
    fontSize: scale(13.5),
    fontWeight: '800',
    color: '#FFFFFF',
  },
  proformaHeaderSubtitle: {
    fontSize: scale(10.5),
    color: 'rgba(255,255,255,0.78)',
    marginTop: scale(2),
  },
  actionRequiredPill: {
    paddingHorizontal: scale(8),
    paddingVertical: scale(4),
    borderRadius: radius.pill,
    backgroundColor: '#FEF3C7',
  },
  actionRequiredText: {
    fontSize: scale(8.5),
    fontWeight: '800',
    color: '#B45309',
    letterSpacing: 0.4,
  },
  responseInfo: {
    padding: scale(12),
    borderRadius: radius.md,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: scale(10),
  },
  responseHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: scale(8),
  },
  responseInfoLabel: {
    fontSize: scale(10.5),
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  responseStatusPill: {
    paddingHorizontal: scale(9),
    paddingVertical: scale(4),
    borderRadius: radius.pill,
  },
  responseAcceptedPill: {
    backgroundColor: '#DCFCE7',
  },
  responseRejectedPill: {
    backgroundColor: '#FEE2E2',
  },
  responseStatusText: {
    fontSize: scale(9.5),
    fontWeight: '800',
    color: '#166534',
  },
  responseStatusTextRejected: {
    color: '#B91C1C',
  },
  responseDetailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: scale(12),
    marginTop: scale(9),
  },
  responseDetailLabel: {
    fontSize: scale(11),
    fontWeight: '700',
    color: '#94A3B8',
    width: scale(84),
  },
  responseDetailValue: {
    flex: 1,
    fontSize: scale(11.5),
    fontWeight: '600',
    color: '#0F172A',
    textAlign: 'right',
    lineHeight: scale(17),
  },
  remarkBlock: {
    marginTop: scale(14),
  },
  remarkLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: scale(8),
  },
  remarkLabel: {
    fontSize: scale(11.5),
    fontWeight: '800',
    color: '#0F172A',
  },
  remarkRule: {
    fontSize: scale(9),
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.5,
  },
  remarkInput: {
    marginTop: scale(8),
    minHeight: scale(76),
    borderWidth: 1,
    borderColor: '#DCE4EE',
    borderRadius: radius.md,
    paddingHorizontal: scale(12),
    paddingVertical: scale(10),
    fontSize: scale(12.5),
    color: colors.text,
    backgroundColor: '#FFFFFF',
    textAlignVertical: 'top',
  },
  remarkInputError: {
    borderColor: colors.danger,
    backgroundColor: '#FEF2F2',
  },
  remarkErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(5),
    marginTop: scale(5),
  },
  remarkErrorText: {
    fontSize: scale(10.5),
    fontWeight: '700',
    color: colors.danger,
  },
  remarkHint: {
    marginTop: scale(5),
    fontSize: scale(10),
    color: colors.textMuted,
  },
  responseDivider: {
    height: 1,
    backgroundColor: '#E6ECF3',
    marginTop: scale(16),
  },
  responseStepTitle: {
    marginTop: scale(12),
    fontSize: scale(11),
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  busyBanner: {
    marginTop: scale(10),
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
    paddingHorizontal: scale(12),
    paddingVertical: scale(10),
    borderRadius: radius.md,
    backgroundColor: colors.primaryLight,
  },
  busyBannerText: {
    flex: 1,
    fontSize: scale(11.5),
    fontWeight: '700',
    color: colors.primary,
  },
  actionRow: {
    flexDirection: 'row',
    gap: scale(10),
    marginTop: scale(12),
  },
  actionBtn: {
    flex: 1,
    height: scale(40),
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(7),
  },
  acceptBtn: {
    backgroundColor: colors.success,
    shadowColor: colors.success,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 5,
    elevation: 2,
  },
  rejectBtn: {
    backgroundColor: colors.danger,
    shadowColor: colors.danger,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 2,
  },
  actionBtnDisabled: {
    opacity: 0.55,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: scale(12.5),
    fontWeight: '800',
  },
  sendBackBox: {
    marginTop: scale(14),
    padding: scale(12),
    borderRadius: radius.md,
    backgroundColor: '#F4F8FC',
    borderWidth: 1,
    borderColor: '#DCE7F3',
  },
  sendBackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
  },
  sendBackTitle: {
    fontSize: scale(11.5),
    fontWeight: '800',
    color: colors.primary,
  },
  sendBackText: {
    marginTop: scale(4),
    fontSize: scale(10.5),
    lineHeight: scale(16),
    color: colors.textSecondary,
  },
  sendBackBtn: {
    marginTop: scale(10),
  },

  approvalBanner: {
    marginTop: scale(10),
    backgroundColor: '#FEF3C7',
    borderRadius: scale(8),
    paddingHorizontal: scale(10),
    paddingVertical: scale(8),
  },
  approvalBannerText: {
    fontSize: scale(11),
    fontWeight: '700',
    color: '#B45309',
  },
});

export default OrderDetailsScreen;

