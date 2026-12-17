/**
 * Every real-money purchase goes through this interface, just like ads go
 * through AdService. Game code never talks to the App Store / Google Play directly.
 *
 * Right now `TestStorePurchaseService` just asks "pretend to buy?" in a browser
 * pop-up, so you can test the whole flow without spending money.
 * When wrapping with Capacitor, write e.g. `RevenueCatPurchaseService implements
 * PurchaseService` (or use cordova-plugin-purchase) and swap it in at the bottom.
 * The product ids below must then match the ones you create in App Store Connect
 * and the Google Play Console.
 *
 * NOTE: the test store gives marshmallows away for free. Swap it out before
 * putting the game anywhere real.
 */

/** Everything you can buy with real money. */
export type ProductId = 'marshmallows_small' | 'marshmallows_medium' | 'marshmallows_large' | 'no_ads';

export interface Product {
  id: ProductId;
  title: string;
  /** Marshmallows given (0 for No Ads). */
  marshmallows: number;
  /** Bought once and kept forever (No Ads), vs. used up (marshmallow packs). */
  permanent: boolean;
  /** Display price. The real stores give a localized string ("£0.99", "¥160"…). */
  price: string;
  /** Small label like "Best value". */
  badge?: string;
}

export interface PurchaseService {
  init(): Promise<void>;
  /** Product details, including prices in the player's currency. */
  getProducts(): Promise<Product[]>;
  /** Resolves true if the player paid. The caller then gives them the goods. */
  purchase(id: ProductId): Promise<boolean>;
  /**
   * "Restore purchases" (Apple requires this button): returns permanent products
   * the player already owns, e.g. after reinstalling the app.
   */
  restore(): Promise<ProductId[]>;
}

/** The catalog. Prices here are only used by the test store. */
export const PRODUCTS: Product[] = [
  { id: 'marshmallows_small', title: 'Handful', marshmallows: 60, permanent: false, price: '$0.99' },
  { id: 'marshmallows_medium', title: 'Bag', marshmallows: 350, permanent: false, price: '$4.99', badge: 'Popular' },
  { id: 'marshmallows_large', title: 'Giant Bag', marshmallows: 800, permanent: false, price: '$9.99', badge: 'Best value' },
  { id: 'no_ads', title: 'No Ads', marshmallows: 0, permanent: true, price: '$2.99' },
];

/** Development stub: a confirm pop-up instead of a real payment. */
class TestStorePurchaseService implements PurchaseService {
  async init(): Promise<void> {
    console.log('[Purchases] TestStorePurchaseService ready (no real payments)');
  }

  async getProducts(): Promise<Product[]> {
    return PRODUCTS;
  }

  async purchase(id: ProductId): Promise<boolean> {
    const product = PRODUCTS.find((p) => p.id === id);
    if (!product) return false;
    await wait(100); // let the button's click sound play before the pop-up freezes the page
    const ok = window.confirm(`[TEST STORE - no real money]\n\nPretend to buy "${product.title}" for ${product.price}?`);
    console.log(`[Purchases] purchase("${id}") → ${ok ? 'bought' : 'cancelled'}`);
    return ok;
  }

  async restore(): Promise<ProductId[]> {
    console.log('[Purchases] restore(): the test store has nothing to restore');
    return [];
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const Purchases: PurchaseService = new TestStorePurchaseService();
