import { useState, useCallback } from 'react';

/**
 * Browser Geolocation hook using navigator.geolocation.getCurrentPosition().
 * Strictly requests permission on explicit user action and never fabricates fallback coordinates.
 */
export function useBrowserGeolocation() {
  const [coords, setCoords] = useState(null);
  const [accuracyMeters, setAccuracyMeters] = useState(null);
  const [status, setStatus] = useState('idle'); // 'idle' | 'locating' | 'granted' | 'denied' | 'unavailable' | 'timeout' | 'unsupported'
  const [errorMessage, setErrorMessage] = useState('');

  const handleSuccess = useCallback((position) => {
    const lat = Number(position?.coords?.latitude);
    const lng = Number(position?.coords?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setCoords(null);
      setStatus('unavailable');
      setErrorMessage('Browser returned invalid GPS coordinates. Select a city manually instead.');
      return;
    }

    setCoords({ lat, lng });
    setAccuracyMeters(
      Number.isFinite(Number(position?.coords?.accuracy))
        ? Math.round(Number(position.coords.accuracy))
        : null
    );
    setStatus('granted');
    setErrorMessage('');
  }, []);

  const handleFinalError = useCallback((err) => {
    setCoords(null);
    setAccuracyMeters(null);

    const code = err?.code;
    if (code === 1) {
      setStatus('denied');
      setErrorMessage(
        'Location permission was denied. Showing city-based results below — enable location access in your browser if you want GPS distance sorting.'
      );
    } else if (code === 3) {
      setStatus('timeout');
      setErrorMessage(
        'Location request timed out before receiving a GPS fix. Showing city-based results below — you can retry or pick a city manually.'
      );
    } else {
      setStatus('unavailable');
      setErrorMessage(
        'Current device location is unavailable right now. Showing city-based results below.'
      );
    }
  }, []);

  const requestLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setCoords(null);
      setStatus('unsupported');
      setErrorMessage('Geolocation is not supported in this browser. Filter manually by city or area.');
      return;
    }

    setStatus('locating');
    setErrorMessage('');

    navigator.geolocation.getCurrentPosition(
      handleSuccess,
      (firstErr) => {
        // Retry once with standard network accuracy when strict GPS times out on desktop/laptops
        if (firstErr?.code === 3) {
          navigator.geolocation.getCurrentPosition(
            handleSuccess,
            handleFinalError,
            { enableHighAccuracy: false, timeout: 8000, maximumAge: 30000 }
          );
          return;
        }
        handleFinalError(firstErr);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, [handleSuccess, handleFinalError]);

  const clearLocation = useCallback(() => {
    setCoords(null);
    setAccuracyMeters(null);
    setStatus('idle');
    setErrorMessage('');
  }, []);

  return {
    coords,
    accuracyMeters,
    status,
    errorMessage,
    isLocating: status === 'locating',
    isGpsActive: status === 'granted' && coords !== null,
    requestLocation,
    clearLocation,
  };
}
