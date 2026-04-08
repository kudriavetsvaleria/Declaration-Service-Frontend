
export type Language = 'uk' | 'en' | 'de' | 'nl' | 'pl';

const en = {
    nav: {
        home: 'Home',
        profile: 'Profile',
        calculate: 'Calculate',
        faq: 'FAQ',
        support: 'Resources',
        appName: 'EuroTax Helper',
    },
    common: {
        saved: 'Saved successfully',
        selectCountry: 'Select country...',
        yes: 'Yes',
        no: 'No'
    },
    wizard: {
        add: 'Add',
        remove: 'Remove',
        dateStart: 'Start Date',
        dateEnd: 'End Date',
        country: 'Country',
        optional: 'Optional',

        residence_country: {
            title: 'Tax Residence Country',
            subtitle: 'Select the country for your tax declaration. Supported: Bulgaria, Poland.'
        },
        residence_status: {
            title: 'Residence Status',
            subtitle: 'What is your residence status in the selected country?'
        },
        residence_year: {
            title: 'Tax Year',
            subtitle: 'Select the year for your tax declaration.',
            current: 'Current tax year (deadline: April 2025)',
            previous: 'Previous year (overdue filing)'
        },
        residence_dates: {
            title: 'Periods of Residence',
            subtitle: 'Specify your residence periods in the selected country.'
        },
        work_mismatch: {
            title: 'Did you work in a different country?',
            subtitle: 'Sometimes while living in one country, you physically perform work in another.'
        },
        work_details: {
            title: 'Work Location Details'
        },
        vital_interests: {
            title: 'Center of Vital Interests',
            subtitle: 'Where was your center of vital interests in 2024 (family, home, main economic ties)?'
        },
        financial_assistance: {
            bg: {
                title: 'Financial Assistance',
                desc: 'Did you receive any financial assistance?'
            },
            pl: {
                title: 'Financial Assistance',
                desc: 'Did you receive any financial assistance in Poland?'
            },
            question: 'Did you receive financial assistance?',
            governmentAid: 'Did you receive government aid?',
            governmentAidAmount: 'Government aid amount',
            transfers: 'Did you receive transfers from relatives/friends?',
            transferAmount: 'Transfer amount',
            humanitarian: 'Did you receive humanitarian aid?',
            amount: 'Total Amount',
            note: 'This step is optional. You can skip it if you didn\'t receive financial assistance.'
        },
        assets_ukraine: {
            title: 'Assets in Ukraine',
            subtitle: 'Do you have assets in Ukraine that need to be declared?',
            property: 'Real Estate (Property)',
            propertyDesc: 'Do you own apartments, houses, or land in Ukraine?',
            propertyTypes: 'Property Types',
            apartment: 'Apartment',
            house: 'House',
            land: 'Land',
            rentalIncome: 'Rental Income (UAH, optional)',
            bankAccounts: 'Bank Accounts',
            bankAccountsDesc: 'Do you have bank accounts in Ukraine?',
            business: 'Business',
            businessDesc: 'Do you own a business in Ukraine?',
            sales: 'Asset Sales',
            salesDesc: 'Did you sell any assets in Ukraine during the tax year?',
            salesAmount: 'Sale Amount (UAH)',
            taxPaid: 'Tax Paid in Ukraine (UAH)',
            note: 'Note: This information may be required for tax declaration purposes depending on your country of residence.'
        },

        residence: {
            confidence: 'Confidence',
            title: 'Physical Residence',
            subtitle: 'Where did you physically live in 2024?',
            noPeriods: 'No periods added.',
            addPeriod: 'Add Period',
            mismatchTitle: 'Work Location Mismatch',
            mismatchDesc: 'Did you work somewhere else?',
            workPeriodsOverride: 'Work Periods',
            addWorkPeriod: 'Add Work Period',
            vitalTitle: 'Vital Interests',
            vitalDesc: 'Center of interests.',
            vitalBg: 'Bulgaria',
            vitalBgDesc: 'Home here.',
            vitalAbroad: 'Abroad',
            vitalAbroadDesc: 'Home abroad.',
            vitalUncertain: 'Uncertain',
            vitalUncertainDesc: 'Not sure.',
            projectedStatus: 'Status',
            invalidRange: 'Invalid'
        },

        income: {
            title: 'Income Sources',
            subtitle: 'Declare all income received in 2024.',
            detailsTitle: 'Income Details',
            detailsSubtitle: 'Enter amounts and tax details for each source.',
            defaultSourceCountry: 'Default from selected residence country',
            foreignSourceToggle: 'Income from another country',
            category: 'Category',
            gross: 'Gross',
            gross_label: 'Gross Income (before tax)',
            net_label: 'Net Income (after deductions)',
            employer_note: 'Your employer has already paid taxes on this income.',
            tax_withheld_question: 'Tax was withheld at source?',
            taxPaid: 'Tax Withheld/Paid',
            proof: 'Proof?',
            addSource: 'Add Income Source',
            totalGross: 'Total Gross',
            noSources: 'No income sources added yet.',
            checkAmount: 'Check amount',
            invalid: 'Invalid',
            negative: 'Negative',
            compatibilityWarning: 'Selected filing mode may be incompatible with the current tax regime. Please verify PIT form rules.',
            notAllowedForRegime: 'Not allowed for selected tax regime',
            categoryConflict: 'This category conflicts with the selected tax regime. Change category or tax regime.',
            mainPitForm: 'Likely primary PIT form',
            period: {
                month: 'Month',
                year: 'Year',
                hint: 'Select whether this amount is monthly or annual'
            },
            cat: {
                EMPLOYMENT: 'Employment',
                FREELANCE: 'Freelance / Self-employed',
                BUSINESS: 'Business Activity',
                RENT: 'Rental Income',
                DIVIDEND: 'Dividends',
                INTEREST: 'Interest',
                PENSION: 'Pension',
                ROYALTY: 'Royalties',
                PROPERTY_SALE: 'Property Sale',
                OTHER: 'Other'
            }
        },

        social_insurance: {
            bg: {
                title: 'Social Insurance',
                desc: 'Are you registered in the social insurance system in Bulgaria?',
                question: 'Are you self-insured in Bulgaria?',
                registered: 'Are you registered in social insurance?',
                voluntary: 'Voluntary insurance?'
            },
            pl: {
                title: 'Social Insurance (ZUS)',
                desc: 'Are you registered in the Polish social insurance system (ZUS)?',
                question: 'Are you self-insured in Poland (ZUS)?',
                contributionsPaid: 'Contributions Paid in Poland (PLN)',
                contributionsPaidUA: 'Contributions paid in Ukraine (UAH, for potential credit)',
                registered: 'Are you registered in the Polish insurance system?',
                voluntary: 'Voluntary insurance?',
                note: 'Enter the total amount of ZUS contributions you paid in Poland during the tax year.'
            }
        },
        deductions: {
            socialHealthTitle: 'Social Security & Health',
            selfInsuredTitle: 'Self-Insured Status',
            selfInsuredDesc: 'Are you self-insured?',
            yes: 'Yes',
            noEmployer: 'No / Employer Insured',
            unsure: 'Unsure',
            loansTitle: 'Loans & Financials',
            loansDeclarable: 'Declarable Loans',
            loansGiven: 'Loans Given',
            loansGivenDesc: 'Principal amount lent.',
            loansReceived: 'Loans Received',
            loansReceivedDesc: 'Principal amount borrowed.',
            outstanding: 'Outstanding Balance',
            outstandingDesc: 'Unpaid balance at year-end.',
            assetsTitle: 'Foreign Assets',
            shares: 'Foreign Shares',
            sharesDesc: 'Do you own shares abroad?',
            property: 'Foreign Property',
            propertyDesc: 'Do you own real estate abroad?',
            // Children deductions
            childrenTitle: 'Children Deductions',
            childrenSubtitle: 'You can claim deductions for dependent children: 600 BGN for 1 child, 1200 BGN for 2, 1800 BGN for 3 or more. Only for children under 18 OR adults who don\'t work (unless studying or disabled).',
            child: 'Child',
            birthDate: 'Birth Date',
            age: 'Age',
            years: 'years',
            minor: 'Minor',
            adult: 'Adult',
            hasDisability: 'Has Disability (50%+)',
            isWorking: 'Is the child working?',
            isStudying: 'Is the child studying?',
            eligible: 'Eligible for deduction',
            notEligible: '⚠ This child is not eligible for deduction: adults who work are not eligible unless they are studying or disabled.',
            totalChildrenDeduction: 'Total Children Deduction',
            // Disability
            disabilityTitle: 'Disability Deduction',
            disabilitySubtitle: 'If you or your dependents have a disability of 50% or more, you may be eligible for additional deductions.',
            disabilityQuestion: 'Do you or your dependents have a disability of 50% or more?',
            disabilityPercentage: 'Disability Percentage',
            disabilityPercentageHint: 'Enter the disability percentage (must be 50% or higher)',
            // Mortgage
            mortgageTitle: 'Mortgage Interest Deduction',
            mortgageSubtitle: 'Young families (under 35) can deduct mortgage interest paid for their primary residence.',
            hasMortgage: 'Do you have a mortgage?',
            isYoungFamily: 'Are you under 35 years old?',
            mortgageInterest: 'Annual Mortgage Interest Paid (BGN)',
            propertyType: 'Property Type',
            primaryResidence: 'Primary Residence',
            secondaryResidence: 'Secondary Residence',
            // Education
            educationTitle: 'Education Expenses',
            educationSubtitle: 'You can deduct education expenses for yourself, your spouse, or your children.',
            forWhom: 'For Whom?',
            self: 'Self',
            spouse: 'Spouse',
            educationAmount: 'Amount (BGN)',
            educationDescription: 'Description (optional)',
            addEducationExpense: 'Add Education Expense',
            totalEducationExpenses: 'Total Education Expenses',
            educationDescriptionPlaceholder: 'e.g., University tuition',
            // Voluntary contributions
            voluntaryTitle: 'Voluntary Contributions',
            voluntarySubtitle: 'You can deduct voluntary pension and health insurance contributions.',
            voluntaryPension: 'Voluntary Pension Contributions (BGN)',
            voluntaryHealth: 'Voluntary Health Insurance (BGN)',
            // Donations
            donationsTitle: 'Charitable Donations',
            donationsSubtitle: 'You can deduct donations to public benefit and charitable organizations.',
            organizationName: 'Organization Name',
            organizationNamePlaceholder: 'Organization name',
            donationAmount: 'Amount (BGN)',
            publicBenefit: 'Public Benefit Organization (higher deduction)',
            addDonation: 'Add Donation',
            // Renovation
            renovationTitle: 'Home Renovation Expenses',
            renovationSubtitle: 'You can deduct home renovation expenses if work was done by a licensed contractor.',
            hasRenovation: 'Did you renovate your home with a contractor?',
            renovationAmount: 'Renovation Amount (BGN)',
            contractorName: 'Contractor Name (optional)',
            contractorNamePlaceholder: 'Contractor company name',
            addChild: 'Add Child',
            // Early filing
            earlyFilingTitle: 'Early Filing Discount',
            earlyFilingSubtitle: 'If you file your tax declaration online before March 31 and have no outstanding tax obligations, you can receive a 5% discount (maximum 500 BGN).',
            willFileEarly: 'Will you file before March 31?',
            earlyFilingYes: 'Yes, I will file before March 31',
            earlyFilingDiscount: '✓ You will receive a 5% discount on your tax (maximum 500 BGN) if you file online before March 31 and have no outstanding obligations.'
        },

        documents: {
            title: 'Required Documents',
            subtitle: 'Based on your income, please provide the following proofs.',
            upload: 'Upload',
            uploaded: 'Uploaded',
            proofTax: 'Proof of Tax Paid',
            incomeStmt: 'Income Statement',
            noReqs: 'No strict document requirements found.'
        },

        summary: {
            title: 'Tax Assessment Preview',
            subtitle: 'Based on provided data (Draft v3.1.1a)',
            tax_due_title: 'Estimated Tax Calculation',
            residenceStatus: 'Residence Status',
            filingObligation: 'Filing Obligation',
            requiredAnnexes: 'Required Annexes',
            riskFlags: 'Risk Flags',
            risks: {
                loans: 'Loans issue',
                assets: 'Assets issue',
                sourceRule: 'Source rule issue',
                workCountry: 'Work country issue'
            },
            analyzing: 'Analyzing...',
            verdict: {
                MUST_FILE: 'MUST FILE',
                LIKELY_MUST_FILE: 'LIKELY MUST FILE',
                LIKELY_NO_FILE: 'LIKELY NO FILE',
                UNCERTAIN: 'UNCERTAIN'
            },
            status: {
                RESIDENT: 'TAX RESIDENT',
                NON_RESIDENT: 'NON-RESIDENT',
                UNCERTAIN: 'UNCERTAIN'
            }
        }
    },

    home: {
        heroTitle: 'Tax Guidance for Ukrainians in the EU',
        heroDescription: 'Calculate your tax obligations quickly and clearly based on your country and income profile.',
        startButton: 'Start Tax Calculation',
        howItWorks: 'How It Works',
        step1Title: 'Fill in your profile',
        step1Description: 'Choose your country, tax year, residency status, and add income details.',
        step2Title: 'Automatic analysis',
        step2Description: 'The system checks obligations, filing logic, and country-specific tax rules.',
        step3Title: 'Get your result',
        step3Description: 'Review estimated tax, key notes, and the recommended filing form.',
        whyUse: 'Why use EuroTax Helper',
        benefit1: 'Country-specific tax logic for Poland and Bulgaria',
        benefit2: 'Transparent calculation with detailed breakdown',
        benefit3: 'Ukrainian interface for all key steps',
        benefit4: 'Profile and declaration history in your account',
        benefit5: 'Validation scenarios for testing accuracy',
        benefit6: 'Fast updates when rules and flows change',
        ctaTitle: 'Ready to calculate your taxes?',
        ctaDescription: 'Start now and get an immediate estimation based on your data.',
        ctaButton: 'Start now'
    },
    questionnaire: {
        stepOf: 'Step', results: 'Results', fileUploaded: 'Uploaded', fileInvalid: 'Invalid', step1Title: 'Res', step1Description: 'Desc', step1Label: 'Lab', step1Placeholder: 'Pl', step2Title: 'Inc', step2Description: 'Desc', step2Label: 'Lab', step2Placeholder: 'Pl', step3Title: 'Emp', step3Description: 'Desc', step3Label: 'Lab', step3Placeholder: 'Pl', step4Title: 'Ann', step4Description: 'Desc', step4Label: 'Lab', step4Placeholder: 'Pl', step4Help: 'Hlp', reviewTitle: 'Rev', reviewDescription: 'Desc', back: 'Back', next: 'Next', calculate: 'Calc', resultsTitle: 'Res', resultsDescription: 'Desc', annualIncome: 'Ann', estimatedTax: 'Est', netIncome: 'Net', yourInformation: 'Info', country: 'Ctry', incomeType: 'Inc', employmentStatus: 'Emp', nextSteps: 'Nxt', importantNotice: 'Not', noticeText: 'Txt', reviewAnswers: 'Rev', saveToProfile: 'Save', incomeEmployment: 'Emp', incomeSelfEmployment: 'Self', incomeFreelance: 'Free', incomeBusiness: 'Bus', incomeMixed: 'Mix', statusFullTime: 'Full', statusPartTime: 'Part', statusSelfEmployed: 'Self', statusFreelancer: 'Free', statusContract: 'Con', statusUnemployed: 'Un', germany: 'DE', poland: 'PL', czechRepublic: 'CZ', netherlands: 'NL', france: 'FR', italy: 'IT', spain: 'ES', austria: 'AT', belgium: 'BE', otherEU: 'Other', rec1: 'R1', rec2: 'R2', rec3: 'R3', rec4: 'R4', rec5: 'R5', rec6: 'R6', rec7: 'R7'
    },
    profile: {
        title: 'Profile', description: 'Desc', personalInfo: 'Info', taxDetails: 'Tax', myData: 'Data', myDeclarations: 'Decs', settings: 'Sets', edit: 'Edit', noDataTitle: 'No', noDataDescription: 'Desc', addProfile: 'Add', country: 'Ctry', incomeType: 'Inc', employmentStatus: 'Emp', annualIncome: 'Ann', selectCountry: 'Sel', selectIncomeType: 'Sel', selectEmploymentStatus: 'Sel', saveChanges: 'Save', saved: 'Saved', cancel: 'Canc', notSet: 'Not'
    },
    faq: {
        title: 'FAQ', description: 'Desc', stillHaveQuestions: 'Q?', visitSupport: 'Sup', q1: 'Q1', a1: 'A1', q2: 'Q2', a2: 'A2', q3: 'Q3', a3: 'A3', q4: 'Q4', a4: 'A4', q5: 'Q5', a5: 'A5', q6: 'Q6', a6: 'A6', q7: 'Q7', a7: 'A7', q8: 'Q8', a8: 'A8', q9: 'Q9', a9: 'A9', q10: 'Q10', a10: 'A10'
    },
    resources: {
        title: 'Res', description: 'Desc', officialSources: 'Off', articles: 'Art', readTime: 'min', readMore: 'Read', guide1: 'G1', guide1Desc: 'D1', guide2: 'G2', guide2Desc: 'D2', guide3: 'G3', guide3Desc: 'D3', link1: 'L1', link2: 'L2', link3: 'L3'
    },
    footer: {
        copyright: 'Copyright', disclaimer: 'Disclaimer'
    }
};

