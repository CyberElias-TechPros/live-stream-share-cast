/** Small compatibility layer for the existing UI on Next's Pages Router. */
import NextLink from 'next/link';
import { useRouter } from 'next/router';
import { forwardRef, useCallback, useMemo, type AnchorHTMLAttributes } from 'react';

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { to: string };
export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link({ to, ...props }, ref) {
  return <NextLink href={to} ref={ref} {...props} />;
});

export function useNavigate() {
  const router = useRouter();
  return useCallback((to: string, options?: { replace?: boolean }) => {
    void (options?.replace ? router.replace(to) : router.push(to));
  }, [router]);
}

export function useLocation() {
  const { asPath } = useRouter();
  return useMemo(() => {
    const [pathAndQuery, hash = ''] = asPath.split('#');
    const queryIndex = pathAndQuery.indexOf('?');
    return {
      pathname: queryIndex < 0 ? pathAndQuery : pathAndQuery.slice(0, queryIndex),
      search: queryIndex < 0 ? '' : pathAndQuery.slice(queryIndex),
      hash: hash ? `#${hash}` : '',
    };
  }, [asPath]);
}

export function useParams<T extends Record<string, string>>() {
  const { query } = useRouter();
  return query as T;
}

export function useSearchParams(): [URLSearchParams] {
  const { search } = useLocation();
  return useMemo(() => [new URLSearchParams(search)], [search]);
}
