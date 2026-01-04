import React, { useEffect } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { StepProps } from '@/lib/wizard/types';
import { CheckCircle2, Upload, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TaxProfile } from '@/lib/tax/types';

export const StepDocuments: React.FC<StepProps> = ({ profile, setProfile }) => {
    const { t } = useLanguage();

    // Sync documents list with income sources
    useEffect(() => {
        const requiredDocs: TaxProfile['documents'] = [];

        // 1. Foreign Income proof
        profile.incomes.forEach(inc => {
            const isForeign = inc.sourceCountry !== 'BG';
            const hasTaxWithheld = inc.taxWithheld > 0;

            if (isForeign || hasTaxWithheld) {
                // Check if doc already exists
                const existing = profile.documents.find(d => d.relatedIncomeId === inc.id);
                if (existing) {
                    requiredDocs.push(existing);
                } else {
                    requiredDocs.push({
                        id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `doc_${inc.id}`,
                        type: hasTaxWithheld ? 'TAX_PAID_PROOF' : 'INCOME_STATEMENT',
                        relatedIncomeId: inc.id,
                        uploaded: false
                    });
                }
            }
        });

        // Only update if count changes to avoid simple loops, in real app need deeper compare
        if (requiredDocs.length !== profile.documents.length) {
            setProfile(prev => ({ ...prev, documents: requiredDocs }));
        }
    }, [profile.incomes.length]); // Simple dependency for now

    const toggleUpload = (docId: string) => {
        setProfile(prev => ({
            ...prev,
            documents: prev.documents.map(d => d.id === docId ? { ...d, uploaded: !d.uploaded } : d)
        }));
    };

    const getIncomeDescription = (incomeId?: string) => {
        const inc = profile.incomes.find(i => i.id === incomeId);
        return inc ? `${inc.category} from ${inc.sourceCountry} (${inc.grossAmount})` : 'Unknown Source';
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            <div>
                <h3 className="text-lg font-medium">{t('wizard.documents.title')}</h3>
                <p className="text-sm text-muted-foreground">{t('wizard.documents.subtitle')}</p>
            </div>

            <div className="grid gap-4">
                {profile.documents.map(doc => (
                    <Card key={doc.id} className={doc.uploaded ? "border-green-200 bg-green-50/50" : ""}>
                        <CardContent className="p-4 flex items-center justify-between">
                            <div className="flex items-start gap-3">
                                <div className={`mt-1 p-2 rounded-full ${doc.uploaded ? 'bg-green-100 text-green-600' : 'bg-muted text-muted-foreground'}`}>
                                    {doc.uploaded ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                                </div>
                                <div>
                                    <h4 className="font-medium text-sm">
                                        {doc.type === 'TAX_PAID_PROOF' ? t('wizard.documents.proofTax') : t('wizard.documents.incomeStmt')}
                                    </h4>
                                    <p className="text-xs text-muted-foreground">{getIncomeDescription(doc.relatedIncomeId)}</p>
                                    {doc.uploaded && <Badge variant="secondary" className="mt-1 text-[10px] text-green-700 bg-green-100 hover:bg-green-100">{t('wizard.documents.uploaded')}</Badge>}
                                </div>
                            </div>

                            <Button variant={doc.uploaded ? "outline" : "default"} size="sm" onClick={() => toggleUpload(doc.id)}>
                                {doc.uploaded ? t('wizard.remove') : t('wizard.documents.upload')}
                                <Upload className="w-4 h-4 ml-2" />
                            </Button>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {profile.documents.length === 0 && (
                <div className="p-12 text-center border-2 border-dashed rounded-lg text-muted-foreground">
                    {t('wizard.documents.noReqs')}
                </div>
            )}
        </div>
    );
};
