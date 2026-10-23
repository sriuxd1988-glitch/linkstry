import { Hammer, FlaskConical, Sprout, Truck, Zap, Bitcoin, Shield, Baby, CalendarClock, CandlestickChart, Car, GraduationCap, HeartPulse, Home, Landmark, Leaf, PiggyBank, Receipt, ShoppingCart, Sigma, Sparkles, Sunset, TrendingUp, Wallet, type LucideProps } from 'lucide-react';

const ICONS: Record<string, React.ComponentType<LucideProps>> = {
  landmark: Landmark,
  'trending-up': TrendingUp,
  'piggy-bank': PiggyBank,
  receipt: Receipt,
  sunset: Sunset,
  wallet: Wallet,
  'candlestick-chart': CandlestickChart,
  home: Home,
  'shopping-cart': ShoppingCart,
  'heart-pulse': HeartPulse,
  baby: Baby,
  sigma: Sigma,
  'calendar-clock': CalendarClock,
  'graduation-cap': GraduationCap,
  car: Car,
  leaf: Leaf,
  sparkles: Sparkles,
  shield: Shield,
  bitcoin: Bitcoin,
  zap: Zap,
  truck: Truck,
  sprout: Sprout,
  flask: FlaskConical,
  hammer: Hammer,
};

export function GroupIcon({ name, ...props }: { name: string } & LucideProps) {
  const Icon = ICONS[name] ?? Sparkles;
  return <Icon {...props} />;
}
