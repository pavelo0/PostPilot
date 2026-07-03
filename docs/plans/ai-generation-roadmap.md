# AI Generation — Roadmap

Документ собирает всё из обсуждений: что уже сделано, что планируется по версиям, и в каком порядке это имеет смысл ship'ить.

**Детали v1 (реализовано):** [ai-generation-v1.md](./ai-generation-v1.md)

---

## Принцип развития

Не показывать пользователю «pipeline», «RAG», «fact sheet». Сложность прячется за кнопками и настройками канала. AI живёт **в редакторе поста**, не в отдельной вселенной.

```text
v1  — сгенерировать текст (есть)
v2  — доработать текст (rewrite / selection)
v3  — свой голос канала (voice + examples)
v4  — факты перед текстом (research)
v5+ — масштаб, аналитика, команда
```

---

## v1 — Сделано

### Инфраструктура

| Что | Где |
|-----|-----|
| `POST /api/ai/generate` | `api/src/ai/` |
| OpenRouter (`chat/completions`) | `api/src/ai/ai.service.ts` |
| System prompt + сборка messages | `api/src/ai/ai.constants.ts` → `buildAiChatMessages` |
| RTK Query mutation | `client/src/store/api/ai-api.ts` |
| Общая AI-панель | `client/src/components/post/AiPostAssistantPanel.tsx` |
| Подключение в Create / Edit post | `CreatePostDashboardPage`, `EditPostDashboardPage` |

### Env (prod → Render API, dev → `api/.env`)

```env
OPENROUTER_API_KEY=
OPENROUTER_MODEL=openai/gpt-4o-mini
OPENROUTER_HTTP_REFERER=https://your-app.vercel.app
OPENROUTER_APP_TITLE=PostPilot
```

### UI / UX (v1)

- AI-панель **открыта по умолчанию** в редакторе; ✨ только сворачивает/разворачивает (state сохраняется)
- Убраны отдельные пункты sidebar: «AI-помощник», «Каналы» (каналы — в Настройках)
- Убрана кнопка «AI-генерация» на странице постов
- Select **языка** (ru / en)
- Select **длины** (авто от медиа: 1024 / 4096, ручной override)
- Checkbox **«Учитывать текст поста»** (disabled если body пуст)
- Preview результата (accent-фон) → **Заменить пост** / **Вставить** с **confirm** + **Undo** (~30 сек)
- Без streaming — ждём полный ответ

### System prompt (текущий)

```
You are an assistant for writing Telegram channel posts.
Write in {Russian|English}. Short paragraphs, no filler.
Do not use emoji unless the user asks.
Maximum {1024|4096} characters.
Return only the post text, no preamble or markdown fences.
```

User message: промпт пользователя + опционально `Current post draft:\n{context}`.

### Сознательно не вошло в v1

- Selection / замена выделенного фрагмента
- Quick-кнопки (Сократить, Другой стиль, …)
- Streaming SSE
- Voice profile, примеры стиля
- Research / источники / fact sheet
- Rate limits в БД, логирование генераций
- Отдельная страница AI Assistant (legacy route остаётся, но не в nav)

---

## v2 — Сделано (+ UX улучшения)

**Цель:** не только «написать с нуля», но **улучшить** уже набранное — без voice profile и research.

### Backend

- `mode`: `generate` | `rewrite` | `expand` | `shorten` в `POST /api/ai/generate`
- `selection` — выделенный фрагмент из textarea
- Отдельные инструкции в `buildAiChatMessages` (`api/src/ai/ai.constants.ts`)

### UI

| Фича | Статус |
|------|--------|
| **Quick actions** | Сократить / Живее / Дополнить |
| **Replace selection** | Кнопка + confirm, если было выделение |
| **UX результата** | Loading-placeholder, scrollIntoView, toast, подсветка ring |
| **Guide + Settings** | Кнопки ? и шестерёнка в header; guide — слайды; settings — placeholder v3 |
| **Streaming** | отложено → v2.1 |

### DoD v2

- [x] Rewrite/shorten/expand через один endpoint с `mode`
- [x] Replace selection с confirm
- [x] Quick-кнопки в AI-панели
- [x] Заметность блока «Результат» после генерации

---

## Editor polish — Сделано

Улучшения редактора поста (Create / Edit), не привязанные к версии AI pipeline.

### Превью медиа при редактировании

