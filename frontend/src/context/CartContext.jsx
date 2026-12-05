// Pharmacy cart, shared across pages and saved in localStorage per user
// (so it survives a refresh, and Priya's cart never shows up for Rahul).
//
//   const { items, add, setQuantity, remove, clear, count, total } = useCart();
//
// The cart is only a wish list: stock and prices are re-checked by the
// backend at checkout (it never trusts prices sent from the browser).
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);
const keyFor = (userId) => `medicare_cart_${userId}`;

function readCart(userId) {
  if (!userId) return [];
  try {
    const saved = JSON.parse(localStorage.getItem(keyFor(userId)));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  // The cart remembers WHOSE items it holds. Keeping both together means we
  // can never save an empty/old list over the real one (this happened on a
  // page refresh: the "save" effect ran before the "load" finished).
  const [cart, setCart] = useState(() => ({ userId, items: readCart(userId) }));

  // User logged in / switched -> load their cart right away, during render
  // (React's recommended way to reset state when an input changes).
  if (cart.userId !== userId) setCart({ userId, items: readCart(userId) });

  // Save on every change, always under the owner's key
  useEffect(() => {
    if (cart.userId) localStorage.setItem(keyFor(cart.userId), JSON.stringify(cart.items));
  }, [cart]);

  const items = cart.userId === userId ? cart.items : [];
  const update = useCallback((fn) => setCart((c) => ({ ...c, items: fn(c.items) })), []);

  const add = useCallback((medicine, quantity = 1) => {
    update((list) => {
      const existing = list.find((i) => i.medicineId === medicine.id);
      if (existing) {
        return list.map((i) => (i.medicineId === medicine.id
          ? { ...i, quantity: Math.min(i.quantity + quantity, medicine.stock) } : i));
      }
      return [...list, {
        medicineId: medicine.id, name: medicine.name, category: medicine.category,
        price: medicine.price, stock: medicine.stock, quantity: Math.min(quantity, medicine.stock),
      }];
    });
  }, [update]);

  const setQuantity = useCallback((medicineId, quantity) => {
    update((list) => list.map((i) => (i.medicineId === medicineId ? { ...i, quantity: Math.max(1, quantity) } : i)));
  }, [update]);

  const remove = useCallback((medicineId) => update((list) => list.filter((i) => i.medicineId !== medicineId)), [update]);
  const clear = useCallback(() => update(() => []), [update]);

  const value = useMemo(() => ({
    items,
    add,
    setQuantity,
    remove,
    clear,
    count: items.reduce((n, i) => n + i.quantity, 0),
    total: items.reduce((sum, i) => sum + i.price * i.quantity, 0),
  }), [items, add, setQuantity, remove, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}
