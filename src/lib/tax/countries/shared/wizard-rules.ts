import { TaxProfile } from '../../types';

export function hasIncome(profile: TaxProfile): boolean {
    return profile.incomes.length > 0;
}

export function hasIncomeInCategories(profile: TaxProfile, categories: string[]): boolean {
    const set = new Set(categories.map((c) => c.toUpperCase()));
    return profile.incomes.some((i) => set.has(i.category.toUpperCase()));
}

export function hasUkraineContext(profile: TaxProfile): boolean {
    return !!(
        profile.residencePeriods.some((p) => (p.country || '').toUpperCase() === 'UA') ||
        profile.centerOfVitalInterests?.toUpperCase() === 'UA' ||
        profile.incomes.some((income) =>
            (income.sourceCountry || '').toUpperCase() === 'UA' ||
            (income.workCountry || '').toUpperCase() === 'UA' ||
            income.isFromUkraine
        ) ||
        profile.ukraineAssets?.hasProperty ||
        profile.ukraineAssets?.hasBankAccounts ||
        profile.ukraineAssets?.hasBusiness ||
        profile.ukraineAssets?.soldAssets
    );
}

export function shouldAskSocialInsurance(profile: TaxProfile): boolean {
    return hasIncomeInCategories(profile, ['EMPLOYMENT', 'FREELANCE', 'BUSINESS', 'PENSION', 'OTHER']);
}

export function shouldAskFinancialAssistance(profile: TaxProfile): boolean {
    return !!(
        profile.residenceStatus?.type === 'TEMPORARY_PROTECTION' ||
        hasUkraineContext(profile) ||
        profile.financialAssistance?.receivedGovernmentAid ||
        profile.financialAssistance?.receivedTransfers ||
        profile.financialAssistance?.receivedHumanitarianAid
    );
}

export function hasChildren(profile: TaxProfile): boolean {
    return profile.deductions.children.length > 0;
}

export function isJointFiling(profile: TaxProfile): boolean {
    return profile.filingMode === 'JOINT_SPOUSE';
}

export function shouldAskFamilyStatus(): boolean {
    // Ask about family status for tax calculation purposes
    // Relevant for all countries to determine filing mode and deductions
    return true;
}
