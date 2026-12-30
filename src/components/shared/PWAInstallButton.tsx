import React, { useEffect, useState } from 'react';
import { Download, Share, X, WifiOff } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return { isInstallable: Boolean(deferredPrompt), isInstalled, isIOS, install };
}

export const PWAInstallButton: React.FC<{ variant?: 'light' | 'dark' }> = ({ variant = 'dark' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  if (isInstalled) return null;

  const btnClass =
    variant === 'light'
      ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-secondary text-on-secondary text-[12px] font-semibold hover:bg-secondary-hover transition-colors whitespace-nowrap shrink-0'
      : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-secondary/40 bg-secondary/10 text-secondary text-[12px] font-semibold hover:bg-secondary/20 transition-colors whitespace-nowrap shrink-0';

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const inIframe = typeof window !== 'undefined' && window.self !== window.top;

  return (
    <>
      <button type="button" onClick={handleClick} className={btnClass}>
        {isIOS ? <Share className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
        <span>{isIOS ? 'Install on iPhone' : 'Install App'}</span>
      </button>
      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install AMG Attend"
        >
          <div className="w-full max-w-sm rounded-lg bg-surface border border-border p-5 shadow-xl text-on-surface">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="font-headline text-[17px] font-bold">
                {isIOS ? 'Install AMG Attend on iPhone' : 'Install AMG Attend'}
              </h3>
              <button
                type="button"
                aria-label="Close install instructions"
                onClick={() => setShowGuide(false)}
                className="p-1 rounded hover:bg-surface-subtle"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {inIframe && (
              <div className="mb-3 rounded bg-warning/15 border border-warning/30 px-3 py-2 text-[12px] text-on-surface">
                Installing only works outside the preview frame. Copy the link below and open it directly in{' '}
                <strong>Chrome</strong> (Android) or <strong>Safari</strong> (iPhone).
              </div>
            )}

            {isIOS ? (
              <ol className="list-decimal list-inside space-y-2 text-[13px] text-on-surface-muted">
                <li>
                  Open this link directly in <strong className="text-on-surface">Safari</strong>.
                </li>
                <li>
                  Tap the <strong className="text-on-surface">Share</strong> icon at the bottom of the screen.
                </li>
                <li>
                  Scroll down and tap <strong className="text-on-surface">Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong className="text-on-surface">Add</strong> to launch AMG Attend full-screen.
                </li>
              </ol>
            ) : (
              <ol className="list-decimal list-inside space-y-2 text-[13px] text-on-surface-muted">
                <li>
                  Open this link directly in <strong className="text-on-surface">Google Chrome</strong>.
                </li>
                <li>
                  Tap the <strong className="text-on-surface">⋮ menu</strong> in the top-right corner.
                </li>
                <li>
                  Tap <strong className="text-on-surface">Install app</strong> or{' '}
                  <strong className="text-on-surface">Add to Home screen</strong>.
                </li>
                <li>
                  Confirm <strong className="text-on-surface">Install</strong> to add the app icon to your home screen.
                </li>
              </ol>
            )}

            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex-1 py-2 rounded border border-border-strong bg-surface text-on-surface text-[13px] font-semibold hover:bg-surface-subtle transition-colors"
              >
                {copied ? 'Link Copied' : 'Copy App Link'}
              </button>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex-1 py-2 rounded bg-primary text-on-primary text-[13px] font-semibold hover:bg-primary-hover transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-md bg-warning px-3 py-1.5 text-[12px] font-semibold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Offline Mode — Using cached data</span>
    </div>
  );
};
