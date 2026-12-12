import { createContext, useContext } from 'react';
import { BriefcaseBusiness, Coins, Handshake, UsersRound, type LucideIcon } from 'lucide-react';
import type { Product } from '@stechad/platform-client/contracts/products';

// Shared by the organization console and the product pages it renders.
export const productIcons: Record<string, LucideIcon> = { hr: UsersRound, crm: Handshake, finance: Coins, projects: BriefcaseBusiness };
export type Catalog = { products: Product[]; can_manage: boolean };
export type ConsoleState = { catalog: Catalog | null; loading: boolean; error: string; reload: () => void; pendingJoins: number };
export const ConsoleContext = createContext<ConsoleState | null>(null);
export const useConsole = () => { const value = useContext(ConsoleContext); if (!value) throw new Error('useConsole must be used inside OrganizationConsole'); return value; };
