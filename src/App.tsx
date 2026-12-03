import { useEffect, type ReactNode } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useLocation } from "@/lib/navigation";
import { ApiRequestError } from "@/integrations/api/client";
import { AuthProvider } from "@/contexts/AuthContext";
import { StreamProvider } from "@/contexts/StreamContext";
import { usePageTracking } from "@/hooks/useAnalytics";
import { SoundCues } from "@/components/SoundToggle";
import ErrorBoundary from "@/components/ErrorBoundary";
import { bootAccent } from "@/hooks/useAccent";
import "@/services/errorService";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        // Don't retry on 4xx errors
        if (error instanceof ApiRequestError && error.status >= 400 && error.status < 500) {
          return false;
        }
        return failureCount < 2;
      },
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes
    },
    mutations: {
      retry: 1,
    },
  },
});

// Enhanced analytics tracker with error handling
const AnalyticsTracker = () => {
  try {
    usePageTracking();
  } catch (error) {
    console.warn('Analytics tracking failed:', error);
  }
  return null;
};

/** Keeps shared links canonical even when static hosting serves a deep route. */
const DocumentMeta = () => {
  const location = useLocation();

  useEffect(() => {
    const path = location.pathname;
    const isWatch = path.startsWith('/watch/');
    const isProfile = path.startsWith('/profile/');
    const isLibrary = path.startsWith('/library');
    const isOffline = path === '/offline';
    const title = isWatch
      ? "Watch live — I'm Live"
      : isProfile
        ? "Creator profile — I'm Live"
        : isLibrary
          ? "Library — I'm Live"
          : isOffline
            ? "Offline LAN room — I'm Live"
            : "I'm Live — Go live in a click. Watch in real time.";
    const description = isWatch
      ? 'Join a live broadcast on I\'m Live.'
      : isOffline
        ? 'Stream directly between browsers on the same local network without cloud signalling or internet media traffic.'
        : "Turn your camera into a broadcast. Share one link, and anyone can tune in instantly.";
    document.title = title;
    const setMeta = (name: string, content: string) => {
      const element = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
      if (element) element.content = content;
    };
    setMeta('description', description);
    const canonicalUrl = new URL(path || '/', window.location.origin).toString();
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
    const ogTitle = document.querySelector<HTMLMetaElement>('meta[property="og:title"]');
    if (ogTitle) ogTitle.content = title;
    const ogDescription = document.querySelector<HTMLMetaElement>('meta[property="og:description"]');
    if (ogDescription) ogDescription.content = description;
  }, [location.pathname]);

  return null;
};

export default function App({ children }: { children: ReactNode }) {
  useEffect(() => {
    bootAccent();
    if ("serviceWorker" in navigator && (window.isSecureContext || ["localhost", "127.0.0.1"].includes(window.location.hostname))) {
      navigator.serviceWorker.register("/push-sw.js", { scope: "/" }).catch((error) => console.warn("[offline] service worker registration failed", error));
    }
  }, []);
  return <ErrorBoundary><QueryClientProvider client={queryClient}><AuthProvider><StreamProvider><TooltipProvider>
    <Toaster /><Sonner /><DocumentMeta /><AnalyticsTracker /><SoundCues />
    <ErrorBoundary>{children}</ErrorBoundary>
  </TooltipProvider></StreamProvider></AuthProvider></QueryClientProvider></ErrorBoundary>;
}
