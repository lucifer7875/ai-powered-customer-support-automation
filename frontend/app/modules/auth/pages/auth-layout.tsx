import { Link, Outlet } from 'react-router';

import { BrandLogo } from '~/shared/components/brand-logo';
import { APP } from '~/shared/constants/app';

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description Split screen for the screens outside the sidebar shell (login, forgot and reset
 * password): animated brand panel + the form. Below `md` the panel is a short top band. All motion
 * stops under `prefers-reduced-motion` (app.css).
 */
export default function AuthLayout() {
  return (
    <main className="grid min-h-svh md:grid-cols-2">
      <aside className="relative flex items-center overflow-hidden bg-linear-135 from-auth-from via-auth-via to-auth-to bg-size-[200%_200%] px-6 py-5 text-white animate-gradient-drift md:flex-col md:items-start md:justify-between md:p-12">
        {/* Decorative floating shapes. */}
        <div
          aria-hidden
          className="absolute -top-24 -right-24 size-80 rounded-full bg-white/10 animate-float"
        />
        <div
          aria-hidden
          className="absolute bottom-28 -left-16 hidden size-44 rotate-12 rounded-[2.5rem] bg-white/8 animate-bob md:block"
        />
        <div
          aria-hidden
          className="absolute right-16 bottom-16 hidden size-16 rounded-2xl border border-white/25 animate-bob [animation-delay:1.5s] md:block"
        />

        <Link
          to={APP.loginPath}
          aria-label={`${APP.name} login`}
          className="relative rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-white/60"
        >
          <BrandLogo inverse markClassName="size-9" />
        </Link>
        <div className="relative hidden max-w-md space-y-4 md:block">
          <p className="font-heading text-4xl leading-tight font-semibold tracking-tight text-balance">
            AI drafts the reply. Your team approves it.
          </p>
          <p className="text-base leading-relaxed text-white/85">
            Tickets are classified, matched to the knowledge base and answered in seconds, with a
            human in charge of every reply.
          </p>
        </div>
      </aside>

      <section className="flex items-start justify-center px-6 py-10 md:items-center md:px-10">
        <div className="w-full max-w-sm animate-in fade-in-0 slide-in-from-bottom-3 duration-500 fill-mode-both">
          <Outlet />
        </div>
      </section>
    </main>
  );
}
