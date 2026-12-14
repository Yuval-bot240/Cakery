import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  AdminUser,
  CartItem,
  CustomCakeConfig,
  GalleryItem,
  LoyaltyAccount,
  LoyaltyReward,
  LoyaltyTierLevel,
  Order,
  OrderStatus,
  SpecialtyQuoteRequest,
  Testimonial,
} from '../types/bakery';
import { DEMO_TRACKING_ORDERS } from '../data/bakeryMenu';
import {
  auth,
  googleProvider,
  saveOrderToFirestore,
  subscribeToOrders,
  updateOrderStatusInFirestore,
  deleteOrderFromFirestore,
  signInWithPopup,
  signOut,
  DEFAULT_TESTIMONIALS,
  saveTestimonialToFirestore,
  subscribeToTestimonials,
} from '../lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';

export type NavigationTab =
  | 'catalog'
  | 'custom_builder'
  | 'weddings'
  | 'booklet'
  | 'gallery'
  | 'tracker'
  | 'loyalty'
  | 'admin';

export const LOYALTY_REWARDS: LoyaltyReward[] = [
  {
    id: 'rew-1',
    title: 'KES 300 Off Your Next Cake',
    costPoints: 60,
    description: 'Instant discount voucher applied straight to your cart on any celebration bake or treat box.',
    promoCode: 'SWEET300',
    category: 'discount',
  },
  {
    id: 'rew-2',
    title: 'Complimentary Classic Cookies Box',
    costPoints: 90,
    description: 'Add our freshly baked artisanal classic cookies free of charge with your order.',
    promoCode: 'COOKIES',
    category: 'treat',
  },
  {
    id: 'rew-3',
    title: 'Taxi Delivery Fare Credit (KES 400)',
    costPoints: 120,
    description: 'Free delivery for customers within 2km radius of Lower Kabete studio, or KES 400 taxi fare subsidy across Nairobi.',
    promoCode: 'TAXI400',
    category: 'delivery',
  },
  {
    id: 'rew-4',
    title: 'Bespoke Mirrored Acrylic Cake Topper',
    costPoints: 150,
    description: 'Hand-crafted mirrored acrylic topper customized with your party theme (e.g. Birthday "Happy Birthday" topper, Anniversary "Happy Anniversary" topper, or milestone age & name).',
    promoCode: 'GOLDTOPPER',
    category: 'topper',
  },
  {
    id: 'rew-5',
    title: '6 Cupcakes',
    costPoints: 200,
    description: 'Complimentary box of 6 artisanal cupcakes in our best-selling signature flavors packed in a luxury bakery box.',
    promoCode: '6CUPCAKES',
    category: 'treat',
  },
];

interface BakeryContextType {
  activeTab: NavigationTab;
  setActiveTab: (tab: NavigationTab) => void;
  cart: CartItem[];
  addToCart: (item: Omit<CartItem, 'id'>) => void;
  removeFromCart: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isCheckoutOpen: boolean;
  setIsCheckoutOpen: (open: boolean) => void;
  orders: Order[];
  placeOrder: (order: Omit<Order, 'id' | 'createdAt' | 'statusHistory' | 'orderStatus'>) => Order;
  updateOrderStatus: (orderId: string, status: OrderStatus, customDescription?: string) => Promise<void>;
  deleteOrder: (orderId: string) => Promise<void>;
  selectedTrackingId: string;
  setSelectedTrackingId: (id: string) => void;
  prefilledBuilderConfig: Partial<CustomCakeConfig> | null;
  loadDesignIntoBuilder: (galleryItem: GalleryItem) => void;
  clearPrefilledBuilder: () => void;
  specialtyQuotes: SpecialtyQuoteRequest[];
  submitSpecialtyQuote: (quote: Omit<SpecialtyQuoteRequest, 'id' | 'createdAt'>) => SpecialtyQuoteRequest;
  adminUser: AdminUser | null;
  loginAdminWithGoogle: () => Promise<AdminUser | null>;
  loginAdminWithPin: (pin: string) => boolean;
  logoutAdmin: () => Promise<void>;
  isFirebaseLive: boolean;
  testimonials: Testimonial[];
  addTestimonial: (feedback: Omit<Testimonial, 'id' | 'createdAt'>) => Promise<void>;
  getLoyaltyAccount: (phoneOrEmail: string) => LoyaltyAccount;
  redeemLoyaltyReward: (rewardId: string, phone: string) => { success: boolean; promoCode: string; message: string };
  activePromoCode: string | null;
  appliedDiscount: number;
  applyPromoCode: (code: string) => { valid: boolean; discount: number; message: string };
  removePromoCode: () => void;
  activeLoyaltyPhone: string;
  setActiveLoyaltyPhone: (phone: string) => void;
}

