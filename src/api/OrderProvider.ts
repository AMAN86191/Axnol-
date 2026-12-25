import api from './axiosConfig';
import {cachedRequest, invalidateRequests} from './requestCache';

export interface ConfirmOrderItem {
  product_id: number;
  rate_chart_id: number;
  qty: number;
}

export interface ConfirmOrderPayload {
  items?: ConfirmOrderItem[];
  address_id?: number | string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  company_name?: string;
  phone?: string;
  remark?: string;
  coupon_code?: string;
}

export interface ConfirmedOrderItem {
  product_id: number;
  product_name: string;
  rate_chart_id: number;
  size: string;
  qty: number;
  unit_price: number;
  line_total: number;
}

export interface ConfirmedOrder {
  id: number;
  invoice_number: string;
  status: string;
  payment_status: string;
  subtotal?: number;
  gst_rate?: number;
  gst_amount?: number;
  total_amount: number;
  discount_total?: number;
  awaiting_approval?: boolean;
  total_qty: number;
  items: ConfirmedOrderItem[];
  created_at?: string;
  user_id?: number;
  remark?: string;
  company_name?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  updated_at?: string;
}

export interface ConfirmOrderResponse {
  status?: boolean;
  message?: string;
  data?: {
    order?: ConfirmedOrder;
  };
}

export interface OrderCharge {
  label?: string;
  amount?: number;
}

export interface OrderExtraDiscount {
  type?: string;
  value?: number;
  amount?: number;
}

export interface OrderGstLine {
  label?: string;
  amount?: number;
}

export interface OrderSummary {
  list_total?: number;
  offer_discount?: number;
  products_total?: number;
  extra_discount?: number;
  delivery_total?: number;
  taxable_amount?: number;
  gst_rate?: number;
  gst_amount?: number;
  gst_lines?: OrderGstLine[];
  extra_charges_total?: number;
  round_off?: number;
  total_savings?: number;
  total_amount?: number;
}

export interface OrderDeliveryInfo {
  terms?: string | null;
  location?: string | null;
  transporter?: string | null;
  vehicle_no?: string | null;
}

export interface OrderReferences {
  payment_terms?: string | null;
  buyer_order_no?: string | null;
  buyer_order_date?: string | null;
  dispatch_date?: string | null;
}

export interface OrderDiscountPart {
  label?: string | null;
  type?: string | null;
  value?: number | string | null;
  amount?: number | string | null;
}

