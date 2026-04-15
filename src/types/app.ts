// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Zahleneingabe {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    bezeichnung?: string;
    wert?: number;
    einheit?: string;
    kategorie?: LookupValue;
    datum?: string; // Format: YYYY-MM-DD oder ISO String
    anmerkung?: string;
  };
}

export const APP_IDS = {
  ZAHLENEINGABE: '69dfa64fa9f3e7b02499c842',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'zahleneingabe': {
    kategorie: [{ key: "messwert", label: "Messwert" }, { key: "statistik", label: "Statistik" }, { key: "finanzen", label: "Finanzen" }, { key: "sonstiges", label: "Sonstiges" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'zahleneingabe': {
    'bezeichnung': 'string/text',
    'wert': 'number',
    'einheit': 'string/text',
    'kategorie': 'lookup/select',
    'datum': 'date/date',
    'anmerkung': 'string/textarea',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateZahleneingabe = StripLookup<Zahleneingabe['fields']>;