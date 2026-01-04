import React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Currency } from '@/lib/tax/money';

interface CurrencySelectorProps {
    value: Currency;
    onChange: (currency: Currency) => void;
    availableCurrencies?: Currency[];
}

const CURRENCY_LABELS: Record<Currency, string> = {
    'EUR': 'EUR (€)',
    'BGN': 'BGN (лв)',
    'USD': 'USD ($)',
    'GBP': 'GBP (£)',
    'UAH': 'UAH (₴)',
};

export function CurrencySelector({ 
    value, 
    onChange, 
    availableCurrencies = ['EUR', 'BGN', 'UAH'] 
}: CurrencySelectorProps) {
    return (
        <Select value={value} onValueChange={(val) => onChange(val as Currency)}>
            <SelectTrigger className="w-[140px]">
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {availableCurrencies.map((currency) => (
                    <SelectItem key={currency} value={currency}>
                        {CURRENCY_LABELS[currency]}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