const uk = {
    ...en,
    nav: {
        home: 'Головна',
        profile: 'Профіль',
        calculate: 'Розрахунок',
        faq: 'Питання',
        support: 'Ресурси',
        appName: 'EuroTax Helper',
    },
    common: {
        saved: 'Успішно збережено',
        selectCountry: 'Оберіть країну...',
        yes: 'Так',
        no: 'Ні',
        noResults: 'Нічого не знайдено.',
        edit: 'Редагувати',
        country: 'Країна',
        startDate: 'Дата початку',
        endDate: 'Дата кінця',
        addPeriod: 'Додати період',
        addWorkPeriod: 'Додати період роботи'
    },
    wizard: {
        add: 'Додати',
        remove: 'Видалити',
        dateStart: 'Дата початку',
        dateEnd: 'Дата кінця',
        country: 'Країна',
        optional: 'Необов\'язково',

        residence_country: {
            title: 'Країна податкової резидентності',
            subtitle: 'Оберіть країну для подання декларації. Підтримуються: Болгарія, Польща.',
            selectCountry: 'Оберіть країну',
            changeCountry: 'Змінити країну',
            searchCountry: 'Пошук країни...',
            noResults: 'Країну не знайдено.',
            validationError: 'Будь ласка, оберіть країну перед продовженням.'
        },
        residence_status: {
            title: 'Статус проживання',
            subtitle: 'Який у вас статус проживання в обраній країні?',
            bg: {
                TEMPORARY_PROTECTION: 'Тимчасова захист',
                WORK_VISA: 'Робоча віза',
                FAMILY_VISA: 'Віза для возз\'єднання сім\'ї',
                PERMANENT_RESIDENCE: 'Постійне резидентство',
                OTHER: 'Інше'
            },
            pl: {
                TEMPORARY_RESIDENCE: 'Тимчасове проживання',
                PERMANENT_RESIDENCE: 'Постійне проживання',
                EU_CITIZEN: 'Громадянин ЄС',
                WORK_PERMIT: 'Робочий дозвіл',
                BUSINESS_VISA: 'Бізнес-віза',
                OTHER: 'Інше'
            },
            otherDescription: 'Опишіть ваш статус...',
            otherLabel: 'Інший опис'
        },
        residence_year: {
            title: 'Податковий рік',
            subtitle: 'Оберіть рік для подання декларації.',
            current: 'Поточний податковий рік (дедлайн: квітень 2025)',
            previous: 'Попередній рік (прострочена подача)'
        },
        residence_dates: {
            title: 'Періоди проживання',
            subtitle: 'Вкажіть періоди проживання в країні податкової резидентності.'
        },
        work_mismatch: {
            title: 'Ви працювали в іншій країні?',
            subtitle: 'Іноді живучи в одній країні, ви фізично працюєте в іншій.',
            no: 'Ні, я працював у тій самій країні',
            yes: 'Так, я працював в іншій країні'
        },
        work_details: {
            title: 'Деталі місця роботи',
            subtitle: 'Де ви фізично виконували свою роботу?'
        },
        vital_interests: {
            title: 'Центр життєвих інтересів',
            subtitle: 'Де був ваш центр життєвих інтересів у 2024 (сім\'я, дім)?',
            inCountry: 'В обраній країні',
            abroad: 'За кордоном',
            uncertain: 'Невизначено / Інше'
        },
        tax_class: {
            title: 'Податковий клас',
            subtitle: 'Оберіть ваш податковий клас (тільки для Польщі)',
            KLASA_I: 'Клас I - Одинокий, без дітей',
            KLASA_II: 'Клас II - Одинокий з дітьми',
            KLASA_III: 'Клас III - Одружений, працює один подружжя',
            KLASA_IV: 'Клас IV - Одружений, працюють обидва подружжя',
            KLASA_V: 'Клас V - Розлучений/вдівець'
        },
        tax_regime: {
            title: 'Податковий режим',
            subtitle: 'Оберіть ваш податковий режим (тільки для Польщі)',
            PROGRESSIVE: 'Прогресивний (шкала податків)',
            FLAT_RATE: 'Єдина ставка (19%)',
            LUMP_SUM: 'Річна сума (ryczałt)'
        },
        financial_assistance: {
            bg: {
                title: 'Фінансова допомога',
                desc: 'Чи отримували ви фінансову допомогу?'
            },
            pl: {
                title: 'Фінансова допомога',
                desc: 'Чи отримували ви фінансову допомогу в Польщі?'
            },
            question: 'Чи отримували ви фінансову допомогу?',
            governmentAid: 'Чи отримували державну допомогу?',
            governmentAidAmount: 'Сума держдопомоги',
            transfers: 'Чи отримували перекази від родичів/друзів?',
            transferAmount: 'Сума переказів',
            humanitarian: 'Чи отримували гуманітарну допомогу?',
            amount: 'Загальна сума',
            note: 'Цей крок необов\'язковий. Ви можете пропустити його, якщо не отримували фінансову допомогу.'
        },
        assets_ukraine: {
            title: 'Активи в Україні',
            subtitle: 'Чи є у вас активи в Україні, які потрібно задекларувати?',
            property: 'Нерухомість',
            propertyDesc: 'Чи володієте ви квартирами, будинками або землею в Україні?',
            propertyTypes: 'Типи нерухомості',
            apartment: 'Квартира',
            house: 'Будинок',
            land: 'Земля',
            rentalIncome: 'Дохід від оренди (UAH, необов\'язково)',
            bankAccounts: 'Банківські рахунки',
            bankAccountsDesc: 'Чи є у вас банківські рахунки в Україні?',
            business: 'Бізнес',
            businessDesc: 'Чи володієте ви бізнесом в Україні?',
            sales: 'Продаж активів',
            salesDesc: 'Чи продавали ви активи в Україні протягом податкового року?',
            salesAmount: 'Сума продажу (UAH)',
            taxPaid: 'Податок сплачено в Україні (UAH)',
            note: 'Примітка: Ця інформація може бути необхідна для подачі декларації залежно від країни вашого резидентства.'
        },

        residence: {
            confidence: 'Впевненість',
            title: 'Фізичне проживання',
            subtitle: 'Де ви фізично проживали у 2024 році?',
            noPeriods: 'Періоди не додані.',
            addPeriod: 'Додати період',
            mismatchTitle: 'Невідповідність місця роботи',
            mismatchDesc: 'Ви працювали в іншій країні?',
            workPeriodsOverride: 'Періоди роботи',
            addWorkPeriod: 'Додати період',
            vitalTitle: 'Центр інтересів',
            vitalDesc: 'Статус залежить від центру.',
            vitalBg: 'Обрана країна',
            vitalBgDesc: 'Дім тут.',
            vitalAbroad: 'За кордоном',
            vitalAbroadDesc: 'Дім там.',
            vitalUncertain: 'Невизначено',
            vitalUncertainDesc: 'Не знаю.',
            projectedStatus: 'Статус',
            invalidRange: 'Невірно'
        },

        income: {
            title: 'Джерела доходу',
            subtitle: 'Задекларуйте весь дохід, отриманий у 2024 році.',
            detailsTitle: 'Деталі доходу',
            detailsSubtitle: 'Введіть суми та дані про податки.',
            defaultSourceCountry: 'За замовчуванням з країни резидентства',
            foreignSourceToggle: 'Дохід з іншої країни',
            category: 'Категорія',
            gross: 'Брутто',
            gross_label: 'Дохід до податків (брутто)',
            net_label: 'Чистий дохід (після утримань)',
            employer_note: 'Роботодавець вже сплатив податки з цього доходу.',
            tax_withheld_question: 'Податок утримано біля джерела?',
            taxPaid: 'Сплачений/Утриманий податок',
            proof: 'Доказ?',
            addSource: 'Додати джерело',
            totalGross: 'Всього брутто',
            noSources: 'Джерела ще не додані.',
            checkAmount: 'Перевірте суму',
            invalid: 'Невірно',
            negative: 'Від\'ємне',
            compatibilityWarning: 'Обраний режим подання може бути несумісний з поточним податковим режимом. Перевірте вимоги до PIT-форми.',
            notAllowedForRegime: 'Недоступно для обраного податкового режиму',
            categoryConflict: 'Ця категорія не сумісна з обраним режимом. Змініть категорію або податковий режим.',
            mainPitForm: 'Ймовірна основна PIT-форма',
            period: {
                month: 'Місяць',
                year: 'Рік',
                hint: 'Виберіть, чи це сума за місяць чи за рік'
            },
            cat: {
                EMPLOYMENT: 'Працевлаштування',
                FREELANCE: 'Фріланс / Самозайнятість',
                BUSINESS: 'Підприємницька діяльність',
                RENT: 'Оренда / Роялті',
                DIVIDEND: 'Дивіденди',
                INTEREST: 'Відсотки',
                PENSION: 'Пенсія',
                ROYALTY: 'Роялті',
                PROPERTY_SALE: 'Продаж майна',
                OTHER: 'Інше'
            }
        },

        social_insurance: {
            bg: {
                title: 'Соціальне страхування',
                desc: 'Чи зареєстровані ви в системі соціального страхування в Болгарії?',
                question: 'Ви самозастраховані в Болгарії?',
                registered: 'Чи зареєстровані ви в системі страхування?',
                voluntary: 'Добровільне страхування?'
            },
            pl: {
                title: 'Соціальне страхування (ZUS)',
                desc: 'Чи зареєстровані ви в системі соціального страхування Польщі (ZUS)?',
                question: 'Ви самозастраховані в Польщі (ZUS)?',
                contributionsPaid: 'Внески сплачені в Польщі (PLN)',
                contributionsPaidUA: 'Сплачені внески в Україні (UAH, для потенційного заліку)',
                registered: 'Чи зареєстровані ви в польській системі страхування?',
                voluntary: 'Добровільне страхування?',
                note: 'Введіть загальну суму внесків ZUS, які ви сплатили в Польщі протягом податкового року.'
            }
        },
        deductions: {
            socialHealthTitle: 'Соц. страхування та медицина',
            selfInsuredTitle: 'Самостийне страхування',
            selfInsuredDesc: 'Ви самозастраховані?',
            yes: 'Так',
            noEmployer: 'Ні / Роботодавець',
            unsure: 'Не впевнений',
            loansTitle: 'Кредити',
            loansDeclarable: 'Декларовані кредити',
            loansGiven: 'Надані позики',
            loansGivenDesc: 'Сума позичена іншим.',
            loansReceived: 'Отримані позики',
            loansReceivedDesc: 'Сума отримана.',
            outstanding: 'Залишок',
            outstandingDesc: 'Борг на кінець року.',
            assetsTitle: 'Іноземні активи',
            shares: 'Акції за кордоном',
            sharesDesc: 'Володієте акціями?',
            property: 'Нерухомість',
            propertyDesc: 'Володієте майном?',
            // Children deductions
            childrenTitle: 'Податкові пільги на дітей',
            childrenSubtitle: 'Ви можете отримати пільги на утримуваних дітей. Сума залежить від країни та відображається у відповідному кроці.',
            childrenSubtitleBG: 'Ви можете отримати пільги на утримуваних дітей: 300 EUR за 1 дитину, 600 EUR за 2, 900 EUR за 3 і більше. Тільки для дітей до 18 років АБО дорослих, які не працюють (якщо не навчаються або не мають інвалідності).',
            childrenSubtitlePL: 'Ви можете отримати пільги на утримуваних дітей: 1,112.04 PLN за 1 дитину, 2,224.08 PLN за 2, 3,336.12 PLN за 3 і більше. Тільки для дітей до 18 років АБО дорослих, які навчаються або мають інвалідність.',
            child: 'Дитина',
            birthDate: 'Дата народження',
            age: 'Вік',
            years: 'років',
            minor: 'Неповнолітній',
            adult: 'Дорослий',
            hasDisability: 'Має інвалідність (50%+)',
            isWorking: 'Дитина працює?',
            isStudying: 'Дитина навчається?',
            eligible: 'Може отримати пільгу',
            notEligible: '⚠ Ця дитина не може отримати пільгу: дорослі, які працюють, не мають права на пільгу, якщо вони не навчаються або не мають інвалідності.',
            totalChildrenDeduction: 'Загальна пільга на дітей',
            // Disability
            disabilityTitle: 'Пільга на інвалідність',
            disabilitySubtitle: 'Якщо ви або ваші утриманці мають інвалідність 50% або більше, ви можете мати право на додаткові пільги.',
            disabilityQuestion: 'Чи маєте ви або ваші утриманці інвалідність 50% або більше?',
            disabilityPercentage: 'Відсоток інвалідності',
            disabilityPercentageHint: 'Введіть відсоток інвалідності (має бути 50% або вище)',
            // Mortgage
            mortgageTitle: 'Пільга на відсотки за іпотеку',
            mortgageSubtitle: 'Молоді сім\'ї (до 35 років) можуть отримати пільгу на відсотки за іпотеку для основного місця проживання.',
            hasMortgage: 'Чи є у вас іпотека?',
            isYoungFamily: 'Чи ви до 35 років?',
            mortgageInterest: 'Річні відсотки за іпотеку',
            propertyType: 'Тип нерухомості',
            primaryResidence: 'Основне місце проживання',
            secondaryResidence: 'Другорядне місце проживання',
            // Education
            educationTitle: 'Витрати на освіту',
            educationSubtitle: 'Ви можете отримати пільгу на витрати на освіту для себе, супруга або дітей.',
            forWhom: 'Для кого?',
            self: 'Сам',
            spouse: 'Супруг',
            educationAmount: 'Сума',
            educationDescription: 'Опис (необов\'язково)',
            addEducationExpense: 'Додати витрати на освіту',
            totalEducationExpenses: 'Загальні витрати на освіту',
            educationDescriptionPlaceholder: 'напр., університетська плата за навчання',
            // Voluntary contributions
            voluntaryTitle: 'Добровільні внески',
            voluntarySubtitle: 'Ви можете отримати пільгу на добровільні пенсійні та медичні внески.',
            voluntaryPension: 'Добровільні пенсійні внески',
            voluntaryHealth: 'Добровільне медичне страхування',
            // Donations
            donationsTitle: 'Благодійні пожертви',
            donationsSubtitle: 'Ви можете отримати пільгу на пожертви організаціям суспільної користі та благодійним організаціям.',
            organizationName: 'Назва організації',
            organizationNamePlaceholder: 'Назва організації',
            donationAmount: 'Сума',
            publicBenefit: 'Організація суспільної користі (більша пільга)',
            addDonation: 'Додати пожертву',
            // Renovation
            renovationTitle: 'Витрати на ремонт житла',
            renovationSubtitle: 'Ви можете отримати пільгу на витрати на ремонт житла, якщо роботи виконувались ліцензованим підрядником.',
            hasRenovation: 'Чи ремонтували ви житло з підрядником?',
            renovationAmount: 'Сума ремонту',
            contractorName: 'Назва підрядника (необов\'язково)',
            contractorNamePlaceholder: 'Назва компанії підрядника',
            addChild: 'Додати дитину',
            // Early filing
            earlyFilingTitle: 'Знижка за ранню подачу',
            earlyFilingSubtitle: 'Якщо ви подасте декларацію онлайн до 31 березня і не матимете непогашених зобов\'язань, ви можете отримати знижку 5% (максимум 250 EUR).',
            willFileEarly: 'Чи будете ви подавати до 31 березня?',
            earlyFilingYes: 'Так, я подам до 31 березня',
            earlyFilingDiscount: '✓ Ви отримаєте знижку 5% на податок (максимум 250 EUR), якщо подасте онлайн до 31 березня і не матимете непогашених зобов\'язань.',
            // Poland-specific deductions
            spouseTitle: 'Пільга на подружжя',
            spouseSubtitle: 'Ви можете отримати пільгу на подружжя (до 1,200 PLN на рік).',
            spouseNote: 'Ця пільга доступна для податкових класів III та IV (одружені пари).',
            spouseQuestion: 'Чи маєте ви право на пільгу на подружжя?',
            spouseAmount: 'Сума пільги (PLN)',
            spouseAmountPlaceholder: 'Максимум 1,200 PLN',
            dependentsTitle: 'Пільга на утриманців',
            dependentsSubtitle: 'Ви можете отримати пільгу на утриманців (до 1,200 PLN на утриманця на рік).',
            dependentsNote: 'Цей крок необов\'язковий. Ви можете пропустити його, якщо не маєте утриманців.',
            dependentsQuestion: 'Чи маєте ви утриманців?',
            addDependent: 'Додати утриманця',
            dependentName: 'Ім\'я утриманця (необов\'язково)',
            dependentAmount: 'Сума пільги (PLN)',
            dependentAmountPlaceholder: 'Максимум 1,200 PLN',
            medicalTitle: 'Пільга на медичні витрати',
            medicalSubtitle: 'Ви можете отримати пільгу на медичні витрати (до 7,500 PLN на рік).',
            medicalNote: 'Цей крок необов\'язковий. Ви можете пропустити його, якщо не маєте медичних витрат.',
            medicalQuestion: 'Чи маєте ви медичні витрати?',
            medicalAmount: 'Сума медичних витрат (PLN)',
            medicalAmountPlaceholder: 'Максимум 7,500 PLN',
            internetTitle: 'Пільга на інтернет',
            internetSubtitle: 'Ви можете отримати пільгу на витрати на інтернет (до 760 PLN на рік), якщо у вас є діти.',
            internetNote: 'Ця пільга доступна тільки для сімей з дітьми.',
            internetQuestion: 'Чи маєте ви витрати на інтернет?',
            internetAmount: 'Сума витрат на інтернет (PLN)',
            internetAmountPlaceholder: 'Максимум 760 PLN',
            pensionTitle: 'Пільга на пенсійні внески',
            pensionSubtitle: 'Ви можете отримати пільгу на пенсійні внески (IKZE: до 8,000 PLN, IKE: до 12,000 PLN на рік).',
            pensionNote: 'Цей крок необов\'язковий. Ви можете пропустити його, якщо не маєте пенсійних внесків.',
            pensionQuestion: 'Чи маєте ви пенсійні внески?',
            pensionIKZE: 'IKZE внески (PLN)',
            pensionIKZEPlaceholder: 'Максимум 8,000 PLN',
            pensionIKE: 'IKE внески (PLN)',
            pensionIKEPlaceholder: 'Максимум 12,000 PLN'
        },

        documents: {
            title: 'Необхідні документи',
            subtitle: 'На основі даних, підготуйте наступне.',
            upload: 'Завантажити',
            uploaded: 'Завантажено',
            proofTax: 'Доказ сплати податку',
            incomeStmt: 'Довідка про доходи',
            noReqs: 'Немає суворих вимог.'
        },

        summary: {
            title: 'Підтвердити та розрахувати',
            subtitle: 'Будь ласка, перевірте ваші дані нижче перед розрахунком.',
            tax_due_title: 'Орієнтовний розрахунок податку',
            residenceStatus: 'Статус резидента',
            filingObligation: 'Зобов\'язання',
            requiredAnnexes: 'Додатки',
            riskFlags: 'Ризики',
            residencePeriod: 'Проживання та період',
            incomeSources: 'Джерела доходу',
            taxYear: 'Податковий рік',
            noIncome: 'Дохід не задекларовано.',
            confirmData: 'Натискаючи нижче, ви підтверджуєте, що введені дані повні для обраного періоду. Система згенерує попередню оцінку податку.',
            calculateButton: 'Розрахувати податкові зобов\'язання',
            preliminaryTax: 'Попередній розрахунок податку',
            detailedBreakdown: 'Детальна розбивка ваших податкових зобов\'язань',
            incomeSummary: 'Підсумок доходу',
            totalGrossIncome: 'Загальний брутто-дохід',
            risks: {
                loans: 'Ризик кредитів', assets: 'Ризик активів', sourceRule: 'Ризик джерела', workCountry: 'Ризик країни роботи'
            },
            analyzing: 'Аналіз...',
            verdict: {
                MUST_FILE: 'ОБОВ\'ЯЗКОВО ПОДАТИ',
                LIKELY_MUST_FILE: 'ЙМОВІРНО ТРЕБА',
                LIKELY_NO_FILE: 'ЙМОВІРНО НЕ ТРЕБА',
                UNCERTAIN: 'НЕВИЗНАЧЕНО'
            },
            status: {
                RESIDENT: 'ПОДАТКОВИЙ РЕЗИДЕНТ',
                NON_RESIDENT: 'НЕРЕЗИДЕНТ',
                UNCERTAIN: 'НЕВИЗНАЧЕНО'
            }
        }
    },
    home: {
        heroTitle: 'Податкова допомога для українців у ЄС',
        heroDescription: 'Розрахуйте податкові зобов’язання швидко та зрозуміло з урахуванням країни і ваших доходів.',
        startButton: 'Розпочати розрахунок',
        howItWorks: 'Як це працює',
        step1Title: 'Заповніть профіль',
        step1Description: 'Оберіть країну, податковий рік, статус резидентності та додайте доходи.',
        step2Title: 'Автоматичний аналіз',
        step2Description: 'Система перевіряє зобов’язання, логіку подання та правила обраної країни.',
        step3Title: 'Отримайте результат',
        step3Description: 'Перегляньте орієнтовний податок, пояснення та рекомендовану форму подання.',
        whyUse: 'Чому обирають EuroTax Helper',
        benefit1: 'Окрема логіка оподаткування для Польщі та Болгарії',
        benefit2: 'Прозорий розрахунок із детальною розбивкою',
        benefit3: 'Повноцінний інтерфейс українською мовою',
        benefit4: 'Профіль користувача та історія декларацій',
        benefit5: 'Система валідаційних кейсів для перевірки точності',
        benefit6: 'Швидке оновлення логіки при змінах правил',
        ctaTitle: 'Готові розрахувати податки?',
        ctaDescription: 'Почніть зараз і отримайте оцінку податку на основі ваших даних.',
        ctaButton: 'Почати зараз'
    }
};

