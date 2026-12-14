import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from 'react-router';

import { BrandLogo } from '~/shared/components/brand-logo';
import { Toaster } from '~/shared/components/ui/sonner';
import { TooltipProvider } from '~/shared/components/ui/tooltip';
import { APP } from '~/shared/constants/app';

import type { Route } from './+types/root';
import './styles/app.css';

export function meta(): Route.MetaDescriptors {
  return [{ title: APP.title }];
}

export const links: Route.LinksFunction = () => [
  { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return (
    <TooltipProvider delayDuration={300}>
      <Outlet />
      <Toaster position="top-right" closeButton />
    </TooltipProvider>
  );
}

/** Prerendered into index.html and shown until the app hydrates: calm brand splash, no layout jump. */
export function HydrateFallback() {
  return (
    <main
      className="flex min-h-svh items-center justify-center bg-background"
      aria-busy="true"
      aria-label={`Loading ${APP.title}`}
    >
      <BrandLogo
        className="animate-pulse motion-reduce:animate-none"
        markClassName="size-11"
        wordmarkClassName="text-3xl"
      />
    </main>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = 'Oops!';
  let details = 'An unexpected error occurred.';
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? '404' : 'Error';
    details =
      error.status === 404 ? 'The requested page could not be found.' : error.statusText || details;
  } else if (import.meta.env.DEV && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="container mx-auto p-4 pt-16">
      <h1 className="text-2xl font-semibold">{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className="w-full overflow-x-auto p-4">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
