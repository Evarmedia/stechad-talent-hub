import { Accessibility, Award, Baby, BadgeCheck, Banknote, BookOpen, Briefcase, Building2, Calculator, Calendar, Camera, Car, ChefHat, CircleCheck, ClipboardCheck, Clock, Code, Coffee, Factory, FileText, Forklift, Gift, Globe, GraduationCap, Hammer, Handshake, HardHat,
  Headphones, Heart, HeartPulse, House, Laptop, Lightbulb, Lock, Mail, MapPin, Megaphone, MessageCircle, PaintRoller, Phone, Plane, Puzzle, Rocket, Scissors, ShieldCheck, ShoppingCart, Sprout, Star, Stethoscope, Store, Sun, Target,
  Tractor, TrendingUp, Truck, UserCheck, Users, Utensils, Wallet, Warehouse, Wrench, Zap, type LucideIcon } from "lucide-react";
import type { IconName } from "./blank";

// The pictures behind ICON_NAMES, in a file of their own: a page without icons never loads it.
const ICONS: Record<IconName, LucideIcon> = {
  briefcase: Briefcase, "building-2": Building2, house: House, store: Store, factory: Factory, warehouse: Warehouse, "hard-hat": HardHat, hammer: Hammer, wrench: Wrench, "paint-roller": PaintRoller, truck: Truck, forklift: Forklift, car: Car, plane: Plane,
  tractor: Tractor, sprout: Sprout, sun: Sun, zap: Zap, stethoscope: Stethoscope, "heart-pulse": HeartPulse, "graduation-cap": GraduationCap, "book-open": BookOpen, laptop: Laptop, code: Code, headphones: Headphones, phone: Phone, "chef-hat": ChefHat, utensils: Utensils, coffee: Coffee, scissors: Scissors,
  "shopping-cart": ShoppingCart, camera: Camera, calculator: Calculator, banknote: Banknote, wallet: Wallet, "trending-up": TrendingUp, target: Target, rocket: Rocket, lightbulb: Lightbulb, puzzle: Puzzle, "shield-check": ShieldCheck, lock: Lock,
  "badge-check": BadgeCheck, award: Award, star: Star, heart: Heart, handshake: Handshake, users: Users, "user-check": UserCheck, "message-circle": MessageCircle, mail: Mail, "map-pin": MapPin, globe: Globe, calendar: Calendar, clock: Clock, "file-text": FileText, "clipboard-check": ClipboardCheck,
  "circle-check": CircleCheck, baby: Baby, accessibility: Accessibility, gift: Gift, megaphone: Megaphone,
};
export default function PageIcon({ name, size }: { name: IconName; size: number }) {
  const Icon = ICONS[name];
  return <Icon aria-hidden size={size} strokeWidth={size > 40 ? 1.5 : 1.75} />;
}
