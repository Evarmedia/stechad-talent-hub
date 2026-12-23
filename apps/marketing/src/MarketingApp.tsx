import { BrowserRouter, MemoryRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SiteLayout } from './components/Layout';
import { products } from './content/site';
import { hostConfig, type HostConfig } from './hosts';
import { HRAI, HRDemo, HRFeatures, HRHome, HRModulePage, HRPricing } from './pages/hr';
import { AboutPage, CareersPage, ComingSoonPage, ContactPage, NotFoundPage, PricingPage, ProductsPage, SecurityPage, SuiteHome } from './pages/suite';
import { PrivacyPage, TermsPage } from './pages/legal';
import './marketing.css';

export function MarketingRoutes({ config }: { config: HostConfig }) {
  return <Routes>
    <Route element={<SiteLayout site="suite" config={config} />}>
      <Route index element={<SuiteHome config={config} />} />
      <Route path="products" element={<ProductsPage config={config} />} />
      <Route path="pricing" element={<PricingPage config={config} />} />
      <Route path="security" element={<SecurityPage />} />
      <Route path="about" element={<AboutPage config={config} />} />
      <Route path="contact" element={<ContactPage />} />
      <Route path="demo" element={<Navigate to="/hr/demo" replace />} />
      <Route path="careers" element={<CareersPage config={config} />} />
      <Route path="terms" element={<TermsPage />} />
      <Route path="privacy" element={<PrivacyPage />} />
      {products.filter((product) => !product.available).map((product) => <Route key={product.key} path={product.key} element={<ComingSoonPage product={product} />} />)}
      <Route path="*" element={<NotFoundPage />} />
    </Route>
    <Route path="hr" element={<SiteLayout site="hr" config={config} />}>
      <Route index element={<HRHome config={config} />} />
      <Route path="features" element={<HRFeatures config={config} />} />
      <Route path="features/:module" element={<HRModulePage config={config} />} />
      <Route path="ai" element={<HRAI config={config} />} />
      <Route path="pricing" element={<HRPricing config={config} />} />
      <Route path="demo" element={<HRDemo />} />
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  </Routes>;
}

// pathname is for tests; the browser uses its own location.
export default function MarketingApp({ pathname, config = hostConfig() }: { pathname?: string; config?: HostConfig }) {
  const routes = <MarketingRoutes config={config} />;
  return pathname ? <MemoryRouter initialEntries={[pathname]}>{routes}</MemoryRouter> : <BrowserRouter>{routes}</BrowserRouter>;
}
