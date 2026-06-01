import { TaxProfile } from '../../types';

/**
 * Merges declared Ukrainian assets (property rental, bank interest) into
 * profile.incomes as synthetic entries so every country calculator picks
 * them up automatically without knowing about ukraineAssets directly.
 *
 * IDs prefixed with '__asset__' so the summary UI can optionally label them.
 * Returns the original profile unchanged when there is nothing to inject.
 */
export function injectAssetIncomes(profile: TaxProfile): TaxProfile {
    const assets = profile.ukraineAssets;
    if (!assets) return profile;

    const synthetic: TaxProfile['incomes'] = [];

    // ── Rental income from Ukrainian property ─────────────────────────────────
    if (assets.hasProperty && (assets.propertyRentalIncome ?? 0) > 0) {
        synthetic.push({
            id: '__asset_rental__',
            category: 'RENT',
            sourceCountry: 'UA',
            grossAmount: assets.propertyRentalIncome!,
            currency: 'UAH',
            period: 'YEAR',
            taxWithheld: 0,
            hasProofOfTax: false,
        });
    }

    // ── Bank account interest (Ukrainian deposits) ────────────────────────────
    // For BG: Art. 38а ЗДДФЛ — bank-deposit interest taxed at 8% final rate.
    // For other countries: treated as regular INTEREST income.
    if (assets.hasBankAccounts && (assets.bankInterestIncome ?? 0) > 0) {
        synthetic.push({
            id: '__asset_bank_interest__',
            category: 'INTEREST',
            sourceCountry: 'UA',
            grossAmount: assets.bankInterestIncome!,
            currency: 'UAH',
            period: 'YEAR',
            taxWithheld: 0,
            hasProofOfTax: false,
            interestType: 'BANK_DEPOSIT',
        });
    }

    if (synthetic.length === 0) return profile;

    return { ...profile, incomes: [...profile.incomes, ...synthetic] };
}