| Что | Где |
|-----|-----|
| `GET /api/posts/:id/media/:mediaId/content` | `api/src/posts/posts.controller.ts` |
| Загрузка из storage (auth, только владелец поста) | `PostsService.getMediaContentForUser` |
| `<img>` / `<video>` в карточке медиа | `EditPostDashboardPage` |
| URL helper | `client/src/utils/posts/post-media-url.ts` |

Черновик с загруженным фото/видео при повторном открытии показывает реальное превью (не заглушку IMG/VID). Доступно для pending-медиа (`storageKey` в БД); опубликованные файлы без storage — placeholder.

### AI prompt — auto-resize

- Textarea промпта в `AiPostAssistantPanel` растёт по высоте с содержимым
- Min ~80px, max ~200px; дальше — вертикальный scroll
- `Textarea` поддерживает `ref` (`forwardRef`) для измерения `scrollHeight`

### DoD

- [x] Открыть черновик с медиа → видно превью картинки/видео
- [x] Длинный промпт в AI-панели расширяет поле до max-height

---

## v2.1 — Streaming (отложено)

- SSE: текст по мере генерации
- Кнопка Stop / disabled до конца

---

## v3 — Голос канала (авторский стиль)

**Цель:** текст перестаёт быть generic. Главный ROI при минимальном UI.

### Концепция

Три слоя «авторского» текста (из обсуждения):

| Слой | Что даёт |
|------|----------|
| **Voice profile** | Persona, правила do/don't, аудитория |
| **Examples (few-shot)** | 3–10 лучших постов канала — модель копирует паттерн |
| **Пресеты тона** | «Экспертный / Неформальный» — модификатор поверх профиля, не замена |

Кнопки тона из mock UI — **слишком грубо** сами по себе; в v3 это лёгкий модификатор поверх профиля + examples.

### Backend / DB

| Сущность | Назначение |
|----------|------------|
| `ChannelVoiceProfile` | rules, persona, language (1:1 с Channel) |
| `StyleExample` | тексты-примеры (optional embedding позже) |

API:

```text
GET/PUT /api/channels/:id/voice-profile
POST/DELETE /api/channels/:id/style-examples
```

При генерации: в prompt автоматически подмешивать profile + 2–3 **наиболее релевантных** example (v3.1 — через embeddings).

### UI

**Настройки канала** → вкладка «Стиль канала» (один раз настроил — забыл):

- Persona + audience (короткие поля)
- Rules do / don't (списки)
- 2–5 textarea с примерами постов
- Опционально: «Импорт из опубликованных постов»

В редакторе **ничего нового** — те же промпт + «Сгенерировать»; стиль подтягивается с канала автоматически.

### DoD v3

- [ ] Voice profile сохраняется per channel
- [ ] Examples участвуют в каждой генерации
- [ ] Пресет тона (опционально) модифицирует prompt
- [ ] Пользователь не видит сырой system prompt

---

## v4 — Факты перед текстом (research)

**Цель:** посты про людей, даты, события — **без выдумок**. Для исторических/новостных каналов.

### Pipeline (два шага в одном UI-блоке)

```text
1. Промпт + опционально ссылки
2. [Собрать факты]  →  редактируемый fact sheet + источники
3. [Написать пост]  →  draft строго по fact sheet
```

Пользователь видит не «research pipeline», а **две кнопки по порядку**.

### Backend

| Endpoint | Назначение |
|----------|------------|
| `POST /api/ai/research` | web search + user URLs → fact sheet |
| `POST /api/ai/generate` | + поле `factSheet` — запрет invent фактов вне sheet |

Search API (на выбор): Tavily, Brave, Serper, **Perplexity API**.

Разные модели для research (точность) и writing (стиль) — через OpenRouter.

### UI

- Галочка «Собрать факты из интернета»
- Поле «Ссылки (необязательно)»
- Preview fact sheet — **можно править** до генерации
- Режим «Только мои факты» — жёсткий, без галлюцинаций

### DoD v4

- [ ] Research step с источниками
- [ ] Generate использует только подтверждённый fact sheet
- [ ] Fact sheet editable в UI

---

## v5 — Качество, лимиты, история

**Цель:** prod-ready для платящих пользователей.

### Backend