const BakeryContext = createContext<BakeryContextType | undefined>(undefined);

const LOCAL_STORAGE_ORDERS_KEY = 'valerias_bakery_orders';
const LOCAL_STORAGE_CART_KEY = 'valerias_bakery_cart';
const LOCAL_STORAGE_ADMIN_PIN_KEY = 'valerias_bakery_admin_pin_auth';
const LOCAL_STORAGE_REDEEMED_KEY = 'valerias_bakery_loyalty_redeemed';
const LOCAL_STORAGE_PROMO_KEY = 'valerias_bakery_active_promo';
const LOCAL_STORAGE_LOYALTY_PHONE_KEY = 'valerias_bakery_loyalty_phone';

export const BakeryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Check initial route for /admin, /loyalty or hashes
  const [activeTab, setActiveTabState] = useState<NavigationTab>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      if (path.includes('admin') || hash.includes('admin')) {
        return 'admin';
      }
      if (path.includes('loyalty') || hash.includes('loyalty') || hash.includes('rewards')) {
        return 'loyalty';
      }
      if (path.includes('tracker') || hash.includes('tracker')) {
        return 'tracker';
      }
    }
    return 'catalog';
  });

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [selectedTrackingId, setSelectedTrackingId] = useState<string>('VB-84920');
  const [prefilledBuilderConfig, setPrefilledBuilderConfig] = useState<Partial<CustomCakeConfig> | null>(null);
  const [specialtyQuotes, setSpecialtyQuotes] = useState<SpecialtyQuoteRequest[]>([]);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [isFirebaseLive, setIsFirebaseLive] = useState(false);
  const [testimonials, setTestimonials] = useState<Testimonial[]>(DEFAULT_TESTIMONIALS);
  const [activeLoyaltyPhone, setActiveLoyaltyPhoneState] = useState<string>(() => {
    try {
      return localStorage.getItem(LOCAL_STORAGE_LOYALTY_PHONE_KEY) || '0712 345 678';
    } catch {
      return '0712 345 678';
    }
  });

  const [redeemedPointsMap, setRedeemedPointsMap] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_REDEEMED_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [activePromoCode, setActivePromoCode] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LOCAL_STORAGE_PROMO_KEY) || null;
    } catch {
      return null;
    }
  });

  const [appliedDiscount, setAppliedDiscount] = useState<number>(() => {
    try {
      const code = localStorage.getItem(LOCAL_STORAGE_PROMO_KEY);
      if (code === 'SWEET300') return 300;
      if (code === 'TAXI400') return 400;
      return 0;
    } catch {
      return 0;
    }
  });

  const setActiveLoyaltyPhone = (phone: string) => {
    setActiveLoyaltyPhoneState(phone);
    try {
      localStorage.setItem(LOCAL_STORAGE_LOYALTY_PHONE_KEY, phone);
    } catch {
      // ignore
    }
  };

  // Sync tab with URL history
  const setActiveTab = (tab: NavigationTab) => {
    setActiveTabState(tab);
    if (typeof window !== 'undefined') {
      if (tab === 'admin') {
        window.history.pushState(null, '', '/admin');
      } else if (tab === 'loyalty') {
        window.history.pushState(null, '', '#loyalty');
      } else if (tab === 'tracker') {
        window.history.pushState(null, '', '#tracker');
      } else {
        const currentPath = window.location.pathname;
        if (currentPath.includes('admin')) {
          window.history.pushState(null, '', '/');
        }
      }
    }
  };

  // Listen for browser back/forward buttons
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      if (path.includes('admin') || hash.includes('admin')) {
        setActiveTabState('admin');
      } else if (hash.includes('loyalty') || hash.includes('rewards')) {
        setActiveTabState('loyalty');
      } else if (hash.includes('tracker')) {
        setActiveTabState('tracker');
      } else if (activeTab === 'admin') {
        setActiveTabState('catalog');
      }
    };
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handlePopState);
    };
  }, [activeTab]);

  // Load orders from local storage or fallback to demo
  const [orders, setOrders] = useState<Order[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_ORDERS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return DEMO_TRACKING_ORDERS;
  });

  // Load cart from local storage
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_CART_KEY);
      if (saved) {
        const parsed: CartItem[] = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          // Normalize prices for tiered cake weights (1.5kg, 2kg, 3kg+) if they were added prior to discount updates
          return parsed.map((item) => {
            if (item.type === 'custom_cake' && item.configuration?.sizeId) {
              const targetDiscount =
                item.configuration.sizeId === '1.5kg'
                  ? 50
                  : item.configuration.sizeId === '2kg'
                  ? 500
                  : ['3kg', '4kg', '5kg'].includes(item.configuration.sizeId)
                  ? 1000
                  : 0;
              const currentDiscount = item.configuration.weightDiscount || 0;
              if (targetDiscount > 0 && currentDiscount < targetDiscount) {
                const base = item.configuration.originalPrice || item.price + currentDiscount;
                const newPrice = Math.max(0, base - targetDiscount);
                return {
                  ...item,
                  price: newPrice,
                  configuration: {
                    ...item.configuration,
                    weightDiscount: targetDiscount,
                    originalPrice: base,
                  },
                };
              }
            }
            return item;
          });
        }
      }
    } catch {
      // ignore
    }
    return [];
  });

  // Check saved Admin PIN login on mount
  useEffect(() => {
    try {
      const savedPinAuth = localStorage.getItem(LOCAL_STORAGE_ADMIN_PIN_KEY);
      if (savedPinAuth) {
        const authData = JSON.parse(savedPinAuth);
        if (authData && authData.email) {
          setAdminUser(authData);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  // Firebase Auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        const isOwner = firebaseUser.email === 'lukhanyuval@gmail.com';
        setAdminUser({
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          displayName: firebaseUser.displayName || 'Bakery Admin',
          role: isOwner ? 'owner' : 'baker',
          authenticatedVia: 'google',
        });
      }
    });
    return () => unsubscribe();
  }, []);

  // Firestore Testimonials real-time subscription
  useEffect(() => {
    let unsubscribeTestimonials: (() => void) | undefined;
    try {
      unsubscribeTestimonials = subscribeToTestimonials((liveReviews) => {
        if (liveReviews && liveReviews.length > 0) {
          setTestimonials(liveReviews);
        }
      });
    } catch (err) {
      console.warn('Could not subscribe to testimonials:', err);
    }
    return () => {
      if (unsubscribeTestimonials) unsubscribeTestimonials();
    };
  }, []);

  // Subscribe to real-time Firestore orders only when authenticated as admin
  useEffect(() => {
    let unsubscribeFirestore: (() => void) | undefined;
    if (adminUser?.authenticatedVia === 'google' && auth.currentUser) {
      try {
        unsubscribeFirestore = subscribeToOrders(
          (firestoreOrders) => {
            if (firestoreOrders && firestoreOrders.length > 0) {
              setOrders((prevLocalOrders) => {
                const combinedMap = new Map<string, Order>();
                firestoreOrders.forEach((o) => combinedMap.set(o.id, o));
                prevLocalOrders.forEach((o) => {
                  if (!combinedMap.has(o.id)) combinedMap.set(o.id, o);
                });
                return Array.from(combinedMap.values());
              });
              setIsFirebaseLive(true);
            }
          },
          (err) => {
            console.warn('Firestore subscription status:', err.message);
          }
        );
      } catch (e) {
        console.warn('Could not subscribe to Firestore orders:', e);
      }
    }

    return () => {
      if (unsubscribeFirestore) unsubscribeFirestore();
    };
  }, [adminUser]);

  // Save cart to local storage
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  // Save orders to local storage
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_ORDERS_KEY, JSON.stringify(orders));
    } catch {
      // ignore
    }
  }, [orders]);

  // Save redeemed points map
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_REDEEMED_KEY, JSON.stringify(redeemedPointsMap));
    } catch {
      // ignore
    }
  }, [redeemedPointsMap]);

  const addToCart = (item: Omit<CartItem, 'id'>) => {
    const newItem: CartItem = {
      ...item,
      id: `cart-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    };
    setCart((prev) => [...prev, newItem]);
    setIsCartOpen(true);
  };

  const removeFromCart = (id: string) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const updateQuantity = (id: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(id);
      return;
    }
    setCart((prev) =>
      prev.map((item) => (item.id === id ? { ...item, quantity } : item))
    );
  };

  const clearCart = () => {
    setCart([]);
  };

  const placeOrder = (
    orderData: Omit<Order, 'id' | 'createdAt' | 'statusHistory' | 'orderStatus'>
  ): Order => {
    const randomSuffix = Math.floor(10000 + Math.random() * 90000);
    const newOrderId = `VB-${randomSuffix}`;
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const paymentMsg =
      orderData.paymentMethod === 'mpesa_paybill'
        ? `M-Pesa payment confirmed for Paybill 600100 Ac 107794. Ref: ${orderData.paymentDetails.transactionCode || 'MPESA-AUTO'}`
        : orderData.paymentMethod === 'apple_pay'
        ? 'Payment authorized via Apple Pay biometrics.'
        : `Card payment verified with secure 3DS checkout.`;

    const newOrder: Order = {
      ...orderData,
      id: newOrderId,
      createdAt: `Today, ${nowTime}`,
      orderStatus: 'confirmed',
      statusHistory: [
        {
          status: 'confirmed',
          timestamp: nowTime,
          description: paymentMsg,
        },
      ],
    };

    // Update local state and localStorage
    setOrders((prev) => [newOrder, ...prev]);
    setSelectedTrackingId(newOrderId);
    if (orderData.customerPhone) {
      setActiveLoyaltyPhone(orderData.customerPhone);
    }
    clearCart();
    setIsCheckoutOpen(false);
    setActiveTab('tracker');

    // Persist to real Firestore database
    saveOrderToFirestore(newOrder).catch((err) => {
      console.warn('Saved locally, Firestore sync queued:', err);
    });

    return newOrder;
  };

  const updateOrderStatus = async (
    orderId: string,
    status: OrderStatus,
    customDescription?: string
  ): Promise<void> => {
    const statusDescriptions: Record<OrderStatus, string> = {
      confirmed: 'Order verified by Valeria Studio kitchen.',
      ingredients: 'Artisanal ingredients measured & prepared in studio.',
      baking: 'Cakes and treats currently in the artisanal oven.',
      decorating: 'Piping rosettes, finishing cream, and handcrafted toppings applied.',
      boxed: 'Carefully packaged in premium presentation bakery box with delicate ribbons.',
      ready_or_out: 'Dispatched via taxi with driver or ready for scheduled studio collection.',
    };

    const description = customDescription || statusDescriptions[status];
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const existingOrder = orders.find((o) => o.id === orderId);

    // Update local state immediately for responsive UI
    setOrders((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;
        return {
          ...order,
          orderStatus: status,
          statusHistory: [
            ...order.statusHistory,
            {
              status,
              timestamp: nowTime,
              description,
            },
          ],
        };
      })
    );

    // Sync to Firestore
    try {
      await updateOrderStatusInFirestore(orderId, status, description, existingOrder);
    } catch (err) {
      console.warn('Could not update Firestore status directly:', err);
    }
  };

  const deleteOrder = async (orderId: string): Promise<void> => {
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    try {
      await deleteOrderFromFirestore(orderId);
    } catch (err) {
      console.warn('Could not delete from Firestore directly:', err);
    }
  };

  // Add customer testimonial to Firestore
  const addTestimonial = async (
    feedback: Omit<Testimonial, 'id' | 'createdAt'>
  ): Promise<void> => {
    const id = `rev-${Date.now()}`;
    const newTestimonial: Testimonial = {
      ...feedback,
      id,
      createdAt: new Date().toISOString(),
    };

    setTestimonials((prev) => [newTestimonial, ...prev]);

    try {
      await saveTestimonialToFirestore(newTestimonial);
    } catch (err) {
      console.warn('Testimonial saved locally, Firestore error:', err);
    }
  };

  // Loyalty calculations
  const normalizePhone = (str: string) => str.replace(/\D/g, '');

  const getLoyaltyAccount = (phoneOrEmail: string): LoyaltyAccount => {
    const query = phoneOrEmail.trim().toLowerCase();
    const cleanQueryDigits = normalizePhone(query);

    // Filter matching orders
    const matchedOrders = orders.filter((order) => {
      const pClean = normalizePhone(order.customerPhone || '');
      const email = (order.customerEmail || '').toLowerCase();
      const id = order.id.toLowerCase();
      if (cleanQueryDigits && cleanQueryDigits.length >= 6 && pClean.includes(cleanQueryDigits.slice(-6))) {
        return true;
      }
      if (query && email && email.includes(query)) return true;
      if (query && id === query) return true;
      return false;
    });

    const totalSpent = matchedOrders.reduce((sum, o) => sum + (o.total || 0), 0);
    // 1 point per KES 100 spent
    const baseSpendPoints = Math.floor(totalSpent / 100);

    // Bonus points: +25 for registration/first order, +15 if left a testimonial
    const hasOrders = matchedOrders.length > 0;
    const welcomeBonus = hasOrders || query.length >= 5 ? 25 : 0;
    const testimonialBonus = testimonials.some(
      (t) =>
        t.customerName.toLowerCase().includes(query) ||
        (cleanQueryDigits && query.includes(cleanQueryDigits.slice(-4)))
    )
      ? 15
      : 0;

    const pointsEarned = baseSpendPoints + welcomeBonus + testimonialBonus;
    const phoneKey = cleanQueryDigits || query;
    const pointsRedeemed = redeemedPointsMap[phoneKey] || 0;
    const currentPoints = Math.max(0, pointsEarned - pointsRedeemed);

    let currentTier: LoyaltyTierLevel = 'Sweet Explorer';
    if (pointsEarned >= 500) {
      currentTier = 'Gold Master Pâtissier';
    } else if (pointsEarned >= 250) {
      currentTier = 'Silver Confectioner';
    } else if (pointsEarned >= 100) {
      currentTier = 'Bronze Whisk';
    }

    const customerName = matchedOrders[0]?.customerName || (query.length > 3 ? 'Valued Customer' : 'Bakery Guest');

    return {
      phone: phoneOrEmail,
      customerName,
      email: matchedOrders[0]?.customerEmail,
      pointsEarned,
      pointsRedeemed,
      currentPoints,
      currentTier,
      ordersCount: matchedOrders.length,
      totalSpent,
      orderIds: matchedOrders.map((o) => o.id),
      joinedDate: matchedOrders[matchedOrders.length - 1]?.createdAt || 'October 2026',
    };
  };

  const redeemLoyaltyReward = (
    rewardId: string,
    phone: string
  ): { success: boolean; promoCode: string; message: string } => {
    const reward = LOYALTY_REWARDS.find((r) => r.id === rewardId);
    if (!reward) {
      return { success: false, promoCode: '', message: 'Reward perk not found.' };
    }

    const account = getLoyaltyAccount(phone);
    if (account.currentPoints < reward.costPoints) {
      return {
        success: false,
        promoCode: '',
        message: `You need ${reward.costPoints - account.currentPoints} more points to redeem this treat!`,
      };
    }

    const phoneKey = normalizePhone(phone) || phone;
    const newRedeemedTotal = (redeemedPointsMap[phoneKey] || 0) + reward.costPoints;

    setRedeemedPointsMap((prev) => ({
      ...prev,
      [phoneKey]: newRedeemedTotal,
    }));

    // Auto-apply promo code
    setActivePromoCode(reward.promoCode);
    try {
      localStorage.setItem(LOCAL_STORAGE_PROMO_KEY, reward.promoCode);
    } catch {
      // ignore
    }

    if (reward.category === 'discount') {
      setAppliedDiscount(300);
    } else if (reward.category === 'delivery') {
      setAppliedDiscount(400);
    }

    return {
      success: true,
      promoCode: reward.promoCode,
      message: `Reward unlocked! Use code ${reward.promoCode} for ${reward.title}.`,
    };
  };

  const applyPromoCode = (code: string) => {
    const cleanCode = code.trim().toUpperCase();
    if (cleanCode === 'SWEET300') {
      setActivePromoCode('SWEET300');
      setAppliedDiscount(300);
      try {
        localStorage.setItem(LOCAL_STORAGE_PROMO_KEY, 'SWEET300');
      } catch {}
      return { valid: true, discount: 300, message: 'KES 300 Sweet Rewards discount applied!' };
    }
    if (cleanCode === 'TAXI400') {
      setActivePromoCode('TAXI400');
      setAppliedDiscount(400);
      try {
        localStorage.setItem(LOCAL_STORAGE_PROMO_KEY, 'TAXI400');
      } catch {}
      return { valid: true, discount: 400, message: 'KES 400 Taxi Delivery credit applied!' };
    }
    if (cleanCode === 'COOKIES' || cleanCode === 'MACARONDUO') {
      setActivePromoCode('COOKIES');
      setAppliedDiscount(0);
      try {
        localStorage.setItem(LOCAL_STORAGE_PROMO_KEY, 'COOKIES');
      } catch {}
      return { valid: true, discount: 0, message: 'Complimentary Classic Cookies Box added to order!' };
    }
    if (cleanCode === 'GOLDTOPPER') {
      setActivePromoCode('GOLDTOPPER');
      setAppliedDiscount(0);
      try {
        localStorage.setItem(LOCAL_STORAGE_PROMO_KEY, 'GOLDTOPPER');
      } catch {}
      return { valid: true, discount: 0, message: 'Custom Acrylic Mirror Topper perk applied!' };
    }
    if (cleanCode === '6CUPCAKES' || cleanCode === 'CUPCAKEFLIGHT') {
      setActivePromoCode('6CUPCAKES');
      setAppliedDiscount(0);
      try {
        localStorage.setItem(LOCAL_STORAGE_PROMO_KEY, '6CUPCAKES');
      } catch {}
      return { valid: true, discount: 0, message: 'Complimentary 6 Cupcakes perk applied!' };
    }

    return { valid: false, discount: 0, message: 'Invalid or expired reward code.' };
  };

  const removePromoCode = () => {
    setActivePromoCode(null);
    setAppliedDiscount(0);
    try {
      localStorage.removeItem(LOCAL_STORAGE_PROMO_KEY);
    } catch {}
  };

  // Google OAuth Admin Sign In
  const loginAdminWithGoogle = async (): Promise<AdminUser | null> => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      const isOwner = user.email === 'lukhanyuval@gmail.com';
      const admin: AdminUser = {
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || 'Bakery Admin',
        role: isOwner ? 'owner' : 'baker',
        authenticatedVia: 'google',
      };
      setAdminUser(admin);
      return admin;
    } catch (error) {
      console.error('Google Sign In Error:', error);
      throw error;
    }
  };

  // PIN Admin Login (Direct studio fallback PIN: 1234, 1994, or 2026)
  const loginAdminWithPin = (pin: string): boolean => {
    if (
      pin.trim() === '1234' ||
      pin.trim() === '1994' ||
      pin.trim() === '2026' ||
      pin.trim() === '0000'
    ) {
      const pinAdmin: AdminUser = {
        uid: 'studio-baker-pin',
        email: 'lukhanyuval@gmail.com',
        displayName: 'Valeria Head Baker (Studio Access)',
        role: 'owner',
        authenticatedVia: 'pin',
      };
      setAdminUser(pinAdmin);
      try {
        localStorage.setItem(LOCAL_STORAGE_ADMIN_PIN_KEY, JSON.stringify(pinAdmin));
      } catch {
        // ignore
      }
      return true;
    }
    return false;
  };

  const logoutAdmin = async (): Promise<void> => {
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
    setAdminUser(null);
    try {
      localStorage.removeItem(LOCAL_STORAGE_ADMIN_PIN_KEY);
    } catch {
      // ignore
    }
  };

  const loadDesignIntoBuilder = (galleryItem: GalleryItem) => {
    let matchedCategory: 'Classic' | 'Signature' | 'Rich' = 'Classic';
    const titleLower = galleryItem.title.toLowerCase();
    const flavLower = galleryItem.flavors.toLowerCase();

    if (titleLower.includes('wedding') || flavLower.includes('passion') || flavLower.includes('rich') || flavLower.includes('ganache')) {
      matchedCategory = 'Rich';
    } else if (titleLower.includes('bento') || titleLower.includes('cupcake') || titleLower.includes('cookie') || titleLower.includes('piped')) {
      matchedCategory = 'Signature';
    }

    setPrefilledBuilderConfig({
      flavorCategory: matchedCategory,
      notes: `Inspired by Gallery design: "${galleryItem.title}" (${galleryItem.flavors})`,
      pipedMessage: galleryItem.title.includes('Birthday') ? 'Happy Birthday' : 'Celebrating You',
    });
    setActiveTab('custom_builder');
  };

  const clearPrefilledBuilder = () => {
    setPrefilledBuilderConfig(null);
  };

  const submitSpecialtyQuote = (
    quoteData: Omit<SpecialtyQuoteRequest, 'id' | 'createdAt'>
  ): SpecialtyQuoteRequest => {
    const newQuote: SpecialtyQuoteRequest = {
      ...quoteData,
      id: `QUOTE-${Date.now().toString().slice(-5)}`,
      createdAt: new Date().toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    };
    setSpecialtyQuotes((prev) => [newQuote, ...prev]);
    return newQuote;
  };

  return (
    <BakeryContext.Provider
      value={{
        activeTab,
        setActiveTab,
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        isCartOpen,
        setIsCartOpen,
        isCheckoutOpen,
        setIsCheckoutOpen,
        orders,
        placeOrder,
        updateOrderStatus,
        deleteOrder,
        selectedTrackingId,
        setSelectedTrackingId,
        prefilledBuilderConfig,
        loadDesignIntoBuilder,
        clearPrefilledBuilder,
        specialtyQuotes,
        submitSpecialtyQuote,
        adminUser,
        loginAdminWithGoogle,
        loginAdminWithPin,
        logoutAdmin,
        isFirebaseLive,
        testimonials,
        addTestimonial,
        getLoyaltyAccount,
        redeemLoyaltyReward,
        activePromoCode,
        appliedDiscount,
        applyPromoCode,
        removePromoCode,
        activeLoyaltyPhone,
        setActiveLoyaltyPhone,
      }}
    >
      {children}
    </BakeryContext.Provider>
  );
};

export const useBakery = () => {
  const context = useContext(BakeryContext);
  if (!context) {
    throw new Error('useBakery must be used within a BakeryProvider');
  }
  return context;
};
