/**
 * Ukraine Double Taxation Treaty data for EU member states.
 * Source: Ukrainian Ministry of Finance (https://mof.gov.ua) + OECD treaty database.
 *
 * All treaties follow the OECD Model Convention structure.
 * Art. 15 governs employment income, Art. 10/11/12 govern dividends/interest/royalties.
 *
 * relieveMethod describes how the RESIDENCE country eliminates double taxation:
 *   - CREDIT: resident can deduct foreign tax paid from domestic tax liability
 *   - EXEMPTION: resident's foreign-source income is exempt from domestic tax
 *     (often "exemption with progression" — income is excluded but raises the rate on remaining income)
 */

export type TreatyReliefMethod = 'CREDIT' | 'EXEMPTION' | 'NONE';

export interface UkraineTreaty {
    /** ISO-3166-1 alpha-2 code of the EU host country */
    hostCountry: string;
    /** Full name for display purposes */
    hostCountryName: string;
    /** Year the treaty entered into force */
    inForceYear: number;
    /**
     * Method used by Ukraine (residence country) to eliminate double taxation
     * for Ukrainian tax residents earning income abroad.
     */
    ukraineRelieveMethod: TreatyReliefMethod;
    /**
     * Method used by the EU host country to eliminate double taxation
     * for its residents earning income in Ukraine.
     */
    hostCountryRelieveMethod: TreatyReliefMethod;
    /** Max withholding rate on dividends under the treaty (%) */
    dividendWithholdingRate: number;
    /** Max withholding rate on interest under the treaty (%) */
    interestWithholdingRate: number;
    /** Max withholding rate on royalties under the treaty (%) */
    royaltiesWithholdingRate: number;
    /**
     * Whether Art. 15 employment income is primarily taxable in the source country
     * (country where work is performed). TRUE for all standard OECD treaties.
     */
    employmentTaxedAtSource: boolean;
    /** Specific notes relevant for Ukrainian citizens */
    notes?: string;
}

/**
 * Treaty database for Ukraine with each EU-27 member state.
 * Keyed by ISO-3166-1 alpha-2 country code.
 */
