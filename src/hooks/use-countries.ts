import { useCallback, useEffect, useState } from 'react';
import { fetchCountries, type CountryOption } from '@/lib/api/recipes';

interface UseCountriesResult {
  countries: CountryOption[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * Los orígenes presentes en el catálogo. Se cachea a nivel de módulo porque no
 * cambia salvo que se vuelva a sembrar la base, y lo piden dos pantallas.
 */
let cached: CountryOption[] | null = null;

export function useCountries(): UseCountriesResult {
  const [countries, setCountries] = useState<CountryOption[]>(cached ?? []);
  const [loading, setLoading] = useState(cached === null);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (cached !== null && reloadToken === 0) return;

    let active = true;
    setLoading(true);
    fetchCountries()
      .then((options) => {
        cached = options;
        if (!active) return;
        setCountries(options);
        setError(null);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'No pudimos cargar los orígenes.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadToken]);

  const reload = useCallback(() => {
    cached = null;
    setError(null);
    setReloadToken((n) => n + 1);
  }, []);

  return { countries, loading, error, reload };
}
