import { useEffect, useState } from 'react';
import { getStoredFirebaseConfig, initFirebase, onValue, ref } from '../services/firebase';
import { normalizeHistoryItem } from '../utils/historyRecords';
import { demoHistory } from '../utils/demoHistory';

const pending = { rows: [], loading: true, error: null };

export function useHistorySource(source, user, refresh) {
  const [snapshot, setSnapshot] = useState(null);
  useEffect(() => {
    let active = true;
    const publish = (rows, error = null) => {
      if (active) setSnapshot({ source, user, refresh, rows, error, loading: false });
    };
    const load = data => publish(Object.entries(data).map(([key, item]) =>
      normalizeHistoryItem(item, key)).filter(Boolean));

    if (source === 'demo') {
      publish(demoHistory(Date.now()));
    } else if (source === 'local') {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      fetch('http://localhost:5000/api/history', { signal: controller.signal, cache: 'no-store' })
        .then(response => {
          if (!response.ok) throw new Error('History unavailable');
          return response.json();
        })
        .then(data => {
          if (!Array.isArray(data)) throw new Error('Invalid history response');
          load(data);
        })
        .catch(() => publish([], 'Could not load local history. Start the backend on port 5000 and refresh, or try the sample.'))
        .finally(() => clearTimeout(timeout));
      return () => {
        active = false;
        clearTimeout(timeout);
        controller.abort();
      };
    } else {
      const fb = initFirebase(getStoredFirebaseConfig());
      if (!user || !fb.success || !fb.db) {
        publish([], 'Sign in to a configured Firebase project to read cloud history.');
        return;
      }
      const unsubscribe = onValue(ref(fb.db, 'devices/ANVESHAK-ESP32-01/history'),
        snapshot => load(snapshot.val() ?? {}),
        () => publish([], 'Could not read Firebase history. Check the connection and access permissions.'));
      return () => {
        active = false;
        unsubscribe();
      };
    }
  }, [source, user, refresh]);

  // Never show or export the previous source's data while the next one loads.
  return snapshot?.source === source && snapshot.user === user && snapshot.refresh === refresh
    ? snapshot : pending;
}