// German translations
const de: typeof en = {
    ...en,
    common: {
        saved: 'Erfolgreich gespeichert',
        selectCountry: 'Land auswählen...',
        yes: 'Ja',
        no: 'Nein'
    },
    wizard: {
        ...en.wizard,
        deductions: {
            ...en.wizard.deductions,
            childrenTitle: 'Kinderabzüge',
            childrenSubtitle: 'Sie können Abzüge für unterhaltsberechtigte Kinder geltend machen: 600 BGN für 1 Kind, 1200 BGN für 2, 1800 BGN für 3 oder mehr. Nur für Kinder unter 18 Jahren ODER Erwachsene, die nicht arbeiten (es sei denn, sie studieren oder sind behindert).',
            child: 'Kind',
            birthDate: 'Geburtsdatum',
            age: 'Alter',
            years: 'Jahre',
            minor: 'Minderjährig',
            adult: 'Erwachsen',
            hasDisability: 'Hat Behinderung (50%+)',
            isWorking: 'Arbeitet das Kind?',
            isStudying: 'Studiert das Kind?',
            eligible: 'Berechtigt für Abzug',
            notEligible: '⚠ Dieses Kind ist nicht abzugsberechtigt: Erwachsene, die arbeiten, sind nicht berechtigt, es sei denn, sie studieren oder sind behindert.',
            totalChildrenDeduction: 'Gesamter Kinderabzug',
            disabilityTitle: 'Behinderungsabzug',
            disabilitySubtitle: 'Wenn Sie oder Ihre Angehörigen eine Behinderung von 50% oder mehr haben, können Sie möglicherweise zusätzliche Abzüge geltend machen.',
            disabilityQuestion: 'Haben Sie oder Ihre Angehörigen eine Behinderung von 50% oder mehr?',
            disabilityPercentage: 'Behinderungsgrad',
            disabilityPercentageHint: 'Geben Sie den Behinderungsgrad ein (muss 50% oder höher sein)',
            mortgageTitle: 'Hypothekenzinsabzug',
            mortgageSubtitle: 'Junge Familien (unter 35) können Hypothekenzinsen für ihren Hauptwohnsitz abziehen.',
            hasMortgage: 'Haben Sie eine Hypothek?',
            isYoungFamily: 'Sind Sie unter 35 Jahre alt?',
            mortgageInterest: 'Jährlich gezahlte Hypothekenzinsen (BGN)',
            propertyType: 'Immobilientyp',
            primaryResidence: 'Hauptwohnsitz',
            secondaryResidence: 'Zweitwohnsitz',
            educationTitle: 'Bildungsausgaben',
            educationSubtitle: 'Sie können Bildungsausgaben für sich selbst, Ihren Ehepartner oder Ihre Kinder abziehen.',
            forWhom: 'Für wen?',
            self: 'Selbst',
            spouse: 'Ehepartner',
            educationAmount: 'Betrag (BGN)',
            educationDescription: 'Beschreibung (optional)',
            addEducationExpense: 'Bildungsausgabe hinzufügen',
            totalEducationExpenses: 'Gesamte Bildungsausgaben',
            educationDescriptionPlaceholder: 'z.B. Universitätsgebühren',
            addChild: 'Kind hinzufügen',
            organizationNamePlaceholder: 'Name der Organisation',
            contractorNamePlaceholder: 'Name des Auftragnehmers',
            voluntaryTitle: 'Freiwillige Beiträge',
            voluntarySubtitle: 'Sie können freiwillige Renten- und Krankenversicherungsbeiträge abziehen.',
            voluntaryPension: 'Freiwillige Rentenbeiträge (BGN)',
            voluntaryHealth: 'Freiwillige Krankenversicherung (BGN)',
            donationsTitle: 'Wohltätigkeitsspenden',
            donationsSubtitle: 'Sie können Spenden an gemeinnützige und wohltätige Organisationen abziehen.',
            organizationName: 'Name der Organisation',
            donationAmount: 'Betrag (BGN)',
            publicBenefit: 'Gemeinnützige Organisation (höherer Abzug)',
            addDonation: 'Spende hinzufügen',
            renovationTitle: 'Hausrenovierungskosten',
            renovationSubtitle: 'Sie können Hausrenovierungskosten abziehen, wenn die Arbeiten von einem lizenzierten Auftragnehmer durchgeführt wurden.',
            hasRenovation: 'Haben Sie Ihr Zuhause mit einem Auftragnehmer renoviert?',
            renovationAmount: 'Renovierungsbetrag (BGN)',
            contractorName: 'Name des Auftragnehmers (optional)',
            earlyFilingTitle: 'Rabatt für frühe Einreichung',
            earlyFilingSubtitle: 'Wenn Sie Ihre Steuererklärung online vor dem 31. März einreichen und keine ausstehenden Steuerverpflichtungen haben, können Sie einen Rabatt von 5% (maximal 500 BGN) erhalten.',
            willFileEarly: 'Werden Sie vor dem 31. März einreichen?',
            earlyFilingYes: 'Ja, ich werde vor dem 31. März einreichen',
            earlyFilingDiscount: '✓ Sie erhalten einen Rabatt von 5% auf Ihre Steuer (maximal 500 BGN), wenn Sie online vor dem 31. März einreichen und keine ausstehenden Verpflichtungen haben.'
        }
    }
};

