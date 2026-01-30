// ПРОСТОЙ ТЕСТЕР НАЛОГОВЫХ РАСЧЕТОВ ДЛЯ БОЛГАРИИ
// Запуск: node test_calculations.js

// Константы Болгарии 2024
const EXCHANGE_RATES = {
    'BGN': 1,
    'EUR': 1.95583,
    'USD': 1.80,
    'GBP': 2.30,
};

const TAX_RATE = 0.10; // 10%
const SOCIAL_SECURITY_RATE = 0.1318; // 13.18%
const HEALTH_INSURANCE_RATE = 0.032; // 3.2%

// Функции расчетов (упрощенные версии из кода)
function convertToBGN(amount, currency = 'EUR') {
    const rate = EXCHANGE_RATES[currency] || 1.95583;
    return amount * rate;
}

function calculateNetToGross(netAmount) {
    // Gross = Net / (1 - SSC - Health - Tax)
    return netAmount / (1 - SOCIAL_SECURITY_RATE - HEALTH_INSURANCE_RATE - TAX_RATE);
}

function calculateTaxes(grossBGN, category = 'EMPLOYMENT') {
    let tax = 0;
    let socialSecurity = 0;
    let healthInsurance = 0;
    let netIncome = 0;

    if (category === 'EMPLOYMENT') {
        // Для зарплаты: налоги рассчитываются от валового
        tax = grossBGN * TAX_RATE;
        socialSecurity = grossBGN * SOCIAL_SECURITY_RATE;
        healthInsurance = grossBGN * HEALTH_INSURANCE_RATE;
        netIncome = grossBGN - tax - socialSecurity - healthInsurance;
    } else if (category === 'DIVIDEND') {
        tax = grossBGN * 0.05; // 5%
        netIncome = grossBGN - tax;
    } else if (category === 'RENT') {
        const deduction = grossBGN * 0.10; // 10% вычет
        const taxableAmount = grossBGN - deduction;
        tax = taxableAmount * TAX_RATE;
        netIncome = grossBGN - tax;
    }

    return {
        grossBGN: grossBGN.toFixed(2),
        tax: tax.toFixed(2),
        socialSecurity: socialSecurity.toFixed(2),
        healthInsurance: healthInsurance.toFixed(2),
        netIncome: netIncome.toFixed(2)
    };
}

// Тестовые случаи
const testCases = [
    {
        name: "Зарплата 2000 EUR (чистая)",
        input: { amount: 2000, currency: 'EUR', category: 'EMPLOYMENT', isNet: true },
        expected: {
            grossBGN: "3911.10",
            tax: "391.11",
            socialSecurity: "509.44",
            healthInsurance: "122.86",
            netIncome: "2907.69"
        }
    },
    {
        name: "Дивиденды 5000 BGN",
        input: { amount: 5000, currency: 'BGN', category: 'DIVIDEND', isNet: false },
        expected: {
            grossBGN: "5000.00",
            tax: "250.00",
            socialSecurity: "0.00",
            healthInsurance: "0.00",
            netIncome: "4750.00"
        }
    },
    {
        name: "Аренда 12000 BGN",
        input: { amount: 12000, currency: 'BGN', category: 'RENT', isNet: false },
        expected: {
            grossBGN: "12000.00",
            tax: "1080.00",
            socialSecurity: "0.00",
            healthInsurance: "0.00",
            netIncome: "10920.00"
        }
    }
];

console.log("🧪 ТЕСТИРОВАНИЕ НАЛОГОВЫХ РАСЧЕТОВ ДЛЯ БОЛГАРИИ\n");
console.log("=" .repeat(60));

let passedTests = 0;
let totalTests = testCases.length;

testCases.forEach((testCase, index) => {
    console.log(`\n📋 Тест ${index + 1}: ${testCase.name}`);
    console.log("-".repeat(40));

    const { amount, currency, category, isNet } = testCase.input;

    // Расчет
    let grossBGN;
    if (isNet && category === 'EMPLOYMENT') {
        // Конвертируем чистый доход в валюте к чистому в BGN, затем в валовой
        const netBGN = convertToBGN(amount, currency);
        grossBGN = calculateNetToGross(netBGN);
    } else {
        // Валовой доход
        grossBGN = convertToBGN(amount, currency);
    }

    const result = calculateTaxes(grossBGN, category);

    // Сравнение
    let testPassed = true;
    const fields = ['grossBGN', 'tax', 'socialSecurity', 'healthInsurance', 'netIncome'];

    fields.forEach(field => {
        const expected = testCase.expected[field];
        const actual = result[field];

        if (expected !== actual) {
            console.log(`❌ ${field}: Ожидалось ${expected}, получено ${actual}`);
            testPassed = false;
        } else {
            console.log(`✅ ${field}: ${actual}`);
        }
    });

    if (testPassed) {
        console.log("🎉 ТЕСТ ПРОЙДЕН");
        passedTests++;
    } else {
        console.log("💥 ТЕСТ ПРОВАЛЕН");
    }
});

console.log("\n" + "=".repeat(60));
console.log(`📊 РЕЗУЛЬТАТ: ${passedTests}/${totalTests} тестов пройдено`);

if (passedTests === totalTests) {
    console.log("🎊 ВСЕ ТЕСТЫ ПРОЙДЕНЫ! Расчеты корректны.");
} else {
    console.log("⚠️  НЕКОТОРЫЕ ТЕСТЫ ПРОВАЛЕНЫ. Проверьте формулы.");
}

// Дополнительная информация
console.log("\n💡 ИСПОЛЬЗОВАННЫЕ КОНСТАНТЫ:");
console.log(`   Курс EUR/BGN: ${EXCHANGE_RATES.EUR}`);
console.log(`   Налог на доходы: ${TAX_RATE * 100}%`);
console.log(`   Социальное страхование: ${SOCIAL_SECURITY_RATE * 100}%`);
console.log(`   Здравоохранение: ${HEALTH_INSURANCE_RATE * 100}%`);
console.log(`   Налог на дивиденды: 5%`);
console.log(`   Вычет по аренде: 10%`);