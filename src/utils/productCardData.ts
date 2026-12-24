import {ProductCardData} from '../components/ui/ProductCard';

export const getRateChartId = (
  rateChart: any,
): string | number | undefined => {
  const id =
    rateChart?.rate_chart_id ??
    rateChart?.rateChartId ??
    rateChart?.rate_chart?.id ??
    rateChart?.id;
  if (id === undefined || id === null) {
    return undefined;
  }
  if (typeof id === 'number') {
    return id;
  }
  const value = String(id).trim();
  return value || undefined;
};

const toNum = (v: unknown): number | undefined => {
  if (v === undefined || v === null || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

export const getProductPrice = (product: any): number => {
  const rateCharts = product?.rate_charts;
  if (Array.isArray(rateCharts) && rateCharts.length > 0) {
    const first = rateCharts[0];
    const finalPrice = toNum(first?.final_price);
    if (finalPrice !== undefined) return finalPrice;
    const price =
      first?.price ??
      first?.rate ??
      first?.amount ??
      first?.selling_price ??
      first?.dealer_price ??
      first?.mrp_price ??
      first?.mrp ??
      first?.list_price ??
      0;
    return Number(price) || 0;
  }
  const finalPrice = toNum(product?.final_price);
  if (finalPrice !== undefined) return finalPrice;
  return Number(product?.price ?? product?.selling_price ?? 0) || 0;
};

export const getProductUnitAndQty = (
  product: any,
): {unit: string; qty?: number | string} => {
  const rateCharts = product?.rate_charts;
  if (Array.isArray(rateCharts) && rateCharts.length > 0) {
    const first = rateCharts[0];
    const unit =
      first?.unit ??
      first?.pack_size_unit ??
      first?.packing_unit ??
      first?.uom ??
      first?.unit_name ??
      product?.unit;
    const qty =
      first?.qty ??
      first?.quantity ??
      first?.pack_size ??
      first?.pack_qty ??
      first?.min_qty ??
      product?.qty ??
      product?.quantity;
    return {
      unit: unit ? String(unit).trim() : 'Unit',
      qty: qty !== undefined && qty !== null && qty !== '' ? qty : undefined,
    };
  }
  return {
    unit: product?.unit ? String(product.unit).trim() : 'Unit',
    qty: product?.qty ?? product?.quantity,
  };
};

export const getProductSize = (product: any): string | undefined => {
  const rateCharts = product?.rate_charts;
  if (Array.isArray(rateCharts) && rateCharts.length > 0) {
    const first = rateCharts[0];
    const explicitSize = first?.size ?? first?.packSize;
    if (
      explicitSize !== undefined &&
      explicitSize !== null &&
      String(explicitSize).trim()
    ) {
      return String(explicitSize).trim();
    }
    if (first?.unit !== undefined && first?.unit !== null && String(first.unit).trim()) {
      return String(first.unit).trim();
    }
    return undefined;
  }
  const directSize = product?.size;
  if (
    directSize !== undefined &&
    directSize !== null &&
    String(directSize).trim()
  ) {
    return String(directSize).trim();
  }
  return undefined;
};

const formatDiscountValue = (v: unknown): string | undefined => {
  const n = toNum(v);
  if (n === undefined) return undefined;
  return String(Number(n.toFixed(2)));
};

export const getDiscountBadgeLabel = (...sources: any[]): string | undefined => {
  const list = sources.filter(Boolean);
  for (const src of list) {
    const type = String(src?.discount_type ?? '').toLowerCase();
    const value = formatDiscountValue(src?.discount_value);
    if (value) {
      if (type === 'flat' || type === 'amount' || type === 'fixed') {
        return `₹${value} off`;
      }
      if (type === 'percent' || type === 'percentage') {
        return `${value}% off`;
      }
    }
  }
  for (const src of list) {
    const label = src?.discount_label;
    if (label !== undefined && label !== null && String(label).trim()) {
      return String(label).trim();
    }
  }
  return undefined;
};

export const toProductCardData = (
  product: any,
  fallbackId?: string | number,
): ProductCardData & {code: string; image: string} => {
  const {unit, qty} = getProductUnitAndQty(product);
  const firstRateChart = Array.isArray(product?.rate_charts)
    ? product.rate_charts[0]
    : null;
  const listPrice = toNum(firstRateChart?.price ?? product?.price);
  const finalPrice = toNum(firstRateChart?.final_price ?? product?.final_price);
  const hasDiscount = listPrice !== undefined && finalPrice !== undefined && finalPrice < listPrice;
  const displayPrice = finalPrice ?? listPrice ?? getProductPrice(product);
  const discountLabel = getDiscountBadgeLabel(firstRateChart, product);
  return {
    id: String(product?.id ?? fallbackId ?? ''),
    name: product?.name ?? '',
    code:
      product?.category?.title ??
      product?.category?.name ??
      product?.sub_category?.title ??
      product?.sub_category?.name ??
      '',
    image:
      product?.thumbnail_url ??
      product?.image_urls?.[0] ??
      'product_generic',
    price: displayPrice,
    mrp: hasDiscount ? listPrice : undefined,
    discountLabel: hasDiscount ? (discountLabel || undefined) : undefined,
    unit,
    qty,
    size: getProductSize(product),
    rateChartId: getRateChartId(firstRateChart),
  };
};
