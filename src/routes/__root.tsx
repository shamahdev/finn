import { HeadContent, Outlet, Scripts, createRootRouteWithContext } from '@tanstack/solid-router';

import { TanStackRouterDevtools } from '@tanstack/solid-router-devtools';

import { HydrationScript } from '@solidjs/web';
import { Loading } from 'solid-js';

import faviconSvg from '../assets/favicon.svg?url';
import styleCss from '../styles.css?url';

export const Route = createRootRouteWithContext()({
  head: () => ({
    links: [
      { rel: 'icon', type: 'image/svg+xml', href: faviconSvg },
      { rel: 'stylesheet', href: styleCss },
    ],
  }),
  shellComponent: RootComponent,
});

function RootComponent() {
  return (
    <html>
      <head>
        <HydrationScript />
        <HeadContent />
      </head>
      <body>
        <Loading>
          <Outlet />
          <TanStackRouterDevtools />
        </Loading>
        <Scripts />
      </body>
    </html>
  );
}
