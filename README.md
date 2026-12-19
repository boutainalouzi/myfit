# MyFit AR 👗

**Your Style. Your Fit. Your Virtual Experience.**

MyFit AR is a virtual try-on web application designed to enhance the online shopping experience by allowing users to explore clothing and visualize outfits digitally.

## ✨ Features

- Virtual clothing try-on experience.
- Clothing and outfit selection.
- User-friendly interface.
- Modern and responsive design.
- Backend API for application functionality.
- User authentication and account management.

## 🛠️ Technologies

**Backend**
- PHP
- Laravel
- MySQL
- REST API

**Frontend**
- Web technologies
- JavaScript
- HTML5 / CSS3

## 📁 Project Structure

```text
myfit/
├── backend/
│   └── Laravel application
├── frontend/
│   └── Frontend application
├── docs/
│   └── Project documentation
├── .gitignore
└── README.md
```

## ⚙️ Installation

### 1. Clone the repository

```bash
git clone https://github.com/boutainalouzi/myfit.git
cd myfit
```

### 2. Backend Setup

```bash
cd backend
composer install
```

Create your environment file:

```bash
cp .env.example .env
```

Generate the application key:

```bash
php artisan key:generate
```

Configure your database credentials in `.env`, then run:

```bash
php artisan migrate
php artisan serve
```

### 3. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

## 🔐 Environment Variables

Never commit your `.env` files, API keys, passwords, or other sensitive credentials.

Use `.env.example` to document the required configuration variables.

## 🚀 Project Status

Under Development.

## 👩‍💻 Developer

**Boutaina Louzi**

GitHub: [@boutainalouzi](https://github.com/boutainalouzi)

---

*MyFit AR — Redefining the way you experience fashion online.*
