import { TaxProfile, Severity } from './types';

export interface ValidationResult {
    field: string;
    message: string;
    severity: Severity;
}

export function validateProfile(profile: TaxProfile): ValidationResult[] {
    const errors: ValidationResult[] = [];

    // 1. Residence Validation
    if (profile.centerOfVitalInterests === 'UNCERTAIN') {
        errors.push({
            field: 'centerOfVitalInterests',
            message: 'Vital interests must be specified for tax status determination.',
            severity: 'WARNING'
        });
    }

    // 2. Income Validation
    profile.incomes.forEach((inc, idx) => {
        if (!inc.sourceCountry) {
            errors.push({
                field: `incomes[${idx}].sourceCountry`,
                message: 'Source country is required for all incomes.',
                severity: 'BLOCKING'
            });
        }
        if (inc.grossAmount < 0) {
            errors.push({
                field: `incomes[${idx}].grossAmount`,
                message: 'Gross amount cannot be negative.',
                severity: 'BLOCKING'
            });
        }
        if (inc.taxWithheld > inc.grossAmount) {
            errors.push({
                field: `incomes[${idx}].taxWithheld`,
                message: 'Tax withheld cannot exceed gross amount.',
                severity: 'WARNING'
            });
        }
    });

    // 3. Document Validation
    const missingDocs = profile.documents.filter(d => !d.uploaded);
    if (missingDocs.length > 0) {
        errors.push({
            field: 'documents',
            message: `${missingDocs.length} required documents are missing.`,
            severity: 'WARNING'
        });
    }

    return errors;
}
