# AuraCloud Music Hub

![AuraCloud app icon](public/icons/AuraCloud-128.png)

[Русская версия](#auracloud-music-hub-русская-версия)

AuraCloud is a self-hosted music library for organizing and streaming your audio collection in a private web app. It includes a React interface, a Node.js API, and a SQLite database. Audio files and artwork are stored on your server.

## Features

- Upload MP3, FLAC, M4A, OGG, and WAV files with track metadata and cover art.
- Browse tracks, albums, and artists; search and filter your library, mark favorites, and play tracks in the built-in player.
- Create and edit playlists, and generate public links for individual tracks or playlists. Share links can be revoked or given an expiry date.
- Save tracks in the browser for offline listening.
- Use invite-only accounts. The first run creates an administrator from environment variables; admins can manage users, invites, and password reset links.
- Associate uploaded tracks with their uploader and manage access to the library.

## Screenshots

### Library

![All tracks](docs/all-tracks.jpg)

### Albums

![Albums](docs/albums.jpg)

### Artists

![Artists](docs/artists.jpg)

### Playlists

![Playlists](docs/playlists.jpg)

### Share a track

![Track sharing](docs/share-track.jpg)

### Share a playlist

![Playlist sharing](docs/share-playlist.jpg)

## Requirements

- Bun
- Node.js 22 for Docker builds

## Project structure

```text
├── src/
│   ├── components/       # React UI, grouped by feature
│   │   ├── admin/        # User, invite, and storage management
│   │   ├── auth/         # Login, invite registration, and password reset
│   │   ├── catalog/      # Tracks, albums, artists, and playlists
│   │   ├── common/       # Shared UI components
│   │   ├── ingestion/    # Audio upload and extension screens
│   │   ├── navigation/   # App shell, sidebar, and workspace header
│   │   ├── player/       # Audio player and playback queue
│   │   └── sharing/      # Public shares and share link management
│   ├── hooks/            # Authentication, library, upload, and playback hooks
│   ├── App.tsx           # Main application component
│   ├── main.tsx          # React entry point
│   ├── offlineLibrary.ts # Browser-side offline library storage
│   ├── types.ts          # Shared TypeScript types
│   └── index.css         # Global styles
├── server.ts             # Express API and application server
├── server/               # Authentication, Prisma setup, audio helpers, extension packager
│   └── extension/         # Chromium extension source
├── prisma/               # Prisma schema and database migrations
├── public/               # Static assets, icons, and web app manifest
├── docs/                 # README screenshots
├── uploads/              # Runtime audio and artwork storage (created as needed)
├── Dockerfile            # Multi-stage production image
├── docker-compose.yml    # Docker Compose service and persistent volumes
└── .env.example          # Environment variable template
```

## Run locally

```bash
git clone https://github.com/bujurov/self-hosted-music-cloud---audio-ingestion-hub
cd self-hosted-music-cloud---audio-ingestion-hub
bun install
```

Create `.env` in the repository root:

```env
DATABASE_URL="file:./dev.db"
ADMIN_USERNAME="admin"
ADMIN_PASSWORD="replace-with-a-long-unique-password"
JWT_SECRET="replace-with-a-long-random-secret"
```

Initialize the SQLite database and start the app:

```bash
bun run db:push
bun run dev
```

Open <http://localhost:3000>. The first server start creates the administrator account configured above. Keep `.env` private and use unique credentials for any server exposed to a network.

To build and run the production bundle directly with Node.js:

```bash
bun run build
bun run start
```

## Deploy with Docker Compose

Install Docker Engine and the Docker Compose plugin, then create the environment file and set strong credentials:

```bash
cp .env.example .env
```

Set `ADMIN_PASSWORD` and `JWT_SECRET` in `.env`, then build and start the service:

```bash
docker compose up -d --build
```

Open <http://localhost:3000>. Compose publishes port `3000`; the container initializes the SQLite schema on startup. The Compose configuration stores the database in `./data` and audio files and artwork in `./uploads`, so keep those directories when upgrading or recreating the container.

Useful commands:

```bash
docker compose logs -f app
docker compose down
```

To change the host port, edit the left side of `3000:3000` in `docker-compose.yml` (for example, `8080:3000`). The app listens on port 3000 inside the container.

## Browser extension

The repository includes an experimental Chromium extension that integrates with the AuraCloud library. Its capture and source matching behavior can be unreliable and may change. See the note at the end of this README before using it.

---

# AuraCloud Music Hub (Русская версия)

AuraCloud — это музыкальная библиотека для собственного сервера: веб-приложение помогает организовать и слушать аудиоколлекцию. В состав входят интерфейс на React, API на Node.js и база SQLite. Аудиофайлы и обложки хранятся на вашем сервере.

## Возможности

- Загрузка MP3, FLAC, M4A, OGG и WAV с метаданными и обложками.
- Просмотр треков, альбомов и исполнителей; поиск и фильтрация, избранное и воспроизведение во встроенном плеере.
- Создание и редактирование плейлистов, публикация ссылок на треки и плейлисты. Ссылки можно отозвать или задать срок их действия.
- Сохранение треков в браузере для прослушивания без подключения к сети.
- Регистрация только по приглашениям. При первом запуске создается администратор из переменных окружения; администратор может управлять пользователями, приглашениями и ссылками для сброса пароля.
- Привязка загруженных треков к загрузившему их пользователю и управление доступом к библиотеке.

## Скриншоты

| Библиотека | Альбомы | Исполнители |
| --- | --- | --- |
| ![Все треки](docs/all-tracks.jpg) | ![Альбомы](docs/albums.jpg) | ![Исполнители](docs/artists.jpg) |

| Плейлисты | Ссылка на трек | Ссылка на плейлист |
| --- | --- | --- |
| ![Плейлисты](docs/playlists.jpg) | ![Общий доступ к треку](docs/share-track.jpg) | ![Общий доступ к плейлисту](docs/share-playlist.jpg) |

## Требования

- Bun
- Node.js 22 для сборки Docker-образа

## Структура проекта

```text
├── src/
│   ├── components/       # React-интерфейс, сгруппированный по функциям
│   │   ├── admin/        # Управление пользователями, приглашениями и хранилищем
│   │   ├── auth/         # Вход, регистрация по приглашению и сброс пароля
│   │   ├── catalog/      # Треки, альбомы, исполнители и плейлисты
│   │   ├── common/       # Общие компоненты интерфейса
│   │   ├── ingestion/    # Загрузка аудио и экраны расширения
│   │   ├── navigation/   # Каркас приложения, боковая панель и заголовок
│   │   ├── player/       # Аудиоплеер и очередь воспроизведения
│   │   └── sharing/      # Публичный доступ и управление ссылками
│   ├── hooks/            # Хуки авторизации, библиотеки, загрузки и плеера
│   ├── App.tsx           # Главный компонент приложения
│   ├── main.tsx          # Точка входа React
│   ├── offlineLibrary.ts # Локальное хранилище офлайн-библиотеки в браузере
│   ├── types.ts          # Общие типы TypeScript
│   └── index.css         # Глобальные стили
├── server.ts             # Express API и сервер приложения
├── server/               # Авторизация, настройка Prisma, аудиоутилиты, сборщик расширения
│   └── extension/         # Исходный код расширения Chromium
├── prisma/               # Схема Prisma и миграции базы данных
├── public/               # Статические ресурсы, иконки и манифест веб-приложения
├── docs/                 # Скриншоты для README
├── uploads/              # Каталог аудио и обложек (создается при необходимости)
├── Dockerfile            # Production-образ из нескольких этапов
├── docker-compose.yml    # Сервис Docker Compose и постоянные тома
└── .env.example          # Шаблон переменных окружения
```

## Локальный запуск

```bash
git clone https://github.com/bujurov/self-hosted-music-cloud---audio-ingestion-hub
cd self-hosted-music-cloud---audio-ingestion-hub
bun install
```

Создайте `.env` в корне проекта:

```env
DATABASE_URL="file:./dev.db"
ADMIN_USERNAME="admin"
ADMIN_PASSWORD="укажите-длинный-уникальный-пароль"
JWT_SECRET="укажите-длинный-случайный-секрет"
```

Создайте структуру базы SQLite и запустите приложение:

```bash
bun run db:push
bun run dev
```

Откройте <http://localhost:3000>. При первом запуске сервера будет создана учетная запись администратора из указанных выше переменных. Не публикуйте `.env` и используйте уникальные учетные данные на сервере, доступном из сети.

Чтобы собрать и запустить production-версию напрямую через Node.js:

```bash
bun run build
bun run start
```

## Развертывание через Docker Compose

Установите Docker Engine и плагин Docker Compose, затем создайте файл окружения и задайте надежные учетные данные:

```bash
cp .env.example .env
```

Измените `ADMIN_PASSWORD` и `JWT_SECRET` в `.env`, затем соберите и запустите сервис:

```bash
docker compose up -d --build
```

Откройте <http://localhost:3000>. Compose публикует порт `3000`; контейнер создает структуру SQLite при запуске. База данных хранится в `./data`, аудиофайлы и обложки — в `./uploads`. Сохраняйте эти каталоги при обновлении или пересоздании контейнера.

Полезные команды:

```bash
docker compose logs -f app
docker compose down
```

Чтобы изменить порт на компьютере, отредактируйте левую часть `3000:3000` в `docker-compose.yml` (например, `8080:3000`). Внутри контейнера приложение слушает порт 3000.

## Расширение браузера

В репозитории есть экспериментальное расширение для Chromium, интегрированное с AuraCloud. Перехват и подбор источников могут работать нестабильно и поведение может меняться. Перед использованием прочитайте примечание в конце README.

---

## Extension notice

> **Note:** The browser extension is experimental and works unreliably. We oppose downloading from music platforms in ways that violate their Terms of Service. Users are responsible for their actions and potential legal consequences. We do not support unauthorized downloading of copyrighted material and take no responsibility for user actions.

## Примечание о расширении

> **Примечание:** Расширение экспериментальное и работает нестабильно. Мы против скачивания с музыкальных площадок в нарушение их условий использования. Пользователи несут ответственность за свои действия и возможные правовые последствия. Мы не поддерживаем несанкционированное скачивание материалов, защищённых авторским правом.
