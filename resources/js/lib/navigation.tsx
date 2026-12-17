/**
 * Inertia-backed navigation primitives.
 *
 * MAISON BENHUR originally used React Router for primary navigation. Laravel now
 * owns routing (routes/web.php) and Inertia performs client-side visits. This
 * module exposes the small subset of the React Router API the existing
 * components relied on (Link, NavLink, Navigate, useNavigate, useParams,
 * useLocation, useSearchParams) so the migrated components keep their markup
 * while every navigation is a real Laravel route visit.
 *
 * Route parameters come from the `routeParams` shared prop (HandleInertiaRequests).
 */
import { Link as InertiaLink, router, usePage } from '@inertiajs/react';
import {
  forwardRef,
  useCallback,
  useEffect,
  useMemo,
  type AnchorHTMLAttributes,
  type ReactNode,
} from 'react';

type NavState = Record<string, unknown> | null;

/**
 * One-shot hand-off of navigation state (used for "saved" banners and
 * post-login redirects). The JS runtime persists across Inertia visits, so a
 * module-level slot is sufficient; it is consumed by the next page that reads it.
 */
let pendingState: { path: string; state: NavState } | null = null;

function stripQuery(href: string): string {
  return href.split('?')[0].split('#')[0];
}

function setPendingState(to: string, state: NavState | undefined) {
  pendingState = state ? { path: stripQuery(to), state } : null;
}

function isExternal(href: string): boolean {
  return /^(https?:)?\/\//.test(href) || href.startsWith('mailto:') || href.startsWith('tel:');
}

function currentUrl(pageUrl: string) {
  // usePage().url is a path + query (e.g. "/fragrances?family=Floral").
  const url = new URL(pageUrl, 'http://local');
  return { pathname: url.pathname, search: url.search, hash: url.hash };
}

export interface LinkProps extends Omit<
    AnchorHTMLAttributes<HTMLAnchorElement>,
    'href' | 'onProgress' | 'onError' | 'onCancel'
  > {
  to: string;
  replace?: boolean;
  state?: NavState;
  preserveScroll?: boolean;
  children?: ReactNode;
}

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { to, replace, state, preserveScroll, onClick, children, ...rest },
  ref,
) {
  if (isExternal(to) || to.startsWith('#') || rest.target === '_blank') {
    return (
      <a ref={ref} href={to} onClick={onClick} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <InertiaLink
      ref={ref}
      href={to}
      replace={replace}
      preserveScroll={preserveScroll}
      onClick={(event) => {
        onClick?.(event as React.MouseEvent<HTMLAnchorElement>);
        setPendingState(to, state);
      }}
      {...rest}
    >
      {children}
    </InertiaLink>
  );
});

type NavLinkRenderProps = { isActive: boolean };

export interface NavLinkProps extends Omit<LinkProps, 'className' | 'children'> {
  end?: boolean;
  className?: string | ((props: NavLinkRenderProps) => string);
  children?: ReactNode | ((props: NavLinkRenderProps) => ReactNode);
}

export function isPathActive(pathname: string, to: string, end?: boolean): boolean {
  const target = stripQuery(to).replace(/\/+$/, '') || '/';
  const current = pathname.replace(/\/+$/, '') || '/';
  if (end || target === '/') return current === target;
  return current === target || current.startsWith(`${target}/`);
}

export function NavLink({ to, end, className, children, ...rest }: NavLinkProps) {
  const { pathname } = useLocation();
  const isActive = isPathActive(pathname, to, end);
  const resolvedClassName = typeof className === 'function' ? className({ isActive }) : className;
  const resolvedChildren = typeof children === 'function' ? children({ isActive }) : children;
  return (
    <Link
      to={to}
      className={resolvedClassName}
      aria-current={isActive ? 'page' : undefined}
      {...rest}
    >
      {resolvedChildren}
    </Link>
  );
}

export interface NavigateOptions {
  replace?: boolean;
  state?: NavState;
  preserveScroll?: boolean;
}

export function useNavigate() {
  return useCallback((to: string | number, options: NavigateOptions = {}) => {
    if (typeof to === 'number') {
      window.history.go(to);
      return;
    }
    setPendingState(to, options.state);
    router.visit(to, { replace: options.replace, preserveScroll: options.preserveScroll });
  }, []);
}

export function Navigate({ to, replace, state }: { to: string; replace?: boolean; state?: NavState }) {
  const navigate = useNavigate();
  useEffect(() => {
    navigate(to, { replace, state });
  }, [navigate, to, replace, state]);
  return null;
}

export function useParams<T extends Record<string, string | undefined> = Record<string, string | undefined>>(): T {
  const { props } = usePage<{ routeParams?: Record<string, string> }>();
  return (props.routeParams ?? {}) as T;
}

export function useLocation() {
  const { url } = usePage();
  return useMemo(() => {
    const parts = currentUrl(url);
    const state = pendingState && pendingState.path === parts.pathname ? pendingState.state : null;
    return { ...parts, state };
  }, [url]);
}

type SearchParamsInit = URLSearchParams | Record<string, string> | string;

export function useSearchParams(): [
  URLSearchParams,
  (next: SearchParamsInit, options?: { replace?: boolean }) => void,
] {
  const { pathname, search } = useLocation();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const setParams = useCallback(
    (next: SearchParamsInit, options: { replace?: boolean } = {}) => {
      const qs = new URLSearchParams(next as Record<string, string>).toString();
      router.visit(qs ? `${pathname}?${qs}` : pathname, {
        replace: options.replace,
        preserveState: true,
        preserveScroll: true,
      });
    },
    [pathname],
  );
  return [params, setParams];
}
