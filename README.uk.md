<div align="right">

[EN](./README.md) | [UA](./README.uk.md)

</div>

# Declaration Service - Frontend

Вебзастосунок, який проводить українців у країнах ЄС через інтерактивний майстер,
щоб визначити податкове резидентство та обов'язки, з миттєвою оцінкою податку прямо в браузері.

Створено на **React 19**, **TypeScript** та **Vite**.

> Репозиторій бекенду: [Declaration-Service-Backend](https://github.com/kudriavetsvaleria/Declaration-Service-Backend)

![Declaration Service](./assets/uk/home-hero.png)

---

## ✨ Можливості

- **Податковий майстер** - багатокроковий потік (резидентство → доходи → відрахування → підсумок), що адаптується до обраної країни
- **Податковий рушій у браузері** для шести країн - Болгарія, Польща, Німеччина, Франція, Іспанія, Україна
- **Аналіз податкових угод** про уникнення подвійного оподаткування між Україною та країнами ЄС
- **Автентифікація** - email/пароль і Google OAuth, із захищеними маршрутами
- **Двомовний інтерфейс** - миттєве перемикання між **українською (UA)** та **англійською (EN)**
- **Темна / світла** тема
- **Доступний інтерфейс** на основі shadcn/ui (Radix) та Tailwind CSS

---

## 🎬 Демо

Оберіть країну на головному екрані - карусель охоплює всі шість підтримуваних країн:

![Карусель країн](./assets/uk/carousel.gif)

Майстер адаптує кожен крок до обраної країни, потім розраховує результат і формує звіт для подачі:

| Проходження майстра | Розрахунок податку |
|:-------------------:|:------------------:|
| ![Майстер](./assets/uk/wizard.gif) | ![Розрахунок](./assets/uk/calc.gif) |

![Податковий звіт (PDF)](./assets/uk/report.gif)

### Екрани

| Питання | Ресурси |
|:-------:|:-------:|
| <img src="./assets/uk/questions.png" width="420"/> | <img src="./assets/uk/resources.png" width="420"/> |
| **Декларації** | **Налаштування** |
| <img src="./assets/uk/declarations.png" width="420"/> | <img src="./assets/uk/settings.png" width="420"/> |

---

## 🛠️ Стек технологій

- React 19 + TypeScript
- Vite 7
- React Router 7
- shadcn/ui (Radix UI) + Tailwind CSS
- React Hook Form + Zod
- Google OAuth

---

## 🚀 Запуск

### Вимоги

- Node.js 22.12+
- Запущений [бекенд](https://github.com/kudriavetsvaleria/Declaration-Service-Backend) (необов'язково - оцінка податку працює повністю в браузері)

### Налаштування

```bash
npm install
cp .env.example .env.local   # потім заповніть значення
npm run dev
```

Застосунок: `http://localhost:5173`

### Змінні оточення

```
VITE_API_BASE_URL=http://localhost:5069
VITE_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
```

### Збірка

```bash
npm run build
```

---

## 📁 Структура

```
src/
├── api/          # Типізований HTTP-клієнт
├── components/   # Перевикористовувані UI + кроки податкового майстра
│   └── ui/       # Компоненти shadcn/ui
├── contexts/     # Контекст автентифікації
├── i18n/         # Переклади UA / EN
├── lib/tax/      # Податковий рушій у браузері (логіка по країнах, угоди)
└── pages/        # Маршрутизовані сторінки
```

---

## 📄 Ліцензія

[MIT](./LICENSE)
