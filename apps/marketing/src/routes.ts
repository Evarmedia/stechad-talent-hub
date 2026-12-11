import { products, type ProductKey } from './content';

export type PageKey = 'suite' | 'careers' | ProductKey | 'missing';
export function pageFor(pathname: string): PageKey {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return 'suite';
  if (path === '/careers') return 'careers';
  const product = products.find((entry) => `/${entry.key}` === path);
  return product ? product.key : 'missing';
}
