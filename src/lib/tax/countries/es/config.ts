// Spain tax configuration
// NOTE: progressiveBrackets contain STATE-LEVEL rates only (tramo estatal).
// Actual IRPF = state portion + autonomous community portion.
// Select autonomous community to get the combined rate.

/**
 * Regional (autonomic) IRPF brackets - tramo autonómico, 2024.
 * Source: AEAT / official CCAA fiscal bulletins.
 * País Vasco and Navarra use separate foral systems - NOT included here.
 */
export const ES_REGIONAL_BRACKETS: Record<string, Array<{ from: number; to: number; rate: number }>> = {
    MAD: [ // Comunidad de Madrid (lowest in Spain)
        { from: 0,       to: 12450,    rate: 0.090 },
        { from: 12450,   to: 17707,    rate: 0.095 },
        { from: 17707,   to: 33007,    rate: 0.100 },
        { from: 33007,   to: 53407,    rate: 0.110 },
        { from: 53407,   to: Infinity, rate: 0.125 },
    ],
    CAT: [ // Cataluña (highest along with Asturias)
        { from: 0,       to: 17707,    rate: 0.105 },
        { from: 17707,   to: 33007,    rate: 0.120 },
        { from: 33007,   to: 53407,    rate: 0.140 },
        { from: 53407,   to: 90000,    rate: 0.155 },
        { from: 90000,   to: 120000,   rate: 0.185 },
        { from: 120000,  to: 175000,   rate: 0.215 },
        { from: 175000,  to: Infinity, rate: 0.255 },
    ],
    AND: [ // Andalucía
        { from: 0,       to: 12450,    rate: 0.095 },
        { from: 12450,   to: 20200,    rate: 0.120 },
        { from: 20200,   to: 35200,    rate: 0.140 },
        { from: 35200,   to: 60000,    rate: 0.185 },
        { from: 60000,   to: Infinity, rate: 0.225 },
    ],
    VAL: [ // Comunitat Valenciana
        { from: 0,       to: 12450,    rate: 0.100 },
        { from: 12450,   to: 20200,    rate: 0.125 },
        { from: 20200,   to: 35200,    rate: 0.155 },
        { from: 35200,   to: 60000,    rate: 0.195 },
        { from: 60000,   to: 120000,   rate: 0.235 },
        { from: 120000,  to: Infinity, rate: 0.250 },
    ],
    GAL: [ // Galicia
        { from: 0,       to: 12450,    rate: 0.095 },
        { from: 12450,   to: 20200,    rate: 0.120 },
        { from: 20200,   to: 35200,    rate: 0.140 },
        { from: 35200,   to: 60000,    rate: 0.185 },
        { from: 60000,   to: Infinity, rate: 0.225 },
    ],
    ARA: [ // Aragón
        { from: 0,       to: 12450,    rate: 0.100 },
        { from: 12450,   to: 15320,    rate: 0.120 },
        { from: 15320,   to: 19291,    rate: 0.140 },
        { from: 19291,   to: 34360,    rate: 0.165 },
        { from: 34360,   to: 57614,    rate: 0.200 },
        { from: 57614,   to: Infinity, rate: 0.250 },
    ],
    AST: [ // Asturias
        { from: 0,       to: 12450,    rate: 0.100 },
        { from: 12450,   to: 17707,    rate: 0.120 },
        { from: 17707,   to: 33007,    rate: 0.140 },
        { from: 33007,   to: 53407,    rate: 0.185 },
        { from: 53407,   to: 70000,    rate: 0.215 },
        { from: 70000,   to: 90000,    rate: 0.225 },
        { from: 90000,   to: Infinity, rate: 0.250 },
    ],
    CAN: [ // Canarias
        { from: 0,       to: 13050,    rate: 0.090 },
        { from: 13050,   to: 17707,    rate: 0.115 },
        { from: 17707,   to: 33007,    rate: 0.140 },
        { from: 33007,   to: 53407,    rate: 0.185 },
        { from: 53407,   to: Infinity, rate: 0.235 },
    ],
    BAL: [ // Illes Balears
        { from: 0,       to: 10000,    rate: 0.095 },
        { from: 10000,   to: 18000,    rate: 0.115 },
        { from: 18000,   to: 30000,    rate: 0.145 },
        { from: 30000,   to: 48000,    rate: 0.195 },
        { from: 48000,   to: 70000,    rate: 0.225 },
        { from: 70000,   to: 100000,   rate: 0.235 },
        { from: 100000,  to: Infinity, rate: 0.245 },
    ],
    MUR: [ // Región de Murcia
        { from: 0,       to: 12450,    rate: 0.095 },
        { from: 12450,   to: 20200,    rate: 0.115 },
        { from: 20200,   to: 35200,    rate: 0.140 },
        { from: 35200,   to: 60000,    rate: 0.190 },
        { from: 60000,   to: Infinity, rate: 0.235 },
    ],
};

export const ES_COMMUNITY_NAMES: Record<string, string> = {
    MAD: 'Comunidad de Madrid',
    CAT: 'Cataluña',
    AND: 'Andalucía',
    VAL: 'Comunitat Valenciana',
    GAL: 'Galicia',
    ARA: 'Aragón',
    AST: 'Asturias',
    CAN: 'Canarias',
    BAL: 'Illes Balears',
    MUR: 'Región de Murcia',
};

export const ES_TAX_CONFIG = {
    countryCode: 'ES',
    countryName: 'Spain',
    currency: 'EUR',
    // STATE-ONLY rates (tramo estatal). Combined = state + regional.
    regionalTaxNote: 'Brackets show state rates only. Select your autonomous community above to compute total IRPF. Combined top rate: ~34.5% (Madrid) to ~54% (Cataluña). País Vasco and Navarra have separate foral systems.',
    progressiveBrackets: [
        { from: 0,      to: 12450,    rate: 0.19 },
        { from: 12450,  to: 20200,    rate: 0.24 },
        { from: 20200,  to: 35200,    rate: 0.30 },
        { from: 35200,  to: 60000,    rate: 0.37 },
        { from: 60000,  to: Infinity, rate: 0.45 },
    ],
    savingsBrackets: [
        { from: 0,       to: 6000,    rate: 0.19 },
        { from: 6000,    to: 50000,   rate: 0.21 },
        { from: 50000,   to: 200000,  rate: 0.23 },
        { from: 200000,  to: 300000,  rate: 0.27 },
        { from: 300000,  to: Infinity, rate: 0.28 },
    ],
    exchangeRates: {
        EUR: 1,
        PLN: 0.23,
        USD: 0.92,
        GBP: 1.17,
        CZK: 0.04,
        UAH: 0.022  // 1 UAH ≈ 0.022 EUR (1 EUR ≈ 45.5 UAH, per UA_TAX_CONFIG)
    }
};
