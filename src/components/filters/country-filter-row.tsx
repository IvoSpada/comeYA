import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useCountries } from '@/hooks/use-countries';
import { countryName, HOME_COUNTRY } from '@/lib/constants/countries';
import { setCountries, toggleCountry, useCountryFilter } from '@/lib/filters/country-filter-store';
import { spacing } from '@/lib/theme/tokens';
import { makeStyles } from '@/lib/theme/make-styles';
import { useColors } from '@/lib/theme/theme-context';
import { Text } from '@/components/ui/text';
import { SectionLabel } from '@/components/branding/section-label';
import { FilterChip } from '@/components/filters/filter-chip';
import { CountryFilterModal } from '@/components/filters/country-filter-modal';

/**
 * Selector de origen: Argentina tiene botón propio y el resto vive detrás de
 * "Otros", que abre un checklist con los países que realmente hay en la base.
 *
 * Los dos chips escriben en el mismo array (`country-filter-store`), así que
 * se suman en vez de pisarse: Argentina + México devuelve recetas de los dos.
 * La selección es compartida entre Inicio y Recetas para que las dos pantallas
 * no se contradigan.
 */
export function CountryFilterRow() {
  const colors = useColors();
  const styles = useStyles();
  const selected = useCountryFilter();
  const { countries, loading, error, reload } = useCountries();
  const [modalVisible, setModalVisible] = useState(false);

  // El país destacado ya tiene su propio botón: no se repite en el checklist.
  const otherOptions = useMemo(() => countries.filter((option) => option.code !== HOME_COUNTRY), [countries]);
  const otherSelected = useMemo(() => selected.filter((code) => code !== HOME_COUNTRY), [selected]);

  const homeSelected = selected.includes(HOME_COUNTRY);
  const othersLabel = otherSelected.length > 0 ? `Otros (${otherSelected.length})` : 'Otros';

  return (
    <View style={styles.section}>
      <SectionLabel>Origen</SectionLabel>
      <View style={styles.chipRow}>
        <FilterChip
          label={countryName(HOME_COUNTRY)}
          selected={homeSelected}
          onPress={() => toggleCountry(HOME_COUNTRY)}
          accessibilityLabel={`Filtrar recetas de ${countryName(HOME_COUNTRY)}`}
        />
        <FilterChip
          label={othersLabel}
          selected={otherSelected.length > 0}
          onPress={() => setModalVisible(true)}
          icon="chevron-down"
          accessibilityLabel="Elegir otros países de origen"
        />
      </View>

      {selected.length > 0 ? (
        <Text variant="caption" color={colors.inkMuted}>
          Mostrando solo {selected.map(countryName).join(', ')}.
        </Text>
      ) : null}

      <CountryFilterModal
        visible={modalVisible}
        options={otherOptions}
        selected={selected}
        loading={loading}
        error={error}
        onToggle={toggleCountry}
        // "Quitar todos" vacía el checklist, no el chip de Argentina: ese se
        // apaga tocándolo, y borrárselo desde acá sería una sorpresa.
        onClearAll={() => setCountries(selected.filter((code) => code === HOME_COUNTRY))}
        onClose={() => setModalVisible(false)}
        onRetry={reload}
      />
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  section: { gap: spacing.sm },
  chipRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
}));
