import {
  Badge,
  FormatNumber,
  HStack,
  Span,
  type StackProps,
} from "@chakra-ui/react";
import currencies from "@/lib/wca/data/currencies";

export default function CurrencyValue({
  lowestDenomination,
  currencyCode,
  wrap,
}: Pick<StackProps, "wrap"> & {
  lowestDenomination: number | null;
  currencyCode: string;
}) {
  const currency = currencies.byIsoCode[currencyCode];
  const amount = (lowestDenomination ?? 0) / currency.subunit_to_unit;

  return (
    <HStack wrap={wrap}>
      <Span>
        {currency.symbol_first && currency.symbol}
        <FormatNumber
          value={amount}
          minimumFractionDigits={
            Number.isInteger(amount) ? 0 : currency.decimal_places
          }
          maximumFractionDigits={currency.decimal_places}
        />
        {!currency.symbol_first && ` ${currency.symbol}`}
      </Span>
      <Badge variant="solid">{currencyCode}</Badge>
    </HStack>
  );
}
