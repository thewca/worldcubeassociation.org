import {
  Combobox,
  Field,
  Text,
  Portal,
  useFilter,
  useListCollection,
} from "@chakra-ui/react";
import WcaFlag from "@/components/WcaFlag";
import countries from "@/lib/wca/data/countries";
import { TFunction } from "i18next";
import continents from "@/lib/wca/data/continents";
import { JSX, useState } from "react";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { getCollator } from "@/lib/i18n/collation";

interface RegionSelectorProps {
  onlyCountries?: boolean;
  label: string;
  region?: string;
  onRegionChange: (region: string) => void;
  nullable?: boolean;
  disabled?: boolean;
  error?: string;
  name?: string;
  t: TFunction;
}

export const ALL_REGIONS_VALUE = "all";

type RegionSelectorOption = {
  key: string;
  label: string;
  value: string;
  disabled?: boolean;
  flag?: JSX.Element;
  content?: JSX.Element;
  centered?: boolean;
};

const allRegionsOption = (t: TFunction) => ({
  key: "all",
  label: t("common.all_regions"),
  value: ALL_REGIONS_VALUE,
});

const continentOptions = (t: TFunction, collator: Intl.Collator) =>
  Object.values(continents.real)
    .map((continent) => ({
      key: continent.id,
      label: t(`continents.${continent.name}`),
      value: continent.id,
    }))
    .toSorted((a, b) => collator.compare(a.label, b.label));

const countryOptions = (t: TFunction, collator: Intl.Collator) =>
  Object.values(countries.real)
    .map((country) => ({
      key: country.id,
      label: t(`countries.${country.iso2}`),
      flag: <WcaFlag code={country.iso2} size="lg" />,
      value: country.iso2,
    }))
    .toSorted((a, b) => collator.compare(a.label, b.label));

const regionsOptions = (t: TFunction, collator: Intl.Collator) =>
  [
    allRegionsOption(t),
    {
      key: "continents_header",
      label: "",
      disabled: true,
      centered: true,
      content: (
        <Text textStyle="s4" fontSize="xs">
          {t("common.continent")}
        </Text>
      ),
    },
    ...continentOptions(t, collator),
    {
      key: "countries_header",
      label: "",
      disabled: true,
      centered: true,
      content: (
        <Text textStyle="s4" fontSize="xs">
          {t("common.country")}
        </Text>
      ),
    },
    ...countryOptions(t, collator),
  ] as RegionSelectorOption[];

export default function RegionSelector({
  onlyCountries = false,
  label,
  region,
  onRegionChange,
  nullable = false,
  disabled = false,
  error = undefined,
  name,
  t,
}: RegionSelectorProps) {
  const locale = useLocale();
  const collator = getCollator(locale);
  const { contains } = useFilter({ sensitivity: "base" });
  const [inputValue, setInputValue] = useState("");

  const items: RegionSelectorOption[] = onlyCountries
    ? countryOptions(t, collator)
    : regionsOptions(t, collator);

  const { collection, filter } = useListCollection({
    initialItems: items,
    filter: contains,
  });

  return (
    <Field.Root alignItems="start">
      <Field.Label textStyle="label">{label}</Field.Label>
      <Combobox.Root
        lazyMount
        collection={collection}
        onInputValueChange={(e) => {
          setInputValue(e.inputValue);
          filter(e.inputValue);
        }}
        inputBehavior="autohighlight"
        onValueChange={(e) => onRegionChange(e.value[0])}
        width="100%"
        value={region ? [region] : undefined}
        disabled={disabled}
        defaultValue={[ALL_REGIONS_VALUE]}
        invalid={error !== undefined}
        selectionBehavior={nullable ? "clear" : "replace"}
      >
        <Combobox.Context>
          {(api) => (
            <Combobox.Control>
              <Combobox.Input
                placeholder={name}
                cursor="pointer"
                autoComplete="off"
                data-1p-ignore
                data-lpignore="true"
                onClick={() => api.setOpen(!api.open)}
                // Focusing an input that already holds a region otherwise shows that one
                // region filtered down to itself, so you have to clear it by hand before
                // you can type or browse. The selection itself is untouched, so the list
                // still opens with the current region checked.
                onFocus={() => api.setInputValue("")}
                // Tabbing away otherwise discards what was typed and snaps back to the
                // current selection, so commit the highlighted (first) match instead.
                onKeyDown={(e) => {
                  if (e.key !== "Tab" || inputValue === "") return;

                  const firstMatch = collection.items.find(
                    (item) => !item.disabled,
                  );

                  if (firstMatch) onRegionChange(firstMatch.value);
                }}
              />
              <Combobox.IndicatorGroup>
                {/* Clearing is how you start a new search, so reopen the list on the
                    way out rather than leaving an empty, closed field. */}
                <Combobox.ClearTrigger
                  cursor="pointer"
                  onClick={() => api.setOpen(true)}
                />
                <Combobox.Trigger />
              </Combobox.IndicatorGroup>
            </Combobox.Control>
          )}
        </Combobox.Context>
        <Portal>
          <Combobox.Positioner>
            <Combobox.Content>
              <Combobox.Empty>
                {t("search_results.index.not_found.generic")}
              </Combobox.Empty>
              {collection.items.map((item) => (
                <Combobox.Item
                  item={item}
                  key={item.key}
                  justifyContent={item.centered ? "center" : "start"}
                >
                  {item.flag}
                  {item.content ?? item.label}
                  <Combobox.ItemIndicator />
                </Combobox.Item>
              ))}
            </Combobox.Content>
          </Combobox.Positioner>
        </Portal>
      </Combobox.Root>
    </Field.Root>
  );
}
