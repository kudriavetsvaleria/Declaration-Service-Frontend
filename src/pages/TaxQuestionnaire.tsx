import { WizardShell } from '@/components/tax-wizard/WizardShell';
import { ErrorBoundary } from '@/components/ErrorBoundary';

export function TaxQuestionnaire() {
  return (
    <ErrorBoundary context="Wizard">
      <WizardShell />
    </ErrorBoundary>
  );
}
