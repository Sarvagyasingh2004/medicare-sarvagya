// One badge that tells the stock situation of a medicine at a glance.
// The flags (isExpired, isLowStock, ...) are computed by the backend, so the
// patient store and the pharmacist inventory always agree.
import { Badge } from '../ui';

export default function StockBadge({ m }) {
  if (m.isActive === false) return <Badge tone="gray">Deleted</Badge>;
  if (m.isExpired) return <Badge tone="red">Expired</Badge>;
  if (m.isOutOfStock) return <Badge tone="red">Out of stock</Badge>;
  if (m.isLowStock) return <Badge tone="amber">Only {m.stock} left</Badge>;
  if (m.isExpiringSoon) return <Badge tone="amber">Expiring soon</Badge>;
  return <Badge tone="green">In stock</Badge>;
}
