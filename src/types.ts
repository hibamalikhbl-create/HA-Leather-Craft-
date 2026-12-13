export type Currency = 'USD' | 'PKR';

export type ProductCategory =
  | 'Hand Bags'
  | 'Backpacks'
  | 'Laptop Bags'
  | 'Sling Bags'
  | 'Travel Bags'
  | 'Briefcases'
  | 'Clutches'
  | 'Men Wallets'
  | 'Card Cases'
  | 'Belts'
  | 'Accessories'
  | 'Pouches'
  | 'Aprons'
  | 'Finery Bags'
  | 'Eid Special'
  | 'Gift Sets'
  | 'Jackets & Coats';

export interface Product {
  id: string;
  name: string;
  seoTitle?: string;
  seoCaption?: string;
  category: ProductCategory;
  leatherGrade: string;
  pkr: number;
  usd: number;
  image: string;
  cutoutImage?: string;
  galleryImages?: string[];
  imageFit?: 'contain' | 'cover';
  description: string;
  optionLabel: string;
  options: string[];
  finishes: string[];
  tag?: string;
  soldOut?: boolean;
  supportsMonogram: boolean;
  customSlot?: 'bag' | 'wallet' | 'accessory';
}

export interface RunwayPin {
  slot: 1 | 2 | 3;
  productId: string;
  left: number;
  top: number;
}

export interface RunwayBagAnchor {
  left: number;
  top: number;
  widthPct: number;
  rotateDeg?: number;
}

export interface RunwayLook {
  id: string;
  index: number;
  numberLabel: string;
  name: string;
  subtitle: string;
  description: string;
  modelImage: string;
  bagAnchor: RunwayBagAnchor;
  pins: RunwayPin[];
  bundleDiscountPercent: number;
}

export interface CustomLookSelection {
  id: string;
  title: string;
  baseLookId: string;
  bagId: string;
  walletId: string;
  accessoryId: string;
  leatherFinish: string;
  stitchTone: string;
  hardwareFinish: string;
  packaging: string;
  monogram: string;
  customNotes?: string;
  createdAt: string;
}

export interface CartItem {
  cartKey: string;
  productId: string;
  name: string;
  category: ProductCategory;
  image: string;
  option: string;
  finish?: string;
  stitchTone?: string;
  packaging?: string;
  monogram?: string;
  quantity: number;
  unitPkr: number;
  unitUsd: number;
  bundleGroupId?: string;
  bundleGroupTitle?: string;
  discountPercent?: number;
}

export interface ShippingDetails {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  postalCode: string;
  deliveryNotes?: string;
}

export type PaymentMethod = 'card' | 'express' | 'cod';

export interface PaymentSummary {
  method: PaymentMethod;
  brand?: string;
  last4?: string;
  reference: string;
  status: 'authorized' | 'cod_pending';
}

export interface OrderTrackingEvent {
  stage: number;
  title: string;
  location: string;
  detail: string;
  timestamp: string;
  completed: boolean;
  current: boolean;
}

export interface OrderRecord {
  orderNumber: string;
  trackingCode: string;
  courier: string;
  status: 'confirmed' | 'crafting' | 'quality_check' | 'dispatched' | 'delivered';
  createdAt: string;
  estimatedDelivery: string;
  currency: Currency;
  items: CartItem[];
  subtotalPkr: number;
  discountPkr: number;
  shippingPkr: number;
  totalPkr: number;
  subtotalUsd: number;
  discountUsd: number;
  shippingUsd: number;
  totalUsd: number;
  shipping: ShippingDetails;
  payment: PaymentSummary;
  events: OrderTrackingEvent[];
}

export interface LookbookProject {
  id: string;
  projectCode: string;
  title: string;
  clientLabel: string;
  clientCity: string;
  commissionYear: string;
  categoryFocus: 'Bespoke Outerwear' | 'Handbags & Executive';
  leatherSpec: string;
  heroImage: string;
  secondaryImage?: string;
  seoTitle: string;
  caption: string;
  featuredProductIds: string[];
  bundleDiscountPercent: number;
}

export type PageRoute =
  | '/'
  | '/runway'
  | '/lookbook'
  | '/shop'
  | '/about'
  | '/track-order'
  | '/contact';

export type ClientAgentAction =
  | { type: 'navigate'; route: PageRoute }
  | { type: 'addToBag'; item: CartItem; toastMessage?: string }
  | { type: 'addCustomLookToBag'; items: CartItem[]; lookTitle: string; openCheckout?: boolean }
  | {
      type: 'loadCustomLook';
      bagId: string;
      walletId: string;
      accessoryId: string;
      leatherFinish?: string;
      stitchTone?: string;
      hardwareFinish?: string;
      packaging?: string;
      monogram?: string;
      title?: string;
    }
  | { type: 'selectRunwayLook'; lookId: string }
  | { type: 'trackOrder'; orderNumber: string }
  | { type: 'openBag' }
  | { type: 'openCheckout' }
  | { type: 'showToast'; message: string };

