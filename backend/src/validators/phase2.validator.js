import { AppError } from '../utils/apiResponse.js';

export function assertPositiveInt(value, fieldName, { min = 1, max = 1000 } = {}) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < min || num > max) {
    throw new AppError(`${fieldName} must be a whole number between ${min} and ${max}.`, 400, 'VALIDATION_ERROR');
  }
  return num;
}

export function assertPositiveNumber(value, fieldName, { min = 1, max = 50000000 } = {}) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) {
    throw new AppError(`${fieldName} must be a valid number between ${min} and ${max}.`, 400, 'VALIDATION_ERROR');
  }
  return Math.round(num * 100) / 100;
}

export function assertNonEmptyString(value, fieldName, { minLen = 2, maxLen = 500 } = {}) {
  const str = String(value || '').trim();
  if (str.length < minLen || str.length > maxLen) {
    throw new AppError(`${fieldName} must be between ${minLen} and ${maxLen} characters.`, 400, 'VALIDATION_ERROR');
  }
  return str;
}

export function validateAddressPayload(body) {
  const label = assertNonEmptyString(body.label || 'Delivery Address', 'Label', { minLen: 2, maxLen: 60 });
  const recipientName = assertNonEmptyString(body.recipientName, 'Recipient name', { minLen: 2, maxLen: 120 });
  const phone = assertNonEmptyString(body.phone, 'Phone number', { minLen: 6, maxLen: 32 });
  const city = assertNonEmptyString(body.city, 'City', { minLen: 2, maxLen: 80 });
  const streetAddress = assertNonEmptyString(body.streetAddress, 'Street address', { minLen: 5, maxLen: 255 });
  const isDefault = Boolean(body.isDefault);
  return { label, recipientName, phone, city, streetAddress, isDefault };
}

export function validateOrderCreatePayload(body) {
  const allowedMethods = ['cod', 'bkash', 'nagad', 'online_card'];
  const rawMethod = String(body.paymentMethod || 'cod').toLowerCase().trim();
  const methodMap = {
    'cash on delivery': 'cod',
    cod: 'cod',
    bkash: 'bkash',
    'bkash online': 'bkash',
    nagad: 'nagad',
    'nagad online': 'nagad',
    online_card: 'online_card',
    card: 'online_card',
  };
  const paymentMethod = methodMap[rawMethod] || (allowedMethods.includes(rawMethod) ? rawMethod : null);
  if (!paymentMethod) {
    throw new AppError('Unsupported payment method.', 400, 'VALIDATION_ERROR');
  }

  const deliveryMethod = ['courier', 'pickup', 'express_bus'].includes(body.deliveryMethod)
    ? body.deliveryMethod
    : 'courier';

  const addressId = body.addressId ? Number(body.addressId) : null;
  const deliveryAddress = body.deliveryAddress ? String(body.deliveryAddress).trim() : '';
  const shippingCity = body.shippingCity ? String(body.shippingCity).trim() : '';
  const recipientName = body.recipientName ? String(body.recipientName).trim() : '';
  const recipientPhone = body.recipientPhone ? String(body.recipientPhone).trim() : '';
  const notes = body.notes ? String(body.notes).trim().slice(0, 500) : null;

  return {
    paymentMethod,
    deliveryMethod,
    addressId,
    deliveryAddress,
    shippingCity,
    recipientName,
    recipientPhone,
    notes,
  };
}

