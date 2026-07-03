<div align="right">

[EN](./README.md) | [UA](./README.uk.md)

</div>

# Declaration Service - Frontend

Web app that guides Ukrainians living in the EU through an interactive wizard to
determine their tax residence and obligations, with an instant in-browser tax estimate.

Built with **React 19**, **TypeScript**, and **Vite**.

> Backend repository: [Declaration-Service-Backend](https://github.com/kudriavetsvaleria/Declaration-Service-Backend)

![Declaration Service](./assets/en/home-hero.png)

---

## ✨ Features

- **Tax wizard** - a multi-step flow (residence → income → deductions → summary) that adapts to the selected country
- **Client-side tax engine** for six countries - Bulgaria, Poland, Germany, France, Spain, Ukraine
- **Tax-treaty analysis** for double-taxation between Ukraine and EU countries
- **Auth** - email/password and Google OAuth, with protected routes
- **Bilingual UI** - instant switching between **Ukrainian (UA)** and **English (EN)**
- **Dark / Light** theme
- **Accessible UI** built on shadcn/ui (Radix) and Tailwind CSS

---

## 🎬 Demo

Pick a country on the home screen - the carousel covers all six supported countries:

![Country carousel](./assets/en/carousel.gif)

The wizard adapts each step to the chosen country, then calculates the result and generates a filing report:

| Wizard flow | Tax calculation |
|:-----------:|:---------------:|
| ![Wizard](./assets/en/wizard.gif) | ![Calculation](./assets/en/calc.gif) |

![Tax report (PDF)](./assets/en/report.gif)

### Screens

| FAQ | Resources |
|:---:|:---------:|
| <img src="./assets/en/questions.png" width="420"/> | <img src="./assets/en/resources.png" width="420"/> |
| **Declarations** | **Settings** |
| <img src="./assets/en/declarations.png" width="420"/> | <img src="./assets/en/settings.png" width="420"/> |

---

## 🛠️ Tech Stack

- React 19 + TypeScript
- Vite 7
- React Router 7
- shadcn/ui (Radix UI) + Tailwind CSS
- React Hook Form + Zod
- Google OAuth

---

## 🚀 Getting Started

### Prerequisites

- Node.js 22.12+
- A running [backend](https://github.com/kudriavetsvaleria/Declaration-Service-Backend) (optional - the tax estimate works fully client-side)

### Setup

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

App: `http://localhost:5173`

### Environment

```
VITE_API_BASE_URL=http://localhost:5069
VITE_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
```

### Build

```bash
npm run build
```

---

## 📁 Structure

```
src/
├── api/          # Typed HTTP client
├── components/   # Reusable UI + tax-wizard steps
│   └── ui/       # shadcn/ui components
├── contexts/     # Auth context
├── i18n/         # UA / EN translations
├── lib/tax/      # Client-side tax engine (per-country logic, treaties)
└── pages/        # Routed pages
```

---

## 📄 License

[MIT](./LICENSE)
