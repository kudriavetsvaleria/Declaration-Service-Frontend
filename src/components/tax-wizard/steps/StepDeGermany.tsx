import React from 'react';
import { useLanguage } from '@/i18n/LanguageContext';
import { StepProps } from '@/lib/wizard/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Info } from 'lucide-react';

const CURRENCIES = ['EUR', 'USD', 'PLN', 'UAH'];

function l(uk: string, en: string, lang: string) {
    return lang === 'en' ? en : uk;
}

/**
 * Germany-specific wizard steps. Branches on stepId — keeps related fields
 * (commute, home-office, Kirchensteuer, spouse income, childcare, §35a)
 * in one file because they share styling and many helpers.
 *
 * Tax basis is documented inline next to each field so reviewers can match
 * the UI directly against the calculator's deductions.
 */
export const StepDeGermany: React.FC<StepProps> = ({ profile, setProfile, stepId }) => {
    const { language } = useLanguage();
    const lang = language;

    // ─── §9 Abs. 1 Nr. 4 EStG — Entfernungspauschale ───
    if (stepId === 'de_commute') {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <h2 style={{ fontSize: 20, fontWeight: 700 }}>
                    {l('Шлях на роботу (Pendlerpauschale)', 'Commute (Pendlerpauschale)', lang)}
                </h2>
                <p style={{ color: '#64748b', fontSize: 14 }}>
                    {l(
                        '§9 Abs. 1 Nr. 4 EStG. Перші 20 км — 0,30 €/км; від 21 км — 0,38 €/км. Річний ліміт 4 500 EUR (без власного авто).',
                        '§9 Abs. 1 Nr. 4 EStG. First 20 km at €0.30/km; from km 21 at €0.38/km. Annual cap 4,500 EUR unless using own car.',
                        lang
                    )}
                </p>

                <Card><CardContent style={{ padding: 16, display: 'grid', gap: 14 }}>
                    <div>
                        <Label htmlFor="de_distance">
                            {l('Відстань в один кінець, км', 'One-way distance, km', lang)}
                        </Label>
                        <Input
                            id="de_distance"
                            type="number" inputMode="decimal" min={0} step={0.5}
                            value={profile.deCommuteDistanceKm ?? ''}
                            onChange={e => setProfile(p => ({
                                ...p,
                                deCommuteDistanceKm: e.target.value === '' ? undefined : Number(e.target.value),
                            }))}
                            placeholder="0"
                        />
                    </div>
                    <div>
                        <Label htmlFor="de_days">
                            {l('Робочих днів на рік', 'Working days per year', lang)}
                        </Label>
                        <Input
                            id="de_days"
                            type="number" inputMode="numeric" min={0} max={366} step={1}
                            value={profile.deCommuteWorkingDays ?? ''}
                            onChange={e => setProfile(p => ({
                                ...p,
                                deCommuteWorkingDays: e.target.value === '' ? undefined : Math.round(Number(e.target.value)),
                            }))}
                            placeholder={l('~220', '~220', lang)}
                        />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <Switch
                            id="de_own_car"
                            checked={profile.deCommuteOwnCar === true}
                            onCheckedChange={v => setProfile(p => ({ ...p, deCommuteOwnCar: v }))}
                        />
                        <Label htmlFor="de_own_car" style={{ cursor: 'pointer' }}>
                            {l(
                                'Користувався власним або службовим авто (знімає ліміт 4 500 EUR)',
                                'Used own or company car (waives the 4,500 EUR cap)',
                                lang
                            )}
                        </Label>
                    </div>
                </CardContent></Card>
            </div>
        );
    }

    // ─── §4 Abs. 5 Nr. 6c EStG — Home-Office-Pauschale ───
    if (stepId === 'de_home_office') {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <h2 style={{ fontSize: 20, fontWeight: 700 }}>
                    {l('Робота з дому (Home-Office-Pauschale)', 'Home-office (Home-Office-Pauschale)', lang)}
                </h2>
                <p style={{ color: '#64748b', fontSize: 14 }}>
                    {l(
                        '§4 Abs. 5 Nr. 6c EStG: 6 €/день, максимум 210 днів = 1 260 EUR/рік.',
                        '§4 Abs. 5 Nr. 6c EStG: 6 €/day, capped at 210 days = 1,260 EUR/year.',
                        lang
                    )}
                </p>
                <Card><CardContent style={{ padding: 16 }}>
                    <Label htmlFor="de_ho_days">
                        {l('Днів роботи з дому за рік', 'Home-office days this year', lang)}
                    </Label>
                    <Input
                        id="de_ho_days"
                        type="number" inputMode="numeric" min={0} max={210} step={1}
                        value={profile.deHomeOfficeDays ?? ''}
                        onChange={e => setProfile(p => ({
                            ...p,
                            deHomeOfficeDays: e.target.value === '' ? undefined : Math.min(210, Math.max(0, Math.round(Number(e.target.value)))),
                        }))}
                        placeholder="0"
                    />
                </CardContent></Card>
            </div>
        );
    }

    // ─── Kirchensteuer (§51a EStG) ───
    if (stepId === 'de_church_tax') {
        const current = profile.deChurchTaxRate ?? 0;
        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <h2 style={{ fontSize: 20, fontWeight: 700 }}>
                    {l('Церковний податок (Kirchensteuer)', 'Church tax (Kirchensteuer)', lang)}
                </h2>
                <p style={{ color: '#64748b', fontSize: 14 }}>
                    {l(
                        'Сплачують лише члени зареєстрованих релігійних громад. 8% у Баварії та Баден-Вюртембергу, 9% в інших землях.',
                        'Paid only by registered members of religious communities. 8% in Bavaria & Baden-Württemberg, 9% elsewhere.',
                        lang
                    )}
                </p>
                <Card><CardContent style={{ padding: 16, display: 'grid', gap: 14 }}>
                    <div>
                        <Label>{l('Ставка', 'Rate', lang)}</Label>
                        <Select
                            value={String(current)}
                            onValueChange={v => setProfile(p => ({
                                ...p,
                                deChurchTaxRate: (Number(v) || 0) as 0 | 0.08 | 0.09,
                            }))}
                        >
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="0">{l('Не сплачую', 'Not paid', lang)}</SelectItem>
                                <SelectItem value="0.08">{l('8% (Bayern, Baden-Württemberg)', '8% (Bavaria, Baden-Württemberg)', lang)}</SelectItem>
                                <SelectItem value="0.09">{l('9% (інші землі)', '9% (other Länder)', lang)}</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <Label htmlFor="de_church_prior">
                            {l('Сплачено Kirchensteuer у попередньому році, EUR', 'Kirchensteuer paid in prior year, EUR', lang)}
                        </Label>
                        <Input
                            id="de_church_prior"
                            type="number" inputMode="decimal" min={0} step={1}
                            value={profile.deChurchTaxPaidPriorYear ?? ''}
                            onChange={e => setProfile(p => ({
                                ...p,
                                deChurchTaxPaidPriorYear: e.target.value === '' ? undefined : Number(e.target.value),
                            }))}
                            placeholder="0"
                        />
                        <p style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                            {l(
                                '§10 Abs. 1 Nr. 4 EStG — Sonderausgabe цього року.',
                                '§10 Abs. 1 Nr. 4 EStG — Sonderausgabe in the current year.',
                                lang
                            )}
                        </p>
                    </div>
                </CardContent></Card>
            </div>
        );
    }

    // ─── §32a Abs. 5 EStG — Ehegattensplitting: дохід дружини/чоловіка ───
    if (stepId === 'de_spouse_income') {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <h2 style={{ fontSize: 20, fontWeight: 700 }}>
                    {l('Дохід дружини/чоловіка (Splittingtarif)', "Spouse income (Splittingtarif)", lang)}
                </h2>
                <p style={{ color: '#64748b', fontSize: 14 }}>
                    {l(
                        '§32a Abs. 5 EStG. Для коректного розрахунку Ehegattensplitting вкажіть оподатковуваний річний дохід другого з подружжя.',
                        '§32a Abs. 5 EStG. For accurate Ehegattensplitting, enter the spouse\'s annual taxable income.',
                        lang
                    )}
                </p>
                <Card><CardContent style={{ padding: 16, display: 'grid', gap: 14 }}>
                    <div>
                        <Label htmlFor="de_spouse_amount">
                            {l('Річний дохід дружини/чоловіка', 'Spouse annual income', lang)}
                        </Label>
                        <Input
                            id="de_spouse_amount"
                            type="number" inputMode="decimal" min={0} step={100}
                            value={profile.spouseAnnualIncome ?? ''}
                            onChange={e => setProfile(p => ({
                                ...p,
                                spouseAnnualIncome: e.target.value === '' ? undefined : Number(e.target.value),
                            }))}
                            placeholder="0"
                        />
                    </div>
                    <div>
                        <Label>{l('Валюта', 'Currency', lang)}</Label>
                        <Select
                            value={profile.spouseAnnualIncomeCurrency ?? 'EUR'}
                            onValueChange={v => setProfile(p => ({ ...p, spouseAnnualIncomeCurrency: v }))}
                        >
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                {CURRENCIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                </CardContent></Card>
            </div>
        );
    }

    // ─── Kinderbetreuungskosten (§10 Abs. 1 Nr. 5 EStG) ───
    if (stepId === 'de_childcare') {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <h2 style={{ fontSize: 20, fontWeight: 700 }}>
                    {l('Витрати на догляд за дітьми', 'Childcare costs', lang)}
                </h2>
                <p style={{ color: '#64748b', fontSize: 14 }}>
                    {l(
                        '§10 Abs. 1 Nr. 5 EStG. 2/3 від витрат вираховуються, максимум 4 000 EUR/дитину (4 800 EUR з 2025 р.), вік до 14 років або з інвалідністю.',
                        '§10 Abs. 1 Nr. 5 EStG. Two-thirds of costs are deductible, capped at 4,000 EUR/child (4,800 EUR from 2025), age under 14 or disabled.',
                        lang
                    )}
                </p>
                <Card><CardContent style={{ padding: 16 }}>
                    <Label htmlFor="de_childcare">
                        {l('Загальні витрати за рік, EUR', 'Total annual costs, EUR', lang)}
                    </Label>
                    <Input
                        id="de_childcare"
                        type="number" inputMode="decimal" min={0} step={50}
                        value={profile.deChildcareCostsTotal ?? ''}
                        onChange={e => setProfile(p => ({
                            ...p,
                            deChildcareCostsTotal: e.target.value === '' ? undefined : Number(e.target.value),
                        }))}
                        placeholder="0"
                    />
                    <p style={{ fontSize: 12, color: '#64748b', marginTop: 6 }}>
                        <Info size={11} style={{ display: 'inline', marginRight: 4 }} />
                        {l(
                            'Включає Kindergarten, Tagesmutter, школу продовженого дня. Потрібен рахунок і безготівкова оплата.',
                            'Includes Kindergarten, day-mother, after-school care. Invoice and cashless payment required.',
                            lang
                        )}
                    </p>
                </CardContent></Card>
            </div>
        );
    }

    // ─── §35a EStG — Haushaltsnahe + Handwerker ───
    if (stepId === 'de_household_services') {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <h2 style={{ fontSize: 20, fontWeight: 700 }}>
                    {l('Послуги для домогосподарства (§35a)', 'Household services (§35a)', lang)}
                </h2>
                <p style={{ color: '#64748b', fontSize: 14 }}>
                    {l(
                        'Прямий кредит з податку: 20% від витрат. Потрібен рахунок і безготівкова оплата.',
                        'Direct tax credit: 20% of cost. Invoice + cashless payment required.',
                        lang
                    )}
                </p>
                <Card><CardContent style={{ padding: 16, display: 'grid', gap: 14 }}>
                    <div>
                        <Label htmlFor="de_household">
                            {l(
                                'Haushaltsnahe Dienstleistungen (прибирання, садівник, доглядальник), EUR — макс. кредит 4 000 EUR',
                                'Household services (cleaning, gardener, in-home care), EUR — max credit 4,000 EUR',
                                lang
                            )}
                        </Label>
                        <Input
                            id="de_household"
                            type="number" inputMode="decimal" min={0} step={50}
                            value={profile.deHouseholdServiceCosts ?? ''}
                            onChange={e => setProfile(p => ({
                                ...p,
                                deHouseholdServiceCosts: e.target.value === '' ? undefined : Number(e.target.value),
                            }))}
                            placeholder="0"
                        />
                    </div>
                    <div>
                        <Label htmlFor="de_craftsman">
                            {l(
                                'Handwerkerleistungen — лише вартість праці (не матеріали), EUR — макс. кредит 1 200 EUR',
                                'Tradesperson services — labour only (not materials), EUR — max credit 1,200 EUR',
                                lang
                            )}
                        </Label>
                        <Input
                            id="de_craftsman"
                            type="number" inputMode="decimal" min={0} step={50}
                            value={profile.deCraftsmanLabourCosts ?? ''}
                            onChange={e => setProfile(p => ({
                                ...p,
                                deCraftsmanLabourCosts: e.target.value === '' ? undefined : Number(e.target.value),
                            }))}
                            placeholder="0"
                        />
                    </div>
                </CardContent></Card>
            </div>
        );
    }

    return (
        <div style={{ color: '#64748b' }}>
            {l('Цей крок ще не реалізовано.', 'This step is not implemented yet.', lang)} ({stepId})
        </div>
    );
};
