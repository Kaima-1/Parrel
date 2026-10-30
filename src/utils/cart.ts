export type CartItem = {
  id: string;
  title: string;
  description?: string | null;
  price: number; // In kobo/cents
  quantity: number;
  storeId?: string;
  storeName?: string;
};

const CART_STORAGE_KEY = "fashionapp_cart";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function notifyCartChange() {
  if (isBrowser()) {
    window.dispatchEvent(new Event("cart-updated"));
  }
}

export function getCart(): CartItem[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error("Error reading cart from localStorage", e);
    return [];
  }
}

export function saveCart(items: CartItem[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    notifyCartChange();
  } catch (e) {
    console.error("Error saving cart to localStorage", e);
  }
}

export function addToCart(
  item: Omit<CartItem, "quantity">,
  quantity = 1
): CartItem[] {
  const current = getCart();
  const index = current.findIndex((i) => i.id === item.id);

  let updated: CartItem[];
  if (index >= 0) {
    updated = current.map((i, idx) =>
      idx === index ? { ...i, quantity: i.quantity + quantity } : i
    );
  } else {
    updated = [...current, { ...item, quantity }];
  }

  saveCart(updated);
  return updated;
}

export function updateCartQuantity(
  productId: string,
  quantity: number
): CartItem[] {
  const current = getCart();
  let updated: CartItem[];

  if (quantity <= 0) {
    updated = current.filter((i) => i.id !== productId);
  } else {
    updated = current.map((i) =>
      i.id === productId ? { ...i, quantity } : i
    );
  }

  saveCart(updated);
  return updated;
}

export function removeFromCart(productId: string): CartItem[] {
  const current = getCart();
  const updated = current.filter((i) => i.id !== productId);
  saveCart(updated);
  return updated;
}

export function clearCart(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(CART_STORAGE_KEY);
  notifyCartChange();
}

export function getCartTotalCount(items: CartItem[]): number {
  return items.reduce((acc, item) => acc + item.quantity, 0);
}

export function getCartSubtotal(items: CartItem[]): number {
  return items.reduce((acc, item) => acc + item.price * item.quantity, 0);
}

export function formatPrice(kobo: number): string {
  const amount = (kobo / 100).toFixed(2);
  const parts = amount.split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `₦${parts.join(".")}`;
}

export function subscribeToCart(callback: () => void): () => void {
  if (!isBrowser()) return () => {};

  const handleUpdate = () => callback();
  window.addEventListener("cart-updated", handleUpdate);
  window.addEventListener("storage", handleUpdate);

  return () => {
    window.removeEventListener("cart-updated", handleUpdate);
    window.removeEventListener("storage", handleUpdate);
  };
}
