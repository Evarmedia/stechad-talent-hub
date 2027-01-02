import { renderToString } from 'react-dom/server';
import MarketingApp from './MarketingApp';
import { hrModules } from './content/hr';
import { products } from './content/site';
import { renderedHead } from './lib/page';
import { hrPaths, suitePaths } from './routes';

// Run at build time by scripts/prerender.mjs: each page's HTML and head, for crawlers and link previews that
// don't run JavaScript. In the browser the app then draws over it. /demo only forwards, so it has no page.
export function prerender() {
  const paths = [...suitePaths, ...hrPaths].filter((path) => path !== '/demo').flatMap((path) => path.includes(':module') ? hrModules.map((module) => path.replace(':module', module.key)) : [path]);
  const comingSoon = products.filter((product) => !product.available).map((product) => `/${product.key}`);
  return paths.map((path) => {
    const body = renderToString(<MarketingApp pathname={path} />);
    return { path, body, ...renderedHead()!, listed: !comingSoon.includes(path) };
  });
}
