# Гостевой дом «АЛиНА» — сайт + админка

Лендинг гостевого дома на Азовском море (Кучугуры) с админ-панелью и календарём бронирования.

## Архитектура

- **Frontend**: React + Vite, стили — чистый CSS
- **Backend**: Netlify Functions (Node.js) — единый файл `netlify/functions/api.mjs`
- **БД**: Supabase (PostgreSQL) — таблицы `users`, `leads`, `landing_content`, `blocked_dates`
- **Хранилище файлов**: Supabase Storage, бакет `uploads` (public)
- **Хостинг**: Netlify (бесплатный тариф)

## Роуты

| Путь | Описание |
|------|----------|
| `/` | Публичный лендинг |
| `/admin/login` | Вход в админку |
| `/admin/leads` | Заявки клиентов |
| `/admin/calendar` | Календарь (блокировка дат) |
| `/admin/landing` | Редактор лендинга |

## API

Все эндпоинты — `/api/*`, проксируются в Netlify Function.

| Метод | Путь | Auth | Описание |
|-------|------|------|----------|
| POST | `/api/auth/login` | нет | Вход, возвращает `{ token }` |
| PUT | `/api/auth/password` | да | Смена пароля |
| GET | `/api/content` | нет | Контент лендинга (key-value) |
| PUT | `/api/content` | да | Обновление контента |
| POST | `/api/leads` | нет | Создать заявку |
| GET | `/api/leads` | да | Список заявок |
| PATCH | `/api/leads/:id` | да | Обновить статус |
| DELETE | `/api/leads/:id` | да | Удалить заявку |
| GET | `/api/calendar/public` | нет | Заблокированные даты |
| GET | `/api/calendar/admin` | да | Календарь для админа |
| POST | `/api/calendar/block` | да | Заблокировать дату |
| POST | `/api/calendar/block-range` | да | Заблокировать диапазон |
| POST | `/api/calendar/unblock` | да | Разблокировать даты |
| POST | `/api/calendar/bookings-mode` | да | Открыть/закрыть бронирование |
| POST | `/api/uploads?scope=...` | да | Загрузить файл |
| GET | `/api/uploads/:scope/:file` | нет | Редирект на Supabase Storage |
| DELETE | `/api/uploads/:scope/:file` | да | Удалить файл |

## Переменные окружения (Netlify → Site → Environment)

| Переменная | Описание |
|------------|----------|
| `SUPABASE_URL` | URL проекта Supabase |
| `SUPABASE_SERVICE_KEY` | Service role ключ (обходит RLS) |
| `JWT_SECRET` | Секрет для подписи JWT-токенов |

**После изменения env vars нужно Trigger deploy** — функции подхватывают их только при пересборке.

## Supabase

Схема БД — в `supabase-schema.sql`. RLS включён на всех таблицах, но политики `USING (true)` пропускают все запросы.

### Пароль админа

Хранится в таблице `users` как bcrypt-хеш. Логин: `admin`, пароль задаётся при инициализации (через `/api/setup` или вручную в SQL). Сменить — через админку или `PUT /api/auth/password`.

## Контент лендинга

Всё содержимое (заголовки, тексты, телефоны) — в таблице `landing_content` (key → value). При первой инициализации сидится из дефолтов в `api.mjs`. Админка редактирует через `PUT /api/content`.

Настройки медиа (обложки альбомов, одиночные картинки) — в ключе `media.settings` как JSON.

## Фото

104 фото в 11 альбомах — лежат в `frontend/public/media/` и раздаются как статика. Манифест — `frontend/public/media-manifest.json`.

Загруженные через админку файлы (hero-картинка, about-фото) — в Supabase Storage.

## Локальная разработка

```bash
cd frontend && npm ci && npm run dev    # фронт на :5173
# API — через Vite proxy (vite.config.js) на /api/*
# Для Supabase: создать .env в корне с SUPABASE_URL, SUPABASE_SERVICE_KEY, JWT_SECRET
# Без Supabase — можно вернуть SQLite-фоллбэк (старый код в Domik/backend/)
```

## Деплой

Netlify подключён к GitHub-репо. Автособирается при пуше в `master`:

1. `npm install` (корень — deps для functions)
2. `cd frontend && npm ci && npm run build` (React-сборка)
3. Functions бандлятся esbuild'ом
4. Публикуется `frontend/dist`

Редиректы — в `netlify.toml` + `frontend/public/_redirects` (plain text, не TOML).

## Контакты владельца

Лукьянченко Александр Викторович, +7 918 212-96-01
VK: https://vk.com/gostevoy_domalina
