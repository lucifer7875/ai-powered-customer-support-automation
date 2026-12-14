import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRoutesStub } from 'react-router';

import { TooltipProvider } from '~/shared/components/ui/tooltip';

type StubRoutes = Parameters<typeof createRoutesStub>[0];

/** Renders routes in a memory router with the app's providers (network mocked by MSW). */
export function renderRoutes(routes: StubRoutes, initialEntry: string) {
  const Stub = createRoutesStub(routes);
  return {
    user: userEvent.setup(),
    ...render(
      <TooltipProvider>
        <Stub initialEntries={[initialEntry]} />
      </TooltipProvider>,
    ),
  };
}