export const UKRAINE_EU_TREATIES: Record<string, UkraineTreaty> = {
    PL: {
        hostCountry: 'PL',
        hostCountryName: 'Poland',
        inForceYear: 1994,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'CREDIT',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 10,
        royaltiesWithholdingRate: 10,
        employmentTaxedAtSource: true,
        notes: 'Ukrainian citizens with temporary protection in Poland are generally treated as Polish tax residents if they stay >183 days. Treaty Art. 15: employment income taxed in Poland if work is performed there, regardless of 183-day rule when employer is Polish.'
    },
    BG: {
        hostCountry: 'BG',
        hostCountryName: 'Bulgaria',
        inForceYear: 1997,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'EXEMPTION',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 10,
        royaltiesWithholdingRate: 10,
        employmentTaxedAtSource: true,
        notes: 'Bulgaria applies exemption method: income taxed in Ukraine is exempt from Bulgarian tax. Ukraine applies credit method for Bulgarian-source income.'
    },
    DE: {
        hostCountry: 'DE',
        hostCountryName: 'Germany',
        inForceYear: 1996,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'EXEMPTION',
        dividendWithholdingRate: 10,
        interestWithholdingRate: 5,
        royaltiesWithholdingRate: 5,
        employmentTaxedAtSource: true,
        notes: 'Germany uses exemption with progression. Reduced withholding rates applicable on dividends (5% for corporates ≥20% shareholding, 10% otherwise).'
    },
    FR: {
        hostCountry: 'FR',
        hostCountryName: 'France',
        inForceYear: 1999,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'CREDIT',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 10,
        royaltiesWithholdingRate: 10,
        employmentTaxedAtSource: true
    },
    ES: {
        hostCountry: 'ES',
        hostCountryName: 'Spain',
        inForceYear: 1985,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'CREDIT',
        dividendWithholdingRate: 18,
        interestWithholdingRate: 0,
        royaltiesWithholdingRate: 5,
        employmentTaxedAtSource: true,
        notes: 'Older treaty (1985). Interest income is fully exempt from withholding tax under Art. 11.'
    },
    IT: {
        hostCountry: 'IT',
        hostCountryName: 'Italy',
        inForceYear: 2003,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'CREDIT',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 10,
        royaltiesWithholdingRate: 7,
        employmentTaxedAtSource: true
    },
    NL: {
        hostCountry: 'NL',
        hostCountryName: 'Netherlands',
        inForceYear: 1996,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'EXEMPTION',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 10,
        royaltiesWithholdingRate: 10,
        employmentTaxedAtSource: true
    },
    AT: {
        hostCountry: 'AT',
        hostCountryName: 'Austria',
        inForceYear: 1999,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'EXEMPTION',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 5,
        royaltiesWithholdingRate: 5,
        employmentTaxedAtSource: true
    },
    BE: {
        hostCountry: 'BE',
        hostCountryName: 'Belgium',
        inForceYear: 2012,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'EXEMPTION',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 5,
        royaltiesWithholdingRate: 10,
        employmentTaxedAtSource: true,
        notes: 'Newer treaty (2012, in force 2012). Belgium uses exemption with progression method.'
    },
    CZ: {
        hostCountry: 'CZ',
        hostCountryName: 'Czech Republic',
        inForceYear: 1997,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'EXEMPTION',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 5,
        royaltiesWithholdingRate: 10,
        employmentTaxedAtSource: true
    },
    SK: {
        hostCountry: 'SK',
        hostCountryName: 'Slovakia',
        inForceYear: 1997,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'EXEMPTION',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 10,
        royaltiesWithholdingRate: 10,
        employmentTaxedAtSource: true
    },
    HU: {
        hostCountry: 'HU',
        hostCountryName: 'Hungary',
        inForceYear: 1996,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'EXEMPTION',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 10,
        royaltiesWithholdingRate: 5,
        employmentTaxedAtSource: true
    },
    RO: {
        hostCountry: 'RO',
        hostCountryName: 'Romania',
        inForceYear: 1997,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'CREDIT',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 10,
        royaltiesWithholdingRate: 15,
        employmentTaxedAtSource: true
    },
    PT: {
        hostCountry: 'PT',
        hostCountryName: 'Portugal',
        inForceYear: 2001,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'CREDIT',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 10,
        royaltiesWithholdingRate: 10,
        employmentTaxedAtSource: true
    },
    SE: {
        hostCountry: 'SE',
        hostCountryName: 'Sweden',
        inForceYear: 1997,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'EXEMPTION',
        dividendWithholdingRate: 10,
        interestWithholdingRate: 10,
        royaltiesWithholdingRate: 10,
        employmentTaxedAtSource: true
    },
    DK: {
        hostCountry: 'DK',
        hostCountryName: 'Denmark',
        inForceYear: 1997,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'EXEMPTION',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 10,
        royaltiesWithholdingRate: 10,
        employmentTaxedAtSource: true
    },
    FI: {
        hostCountry: 'FI',
        hostCountryName: 'Finland',
        inForceYear: 1995,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'EXEMPTION',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 10,
        royaltiesWithholdingRate: 10,
        employmentTaxedAtSource: true
    },
    LT: {
        hostCountry: 'LT',
        hostCountryName: 'Lithuania',
        inForceYear: 1997,
        ukraineRelieveMethod: 'EXEMPTION',
        hostCountryRelieveMethod: 'EXEMPTION',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 10,
        royaltiesWithholdingRate: 10,
        employmentTaxedAtSource: true,
        notes: 'Both countries use exemption method — one of the few Ukraine treaties with mutual exemption.'
    },
    LV: {
        hostCountry: 'LV',
        hostCountryName: 'Latvia',
        inForceYear: 1996,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'CREDIT',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 10,
        royaltiesWithholdingRate: 10,
        employmentTaxedAtSource: true
    },
    EE: {
        hostCountry: 'EE',
        hostCountryName: 'Estonia',
        inForceYear: 1997,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'CREDIT',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 10,
        royaltiesWithholdingRate: 10,
        employmentTaxedAtSource: true
    },
    GR: {
        hostCountry: 'GR',
        hostCountryName: 'Greece',
        inForceYear: 2004,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'CREDIT',
        dividendWithholdingRate: 10,
        interestWithholdingRate: 10,
        royaltiesWithholdingRate: 10,
        employmentTaxedAtSource: true
    },
    IE: {
        hostCountry: 'IE',
        hostCountryName: 'Ireland',
        inForceYear: 2015,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'CREDIT',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 5,
        royaltiesWithholdingRate: 0,
        employmentTaxedAtSource: true,
        notes: 'Royalties fully exempt from withholding. Newer treaty (in force 2015).'
    },
    LU: {
        hostCountry: 'LU',
        hostCountryName: 'Luxembourg',
        inForceYear: 2017,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'EXEMPTION',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 5,
        royaltiesWithholdingRate: 5,
        employmentTaxedAtSource: true
    },
    HR: {
        hostCountry: 'HR',
        hostCountryName: 'Croatia',
        inForceYear: 1999,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'EXEMPTION',
        dividendWithholdingRate: 10,
        interestWithholdingRate: 10,
        royaltiesWithholdingRate: 10,
        employmentTaxedAtSource: true
    },
    SI: {
        hostCountry: 'SI',
        hostCountryName: 'Slovenia',
        inForceYear: 2004,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'EXEMPTION',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 5,
        royaltiesWithholdingRate: 5,
        employmentTaxedAtSource: true
    },
    // Cyprus and Malta are EU members but have separate treaty considerations
    CY: {
        hostCountry: 'CY',
        hostCountryName: 'Cyprus',
        inForceYear: 2013,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'CREDIT',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 2,
        royaltiesWithholdingRate: 5,
        employmentTaxedAtSource: true
    },
    MT: {
        hostCountry: 'MT',
        hostCountryName: 'Malta',
        inForceYear: 2015,
        ukraineRelieveMethod: 'CREDIT',
        hostCountryRelieveMethod: 'CREDIT',
        dividendWithholdingRate: 15,
        interestWithholdingRate: 10,
        royaltiesWithholdingRate: 10,
        employmentTaxedAtSource: true
    }
};

/** Returns treaty info or null if no treaty exists (should not happen for EU-27). */
export function getTreaty(hostCountry: string): UkraineTreaty | null {
    return UKRAINE_EU_TREATIES[hostCountry.toUpperCase()] ?? null;
}

/** All EU country codes covered by Ukraine DTTs */
export const EU_COUNTRIES_WITH_DTT = Object.keys(UKRAINE_EU_TREATIES);