// Dutch translations
const nl: typeof en = {
    ...en,
    common: {
        saved: 'Succesvol opgeslagen',
        selectCountry: 'Selecteer land...',
        yes: 'Ja',
        no: 'Nee'
    },
    wizard: {
        ...en.wizard,
        deductions: {
            ...en.wizard.deductions,
            childrenTitle: 'Kinderaftrek',
            childrenSubtitle: 'U kunt aftrek claimen voor afhankelijke kinderen: 600 BGN voor 1 kind, 1200 BGN voor 2, 1800 BGN voor 3 of meer. Alleen voor kinderen onder de 18 OF volwassenen die niet werken (tenzij ze studeren of gehandicapt zijn).',
            child: 'Kind',
            birthDate: 'Geboortedatum',
            age: 'Leeftijd',
            years: 'jaar',
            minor: 'Minderjarig',
            adult: 'Volwassen',
            hasDisability: 'Heeft handicap (50%+)',
            isWorking: 'Werkt het kind?',
            isStudying: 'Studeert het kind?',
            eligible: 'In aanmerking komend voor aftrek',
            notEligible: '⚠ Dit kind komt niet in aanmerking voor aftrek: werkende volwassenen komen niet in aanmerking tenzij ze studeren of gehandicapt zijn.',
            totalChildrenDeduction: 'Totale kinderaftrek',
            disabilityTitle: 'Handicapaftrek',
            disabilitySubtitle: 'Als u of uw afhankelijken een handicap van 50% of meer hebben, komt u mogelijk in aanmerking voor extra aftrek.',
            disabilityQuestion: 'Heeft u of uw afhankelijken een handicap van 50% of meer?',
            disabilityPercentage: 'Handicap percentage',
            disabilityPercentageHint: 'Voer het handicappercentage in (moet 50% of hoger zijn)',
            mortgageTitle: 'Hypotheekrenteaftrek',
            mortgageSubtitle: 'Jonge gezinnen (onder de 35) kunnen hypotheekrente voor hun hoofdverblijf aftrekken.',
            hasMortgage: 'Heeft u een hypotheek?',
            isYoungFamily: 'Bent u onder de 35 jaar?',
            mortgageInterest: 'Jaarlijks betaalde hypotheekrente (BGN)',
            propertyType: 'Eigendomstype',
            primaryResidence: 'Hoofdverblijf',
            secondaryResidence: 'Tweede verblijf',
            educationTitle: 'Onderwijsuitgaven',
            educationSubtitle: 'U kunt onderwijsuitgaven voor uzelf, uw echtgenoot of uw kinderen aftrekken.',
            forWhom: 'Voor wie?',
            self: 'Zelf',
            spouse: 'Echtgenoot',
            educationAmount: 'Bedrag (BGN)',
            educationDescription: 'Beschrijving (optioneel)',
            addEducationExpense: 'Onderwijsuitgave toevoegen',
            totalEducationExpenses: 'Totale onderwijsuitgaven',
            educationDescriptionPlaceholder: 'bijv. universiteitsgeld',
            addChild: 'Kind toevoegen',
            organizationNamePlaceholder: 'Naam van de organisatie',
            contractorNamePlaceholder: 'Naam van de aannemer',
            voluntaryTitle: 'Vrijwillige bijdragen',
            voluntarySubtitle: 'U kunt vrijwillige pensioen- en ziektekostenverzekeringsbijdragen aftrekken.',
            voluntaryPension: 'Vrijwillige pensioenbijdragen (BGN)',
            voluntaryHealth: 'Vrijwillige ziektekostenverzekering (BGN)',
            donationsTitle: 'Goede doelen donaties',
            donationsSubtitle: 'U kunt donaties aan algemeen nut beogende instellingen en goede doelen aftrekken.',
            organizationName: 'Naam van de organisatie',
            donationAmount: 'Bedrag (BGN)',
            publicBenefit: 'Algemeen nut beogende instelling (hogere aftrek)',
            addDonation: 'Donatie toevoegen',
            renovationTitle: 'Woningrenovatiekosten',
            renovationSubtitle: 'U kunt woningrenovatiekosten aftrekken als het werk is uitgevoerd door een gelicentieerde aannemer.',
            hasRenovation: 'Heeft u uw woning laten renoveren door een aannemer?',
            renovationAmount: 'Renovatiebedrag (BGN)',
            contractorName: 'Naam van de aannemer (optioneel)',
            earlyFilingTitle: 'Korting voor vroege indiening',
            earlyFilingSubtitle: 'Als u uw belastingaangifte online vóór 31 maart indient en geen openstaande belastingverplichtingen heeft, kunt u een korting van 5% (maximaal 500 BGN) ontvangen.',
            willFileEarly: 'Gaat u vóór 31 maart indienen?',
            earlyFilingYes: 'Ja, ik ga vóór 31 maart indienen',
            earlyFilingDiscount: '✓ U ontvangt een korting van 5% op uw belasting (maximaal 500 BGN) als u online vóór 31 maart indient en geen openstaande verplichtingen heeft.'
        }
    }
};

