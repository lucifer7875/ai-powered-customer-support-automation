import { redirect } from 'react-router';

import { APP } from '~/shared/constants/app';

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-14
 * @updated 2026-12-14
 * @description `/` has no page of its own: send visitors to the ticket list (`APP.homePath`).
 */
export function clientLoader() {
  return redirect(APP.homePath);
}

// Never shown (the loader always redirects); a route module still needs a component.
export default function IndexRedirect() {
  return null;
}
