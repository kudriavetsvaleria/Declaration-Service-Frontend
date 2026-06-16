import { WizardShell } from '@/components/tax-wizard/WizardShell';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { usePageTitle } from '@/hooks/usePageTitle';

export function TaxQuestionnaire() {
  usePageTitle('Розрахунок податків');
  return (
    <ErrorBoundary context="Wizard">
      <WizardShell />
    </ErrorBoundary>
  );
}