// Polish translations
const pl: typeof en = {
    ...en,
    common: {
        saved: 'Zapisano pomyślnie',
        selectCountry: 'Wybierz kraj...',
        yes: 'Tak',
        no: 'Nie'
    },
    wizard: {
        ...en.wizard,
        deductions: {
            ...en.wizard.deductions,
            childrenTitle: 'Odliczenia na dzieci',
            childrenSubtitle: 'Możesz ubiegać się o odliczenia na dzieci na utrzymaniu: 600 BGN za 1 dziecko, 1200 BGN za 2, 1800 BGN za 3 lub więcej. Tylko dla dzieci poniżej 18 lat LUB dorosłych, którzy nie pracują (chyba że studiują lub są niepełnosprawni).',
            child: 'Dziecko',
            birthDate: 'Data urodzenia',
            age: 'Wiek',
            years: 'lat',
            minor: 'Nieletni',
            adult: 'Dorosły',
            hasDisability: 'Ma niepełnosprawność (50%+)',
            isWorking: 'Czy dziecko pracuje?',
            isStudying: 'Czy dziecko studiuje?',
            eligible: 'Uprawniony do odliczenia',
            notEligible: '⚠ To dziecko nie jest uprawnione do odliczenia: dorośli, którzy pracują, nie są uprawnieni, chyba że studiują lub są niepełnosprawni.',
            totalChildrenDeduction: 'Całkowite odliczenie na dzieci',
            disabilityTitle: 'Odliczenie z tytułu niepełnosprawności',
            disabilitySubtitle: 'Jeśli Ty lub Twoi zależni macie niepełnosprawność 50% lub więcej, możesz być uprawniony do dodatkowych odliczeń.',
            disabilityQuestion: 'Czy Ty lub Twoi zależni macie niepełnosprawność 50% lub więcej?',
            disabilityPercentage: 'Procent niepełnosprawności',
            disabilityPercentageHint: 'Wprowadź procent niepełnosprawności (musi być 50% lub wyższy)',
            mortgageTitle: 'Odliczenie odsetek od kredytu hipotecznego',
            mortgageSubtitle: 'Młode rodziny (poniżej 35 lat) mogą odliczyć odsetki od kredytu hipotecznego za główne miejsce zamieszkania.',
            hasMortgage: 'Czy masz kredyt hipoteczny?',
            isYoungFamily: 'Czy masz mniej niż 35 lat?',
            mortgageInterest: 'Rocznie zapłacone odsetki od kredytu hipotecznego (BGN)',
            propertyType: 'Typ nieruchomości',
            primaryResidence: 'Główne miejsce zamieszkania',
            secondaryResidence: 'Drugie miejsce zamieszkania',
            educationTitle: 'Wydatki na edukację',
            educationSubtitle: 'Możesz odliczyć wydatki na edukację dla siebie, małżonka lub dzieci.',
            forWhom: 'Dla kogo?',
            self: 'Siebie',
            spouse: 'Małżonek',
            educationAmount: 'Kwota (BGN)',
            educationDescription: 'Opis (opcjonalnie)',
            addEducationExpense: 'Dodaj wydatek na edukację',
            totalEducationExpenses: 'Całkowite wydatki na edukację',
            educationDescriptionPlaceholder: 'np. czesne uniwersyteckie',
            addChild: 'Dodaj dziecko',
            organizationNamePlaceholder: 'Nazwa organizacji',
            contractorNamePlaceholder: 'Nazwa wykonawcy',
            voluntaryTitle: 'Dobrowolne składki',
            voluntarySubtitle: 'Możesz odliczyć dobrowolne składki emerytalne i zdrowotne.',
            voluntaryPension: 'Dobrowolne składki emerytalne (BGN)',
            voluntaryHealth: 'Dobrowolne ubezpieczenie zdrowotne (BGN)',
            donationsTitle: 'Darowizny charytatywne',
            donationsSubtitle: 'Możesz odliczyć darowizny na organizacje pożytku publicznego i charytatywne.',
            organizationName: 'Nazwa organizacji',
            donationAmount: 'Kwota (BGN)',
            publicBenefit: 'Organizacja pożytku publicznego (wyższe odliczenie)',
            addDonation: 'Dodaj darowiznę',
            renovationTitle: 'Koszty remontu domu',
            renovationSubtitle: 'Możesz odliczyć koszty remontu domu, jeśli prace zostały wykonane przez licencjonowanego wykonawcę.',
            hasRenovation: 'Czy remontowałeś dom z wykonawcą?',
            renovationAmount: 'Kwota remontu (BGN)',
            contractorName: 'Nazwa wykonawcy (opcjonalnie)',
            earlyFilingTitle: 'Zniżka za wczesne złożenie',
            earlyFilingSubtitle: 'Jeśli złożysz deklarację podatkową online przed 31 marca i nie masz zaległych zobowiązań podatkowych, możesz otrzymać zniżkę 5% (maksymalnie 500 BGN).',
            willFileEarly: 'Czy złożysz przed 31 marca?',
            earlyFilingYes: 'Tak, złożę przed 31 marca',
            earlyFilingDiscount: '✓ Otrzymasz zniżkę 5% od podatku (maksymalnie 500 BGN), jeśli złożysz online przed 31 marca i nie masz zaległych zobowiązań.'
        }
    }
};

export const translations: Record<Language, typeof en> = {
    en: en,
    uk: uk,
    de: de,
    nl: nl,
    pl: pl
};

export function getTranslation(lang: Language, key: string, params?: Record<string, string>): string {
    const keys = key.split('.');
    let value: any = translations[lang];

    if (!value) value = translations['en'];

    for (const k of keys) {
        if (value && typeof value === 'object') {
            value = value[k];
        } else {
            if (lang !== 'en') return getTranslation('en', key, params);
            return '';
        }
    }

    if (typeof value !== 'string') {
        if (lang !== 'en') return getTranslation('en', key, params);
        return '';
    }

    if (params) {
        Object.keys(params).forEach((param) => {
            value = value.replace(new RegExp(`{{${param}}}`, 'g'), params[param]);
        });
    }

    return value;
}
