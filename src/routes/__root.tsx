import { HeadContent, Outlet, Scripts, createRootRouteWithContext } from '@tanstack/solid-router';

import { TanStackRouterDevtools } from '@tanstack/solid-router-devtools';

import { HydrationScript } from '@solidjs/web';
import { Loading } from 'solid-js';

import faviconSvg from '../assets/favicon.svg?url';
import styleCss from '../styles.css?url';

export const Route = createRootRouteWithContext()({
  head: () => ({
    meta: [
      {
        name: 'viewport',
        content:
          'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content',
      },
      { name: 'application-name', content: 'Finn' },
      { name: 'apple-mobile-web-app-title', content: 'Finn' },
      { name: 'color-scheme', content: 'light' },
      { name: 'theme-color', media: '(prefers-color-scheme: light)', content: '#faf9f6' },
      { name: 'theme-color', media: '(prefers-color-scheme: dark)', content: '#faf9f6' },
    ],
    links: [
      { rel: 'icon', type: 'image/svg+xml', href: faviconSvg },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap',
      },
      { rel: 'stylesheet', href: styleCss },
    ],
  }),
  shellComponent: RootComponent,
});

function RootComponent() {
  return (
    <html lang="en">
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