| Фича | Описание |
|------|----------|
| **Rate limits** | N генераций / час / user; интеграция с `BillingModule` |
| **GenerationJob + artifacts** | Лог: prompt, fact sheet, draft, tokens, cost |
| **Humanize pass** | Второй LLM-вызов: убрать AI-slop клише |
| **Embeddings** | Подбор 2–3 example по теме (`text-embedding-3-small`) |
| **RAG** | Загрузка PDF/заметок канала → индексация для серий постов |

### UI

- История генераций у поста — «вернуться к варианту 2»
- Side-by-side diff (старый vs новый) перед replace
- Индикатор лимита / upgrade prompt

### DoD v5

- [ ] Quotas по плану
- [ ] История генераций
- [ ] Humanize optional toggle

---

## v6+ — Продуктовые расширения

Идеи из MVP и ранних обсуждений — **после** стабильного v3–v5:

| Идея | Заметки |
|------|---------|
| **Auto-style extraction** | После 20+ постов LLM предлагает voice profile |
| **Outline step** | План абзацев с approve перед draft |
| **AI Assistant page** | Тот же блок, что в редакторе + «Создать черновик» |
| **A/B варианты** | 2–3 варианта текста на один промпт |
| **Calendar + AI** | «Сгенерировать пост на слот» |
| **Analytics + AI** | «Почему этот пост зашёл лучше» |
| **Fine-tuning** | Почти не нужен — few-shot + profile дают 80% эффекта |
| **YandexGPT / GigaChat** | Data residency, B2B RU |
| **Rich editor diff** | TipTap + inline подсветка (overkill до v5) |

---

## Модели (рекомендации по версиям)

| Версия | Writer | Research | Быстрые ops |
|--------|--------|----------|-------------|
| v1 (now) | `openai/gpt-4o-mini` via OpenRouter | — | — |
| v2 | + тот же или `gpt-4o` для rewrite | — | mini/haiku |
| v3–v4 | Claude Sonnet / GPT-4.1 для качества стиля | Perplexity или GPT + Tavily | mini |
| v5+ | Разделение моделей по step в pipeline | Отдельная модель для research | Embeddings cheap |

Gateway: **OpenRouter** — один ключ, смена модели через env `OPENROUTER_MODEL` или per-step config.

---

## Карта UI (куда что ложится)

```text
Редактор поста       = AI panel + текст + publish     ← v1–v4
Настройки канала     = стиль + examples               ← v3
                       + источники/RAG (post-v5)
AI Assistant (legacy)  = копия логики редактора         ← v6 опционально
```

Три места для пользователя, не десять экранов.

---

## Риски и mitigations

| Риск | Решение | Версия |
|------|---------|--------|
| Generic AI slop | Voice + examples + humanize | v3, v5 |
| Галлюцинации фактов | Fact sheet + user confirm + «только мои факты» | v4 |
| Потеря текста при replace | Confirm + Undo | v1 (есть) |
| Дорого | Cheap model для rewrite; дорогая только full draft | v2+ |
| Медленно | Streaming SSE | v2 опционально |
| Plain textarea — нет зелёной подсветки в посте | Preview в AI-панели (accent bg) | v1 (есть) |

---

## Порядок выполнения (рекомендация)

| # | Версия | Сессия | Зависимости |
|---|--------|--------|-------------|
| 1 | **v1** | ✅ готово | — |
| 2 | **v2** | ✅ готово | v1 |
| 3 | **v2.1** | Streaming SSE | v2 |
| 4 | **v3** | Voice profile + examples | v1 |
| 5 | **v4** | Research + fact sheet | v1, желательно v3 |
| 6 | **v5** | Limits, history, humanize | billing, v3 |
| 7 | **v6+** | По запросу продукта | — |

v2 и v3 можно менять местами: если важнее **стиль** — сначала v3; если **переписать абзац** — v2.

---

## Связанные документы

- [ai-generation-v1.md](./ai-generation-v1.md) — реализованный scope
- [MVP.md](../MVP.md) — AI-помощь в продукте
- [ship-modules.md](../ship-modules.md) — Module 12 AI Assistant (минимальный MVP scope)
- [deploy-vercel-render.md](../deploy-vercel-render.md) — prod env для OpenRouter на Render

---

## Как использовать этот документ

1. Выбрать версию (например v2)
2. Новый чат: «Ship AI v2 — rewrite + selection» + ссылка на этот файл
3. После ship — обновить секцию «Сделано» и галочки DoD
4. Не смешивать версии в одной сессии (ship mode: один модуль = один чат)