export interface OrderItemRecord {
  productId: number;
  productName: string;
  rateChartId?: string | number | null;
  size?: string;
  description?: string | null;
  packages?: string | null;
  hsnCode?: string | null;
  unit?: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  originalPrice?: number | null;
  discountLabel?: string | null;
  discountParts?: OrderDiscountPart[] | null;
  discount?: number;
  image?: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  invoicePdfUrl?: string;
  invoice_pdf_url?: string;
  canRespond: boolean;
  source?: string;
  couponCode?: string | null;
  extraDiscount?: OrderExtraDiscount | null;
  deliveryCharges: OrderCharge[];
  extraCharges: OrderCharge[];
  summary?: OrderSummary | null;
  delivery?: OrderDeliveryInfo | null;
  references?: OrderReferences | null;
  dealerResponse?: string | null;
  dealerRemark?: string | null;
  respondedAt?: string | null;
  country?: string;
  status: string;
  paymentStatus: string;
  subtotal: number;
  gstRate: number;
  gstAmount: number;
  totalAmount: number;
  discountTotal: number;
  awaitingApproval: boolean;
  totalQty: number;
  items: OrderItemRecord[];
  createdAt?: string;
  updatedAt?: string;
  userId?: number;
  remark?: string;
  companyName?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

const toNumber = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const toText = (value: unknown, fallback = ''): string => {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
  return text || fallback;
};

const getPackSizeLabel = (raw: any, product: any): string => {
  const unit = toText(
    raw?.unit ?? raw?.product_unit ?? raw?.uom ?? product?.unit,
  );
  const explicitSize = toText(
    raw?.size ??
      raw?.packSize ??
      raw?.pack_size_label ??
      product?.size ??
      product?.packSize,
  );
  const sizeValue =
    raw?.product_size ??
    raw?.productSize ??
    raw?.pack_size ??
    raw?.packSize ??
    product?.product_size ??
    product?.productSize ??
    product?.pack_size ??
    product?.packSize;

  if (sizeValue !== undefined && sizeValue !== null) {
    const sizeText = String(sizeValue).trim();
    if (sizeText) {
      if (!unit) {
        if (explicitSize && explicitSize !== sizeText) {
          return explicitSize.toLowerCase().includes(sizeText.toLowerCase())
            ? explicitSize
            : `${sizeText} ${explicitSize}`;
        }
        return explicitSize || sizeText;
      }
      return sizeText.toLowerCase().includes(unit.toLowerCase())
        ? sizeText
        : `${sizeText} ${unit}`;
    }
  }

  return explicitSize || unit;
};

const normalizeOrderItem = (raw: any): OrderItemRecord => {
  const product = raw?.product ?? raw?.product_detail ?? {};
  const qty = toNumber(raw?.qty ?? raw?.quantity) || 1;
  const unitPrice = toNumber(
    raw?.unit_price ?? raw?.unitPrice ?? raw?.price ?? product?.price,
  );
  const lineTotal =
    toNumber(raw?.line_total ?? raw?.lineTotal ?? raw?.total) ||
    unitPrice * qty;

  const originalRaw = raw?.original_price ?? raw?.originalPrice;
  const originalPriceVal = originalRaw !== undefined && originalRaw !== null && originalRaw !== '' ? toNumber(originalRaw) : null;
  return {
    productId: toNumber(
      raw?.product_id ?? raw?.productId ?? product?.id,
    ),
    productName: toText(
      raw?.product_name ??
        raw?.productName ??
        raw?.name ??
        product?.name,
      'Product',
    ),
    rateChartId:
      raw?.rate_chart_id ??
      raw?.rateChartId ??
      raw?.rate_chart?.id ??
      null,
    size: getPackSizeLabel(raw, product),
    description: toText(raw?.description, '') || null,
    packages: toText(raw?.packages, '') || null,
    hsnCode: toText(raw?.hsn_code ?? raw?.hsnCode, '') || null,
    unit: toText(raw?.unit ?? product?.unit, ''),
    qty,
    unitPrice,
    lineTotal,
    originalPrice: originalPriceVal && originalPriceVal > unitPrice ? originalPriceVal : (originalPriceVal ?? null),
    discountLabel: toText(raw?.discount_label ?? raw?.discountLabel, '') || null,
    discountParts: Array.isArray(raw?.discount_parts ?? raw?.discountParts)
      ? raw.discount_parts ?? raw.discountParts
      : null,
    discount: toNumber(raw?.discount ?? raw?.discount_amount),
    image: toText(
      raw?.image ??
        raw?.thumbnail_url ??
        raw?.thumbnailUrl ??
        product?.thumbnail_url ??
        product?.thumbnailUrl ??
        product?.image_urls?.[0] ??
        product?.imageUrls?.[0],
      '',
    ),
  };
};

const normalizeOrder = (raw: any): OrderRecord => {
  const rawItems = raw?.items ?? raw?.order_items ?? raw?.orderItems ?? [];
  const items = Array.isArray(rawItems)
    ? rawItems.map(normalizeOrderItem)
    : [];
  const itemsQty = items.reduce((sum, item) => sum + item.qty, 0);
  const itemsTotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const orderId = raw?.id ?? raw?.order_id ?? raw?.orderId;

  return {
    id: toText(orderId),
    orderNumber: toText(
      raw?.invoice_number ??
        raw?.invoiceNumber ??
        raw?.invoice_no ??
        raw?.orderNumber ??
        raw?.order_number ??
        raw?.order_no,
      orderId ? `#${orderId}` : 'Order',
    ),
    invoicePdfUrl: toText(
      raw?.invoice_pdf_url ?? raw?.invoicePdfUrl ?? raw?.invoice_url,
      '',
    ),
    invoice_pdf_url: toText(
      raw?.invoice_pdf_url ?? raw?.invoicePdfUrl ?? raw?.invoice_url,
      '',
    ),
    canRespond: Boolean(raw?.can_respond ?? raw?.canRespond),
    source: toText(raw?.source, ''),
    couponCode: raw?.coupon_code ?? raw?.couponCode ?? null,
    extraDiscount: raw?.extra_discount ?? raw?.extraDiscount ?? null,
    deliveryCharges: Array.isArray(raw?.delivery_charges)
      ? raw.delivery_charges
      : Array.isArray(raw?.deliveryCharges)
        ? raw.deliveryCharges
        : [],
    extraCharges: Array.isArray(raw?.extra_charges)
      ? raw.extra_charges
      : Array.isArray(raw?.extraCharges)
        ? raw.extraCharges
        : [],
    summary: raw?.summary ?? null,
    delivery: raw?.delivery ?? null,
    references: raw?.references ?? null,
    dealerResponse: raw?.dealer_response ?? raw?.dealerResponse ?? null,
    dealerRemark: raw?.dealer_remark ?? raw?.dealerRemark ?? null,
    respondedAt: raw?.responded_at ?? raw?.respondedAt ?? null,
    country: toText(raw?.country, ''),
    status: toText(raw?.status, 'pending'),
    paymentStatus: toText(
      raw?.payment_status ?? raw?.paymentStatus ?? raw?.payment,
      'unpaid',
    ),
    subtotal:
      raw?.subtotal !== undefined && raw?.subtotal !== null
        ? toNumber(raw.subtotal)
        : itemsTotal,
    gstRate: toNumber(raw?.gst_rate ?? raw?.gstRate),
    gstAmount: toNumber(raw?.gst_amount ?? raw?.gstAmount),
    totalAmount:
      toNumber(
        raw?.total_amount ??
          raw?.totalAmount ??
          raw?.total ??
          raw?.amount,
      ) || itemsTotal,
    discountTotal: toNumber(raw?.discount_total ?? raw?.discountTotal),
    awaitingApproval: Boolean(raw?.awaiting_approval ?? raw?.awaitingApproval),
    totalQty:
      toNumber(raw?.total_qty ?? raw?.totalQty ?? raw?.qty) || itemsQty,
    items,
    createdAt: raw?.created_at ?? raw?.createdAt,
    updatedAt: raw?.updated_at ?? raw?.updatedAt,
    userId:
      raw?.user_id != null || raw?.userId != null
        ? toNumber(raw?.user_id ?? raw?.userId)
        : undefined,
    remark: toText(raw?.remark ?? raw?.message, ''),
    companyName: toText(
      raw?.company_name ?? raw?.companyName ?? raw?.company,
      '',
    ),
    phone: toText(raw?.phone, ''),
    email: toText(raw?.email, ''),
    address: toText(raw?.address, ''),
    city: toText(raw?.city, ''),
    state: toText(raw?.state, ''),
    pincode: toText(raw?.pincode, ''),
  };
};

const findOrderList = (node: any, depth = 0): any[] => {
  if (Array.isArray(node)) return node;
  if (!node || typeof node !== 'object' || depth > 5) return [];

  for (const key of ['orders', 'items', 'data', 'results']) {
    if (node[key] !== undefined) {
      const found = findOrderList(node[key], depth + 1);
      if (found.length > 0) return found;
    }
  }
  return [];
};

export const getOrders = async (force = false): Promise<OrderRecord[]> => {
  try {
    return await cachedRequest({
      resource: '/orders',
      force,
      request: async () => {
        const response = await api.get('/orders');
        console.log('response get order api', response);
        return findOrderList(response.data).map(normalizeOrder);
      },
    });
  } catch (error: any) {
    const data = error.response?.data ?? { message: error.message };
    throw data;
  }
};

export const getOrderById = async (
  orderId: string | number,
  force = false,
): Promise<OrderRecord> => {
  try {
    return await cachedRequest({
      resource: `/orders/${orderId}`,
      force,
      request: async () => {
        const response = await api.get(`/orders/${orderId}`);
        console.log(
          `[ORDER DETAILS RAW API RESPONSE] GET /orders/${orderId}:`,
          JSON.stringify(response.data, null, 2),
        );
        const payload = response.data?.data ?? response.data;
        const raw =
          payload?.order ?? payload?.data?.order ?? payload?.data ?? payload;
        console.log('[ORDER DETAILS RAW ROW]', JSON.stringify(raw, null, 2));

        if (!raw || typeof raw !== 'object') {
          throw { message: 'Order not found' };
        }
        return normalizeOrder(raw);
      },
    });
  } catch (error: any) {
    const data = error.response?.data ?? { message: error.message };
    throw data;
  }
};

export const confirmOrder = async (
  payload: ConfirmOrderPayload,
): Promise<ConfirmOrderResponse> => {
  try {
    const response = await api.post('/orders/confirm', payload);
    console.log(
      '[Order API] POST /orders/confirm response:',
      JSON.stringify(response.data, null, 2),
    );
    invalidateRequests('/orders');
    // Placing an order empties the server-side cart.
    invalidateRequests('/cart');
    return response.data;
  } catch (error: any) {
    const data = error.response?.data ?? { message: error.message };
    throw data;
  }
};

export const respondToOrder = async (
  orderId: string | number,
  payload: {response: 'accepted' | 'rejected'; remark?: string},
): Promise<{order?: OrderRecord; message?: string; status?: boolean}> => {
  try {
    const response = await api.post(`/orders/${orderId}/respond`, payload);
    console.log('[Order API] POST /orders/respond response:', response.data);
    invalidateRequests('/orders');
    invalidateRequests(`/orders/${orderId}`);
    const data = response.data?.data ?? response.data;
    const raw = data?.order ?? data?.data?.order ?? data?.data ?? data;
    return {
      status: response.data?.status,
      message: response.data?.message,
      order: raw && typeof raw === 'object' ? normalizeOrder(raw) : undefined,
    };
  } catch (error: any) {
    const data = error.response?.data ?? {message: error.message};
    throw data;
  }
};

export const sendOrderToAdmin = async (
  orderId: string | number,
  payload: {remark?: string},
): Promise<{message?: string; status?: boolean}> => {
  try {
    console.log('[Order API] Sending order to admin:', orderId, payload);
    const response = await api.post(`/orders/${orderId}/send-to-admin`, payload);
    console.log('[Order API] POST /orders/send-to-admin response:', response.data);
    invalidateRequests('/orders');
    invalidateRequests(`/orders/${orderId}`);
    return {
      status: response.data?.status,
      message: response.data?.message,
    };
  } catch (error: any) {
    const data = error.response?.data ?? {message: error.message};
    throw data;
  }
};

export const getOrderInvoiceUrl = (orderId: string | number): string =>
  `/orders/${orderId}/invoice`;
