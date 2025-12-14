import { useOnlineStatus } from '@/hooks/use-online-status';
import { WifiOff, Wifi, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useState, useEffect } from 'react';

export function OfflineIndicator() {
  const { isOnline, wasOffline } = useOnlineStatus();
  const [showReconnected, setShowReconnected] = useState(false);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  useEffect(() => {
    if (isOnline && wasOffline) {
      setShowReconnected(true);
      const timer = setTimeout(() => setShowReconnected(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [isOnline, wasOffline]);

  useEffect(() => {
    const checkPendingSyncs = async () => {
      try {
        const { offlineStorage } = await import('@/lib/offlineStorage');
        const pendingSyncs = await offlineStorage.getPendingSyncs();
        setPendingSyncCount(pendingSyncs.length);
      } catch {
        setPendingSyncCount(0);
      }
    };

    checkPendingSyncs();
    const interval = setInterval(checkPendingSyncs, 10000);
    return () => clearInterval(interval);
  }, [isOnline]);

  if (isOnline && !showReconnected && pendingSyncCount === 0) {
    return null;
  }

  if (showReconnected) {
    return (
      <div className="fixed bottom-4 left-4 right-4 z-50 md:left-auto md:right-4 md:w-auto">
        <div className="bg-green-500 text-white px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 text-sm">
          <Wifi className="h-4 w-4" />
          <span>Back online</span>
          {pendingSyncCount > 0 && (
            <span className="text-green-100">
              - Syncing {pendingSyncCount} item{pendingSyncCount > 1 ? 's' : ''}...
            </span>
          )}
        </div>
      </div>
    );
  }

  if (!isOnline) {
    return (
      <div className="fixed bottom-4 left-4 right-4 z-50 md:left-auto md:right-4 md:w-auto">
        <div className="bg-amber-500 text-white px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 text-sm">
          <WifiOff className="h-4 w-4" />
          <span>You're offline - changes will sync when connected</span>
        </div>
      </div>
    );
  }

  if (pendingSyncCount > 0) {
    return (
      <div className="fixed bottom-4 left-4 right-4 z-50 md:left-auto md:right-4 md:w-auto">
        <div className="bg-blue-500 text-white px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 text-sm">
          <RefreshCw className="h-4 w-4 animate-spin" />
          <span>Syncing {pendingSyncCount} offline change{pendingSyncCount > 1 ? 's' : ''}...</span>
        </div>
      </div>
    );
  }

  return null;
}