export function validateProductListingPayload(body, { isPatch = false } = {}) {
  const data = {};

  if (!isPatch || body.name !== undefined) {
    data.name = assertNonEmptyString(body.name, 'Product name', { minLen: 3, maxLen: 220 });
  }
  if (body.nameBn !== undefined) {
    data.nameBn = body.nameBn ? String(body.nameBn).trim().slice(0, 220) : null;
  }
  if (!isPatch || body.partNumber !== undefined) {
    data.partNumber = assertNonEmptyString(body.partNumber, 'OEM / Part number', { minLen: 2, maxLen: 100 });
  }
  if (!isPatch || body.machineType !== undefined) {
    data.machineType = assertNonEmptyString(body.machineType, 'Machine type', { minLen: 2, maxLen: 64 });
  }
  if (!isPatch || body.brand !== undefined) {
    data.brand = assertNonEmptyString(body.brand, 'Brand', { minLen: 2, maxLen: 64 }).toLowerCase();
  }
  if (!isPatch || body.model !== undefined) {
    data.model = assertNonEmptyString(body.model, 'Compatible model', { minLen: 1, maxLen: 120 });
  }
  if (!isPatch || body.subsystem !== undefined) {
    data.subsystem = assertNonEmptyString(body.subsystem || body.category || 'engine', 'Part category', {
      minLen: 2,
      maxLen: 64,
    });
  }
  if (!isPatch || body.condition !== undefined) {
    const cond = String(body.condition || 'new').toLowerCase();
    if (!['new', 'used'].includes(cond)) {
      throw new AppError('Condition must be either new or used.', 400, 'VALIDATION_ERROR');
    }
    data.condition = cond;
  }
  if (body.conditionDescription !== undefined) {
    data.conditionDescription = body.conditionDescription
      ? String(body.conditionDescription).trim().slice(0, 500)
      : null;
  }
  if (!isPatch || body.price !== undefined) {
    data.price = assertPositiveNumber(body.price, 'Price', { min: 10, max: 10000000 });
  }
  if (body.originalPrice !== undefined && body.originalPrice !== null && body.originalPrice !== '') {
    data.originalPrice = assertPositiveNumber(body.originalPrice, 'Original price', { min: 10, max: 10000000 });
  }
  if (!isPatch || body.stockCount !== undefined) {
    data.stockCount = assertPositiveInt(body.stockCount ?? 1, 'Stock quantity', { min: 0, max: 100000 });
  }
  if (body.lowStockThreshold !== undefined) {
    data.lowStockThreshold = assertPositiveInt(body.lowStockThreshold, 'Low stock threshold', { min: 1, max: 500 });
  }
  if (body.description !== undefined) {
    data.description = String(body.description || '').trim().slice(0, 4000);
  }
  if (body.location !== undefined) {
    data.location = String(body.location || '').trim().slice(0, 160);
  }
  if (body.sellerContact !== undefined) {
    data.sellerContact = String(body.sellerContact || '').trim().slice(0, 80);
  }
  if (body.specifications !== undefined && typeof body.specifications === 'object') {
    data.specifications = body.specifications;
  }
  if (Array.isArray(body.images)) {
    data.images = body.images.map((u) => String(u).trim()).filter(Boolean).slice(0, 8);
  }

  return data;
}

export function validateRarePartRequestPayload(body) {
  return {
    customerName: assertNonEmptyString(body.customerName, 'Your name', { minLen: 2, maxLen: 120 }),
    customerCity: assertNonEmptyString(body.customerCity, 'City', { minLen: 2, maxLen: 80 }),
    customerPhone: assertNonEmptyString(body.customerPhone, 'Phone number', { minLen: 6, maxLen: 32 }),
    machineType: assertNonEmptyString(body.machineType, 'Machine type', { minLen: 2, maxLen: 80 }),
    brand: assertNonEmptyString(body.brand, 'Vehicle brand', { minLen: 2, maxLen: 80 }),
    model: assertNonEmptyString(body.model, 'Vehicle model', { minLen: 1, maxLen: 120 }),
    partName: assertNonEmptyString(body.partName, 'Part name', { minLen: 2, maxLen: 200 }),
    partNumber: body.partNumber ? String(body.partNumber).trim().slice(0, 100) : null,
    description: body.description ? String(body.description).trim().slice(0, 2000) : null,
    referenceImageUrl: body.referenceImage ? String(body.referenceImage).trim().slice(0, 500) : null,
  };
}

export function validateOfferPayload(body) {
  return {
    price: assertPositiveNumber(body.price, 'Offer price', { min: 10, max: 10000000 }),
    availability: assertNonEmptyString(body.availability || 'In stock', 'Availability', { minLen: 2, maxLen: 140 }),
    deliveryDays: assertNonEmptyString(body.deliveryDays || '2-3 days', 'Delivery estimate', { minLen: 2, maxLen: 140 }),
    conditionNotes: body.condition ? String(body.condition).trim().slice(0, 255) : 'Verified Quality',
  };
}

export function validateReviewPayload(body, { isPatch = false } = {}) {
  const data = {};
  if (!isPatch || body.rating !== undefined) {
    data.rating = assertPositiveInt(body.rating, 'Rating', { min: 1, max: 5 });
  }
  if (!isPatch || body.comment !== undefined) {
    data.comment = assertNonEmptyString(body.comment, 'Review comment', { minLen: 3, maxLen: 2000 });
  }
  if (!isPatch && body.orderId !== undefined) {
    data.orderId = body.orderId ? String(body.orderId).trim().slice(0, 64) : null;
  }
  return data;
}
