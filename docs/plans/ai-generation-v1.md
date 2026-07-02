# AI Generation v1 — OpenRouter + UI форма

Source of truth для первой итерации AI в PostPilot.

## Цель

Минимальный рабочий flow: промпт в редакторе поста → `POST /api/ai/generate` → OpenRouter → preview → confirm → вставка в пост.

## Scope v1

- Один endpoint `POST /api/ai/generate`
- Mode: `generate` only
- Без streaming, БД, voice profile, research, selection
- UI только в редакторе поста (Create / Edit)
- Quick-кнопки (Сократить, Другой стиль) — не входят

## Архитектура

```
Editor → POST /api/ai/generate → AiService → OpenRouter chat/completions → { text }
```

Auth: cookie session (global AuthGuard).

## API

### Request

```json
{
  "prompt": "string, 1–2000 chars",
  "includePostContext": true,
  "context": "optional post body from client",
  "language": "ru | en",
  "lengthMode": "with_media | without_media"
}
```

**Context gating (server):** если `includePostContext === false` или `context` пустой после trim → в LLM контекст не передаётся.

### Response

```json
{ "text": "generated post text" }
```

### Errors

| Code | When |
|------|------|
| 400 | Validation |
| 401 | Not authenticated |
| 502 | OpenRouter error |
| 503 | `OPENROUTER_API_KEY` not configured |

## OpenRouter

- URL: `https://openrouter.ai/api/v1/chat/completions`
- Env (in `api/.env`):

```env
OPENROUTER_API_KEY=sk-or-v1-...
OPENROUTER_MODEL=openai/gpt-4o-mini
OPENROUTER_HTTP_REFERER=http://localhost:5173
OPENROUTER_APP_TITLE=PostPilot
```

Key: https://openrouter.ai/keys

## System prompt

Dynamic template:

- Language: Russian / English
- Max chars: `with_media` → 1024, `without_media` → 4096 (Telegram limits, aligned with editor)
- Short paragraphs, no filler, no emoji unless asked

User message: `prompt` + optional block `Current post draft:\n{context}`.

## UI — AI panel in post editor

### Controls

| Control | Behavior |
|---------|----------|
| **Язык** | Select: ru (default) / en |
| **Длина** | Auto from `hasMedia`; manual override; labels «С медиа (до 1024)» / «Без медиа (до 4096)» |
| **Учитывать текст поста** | Checkbox; disabled if body empty; default on when body non-empty |

### Result actions (confirm flow)

1. **Preview** — result in accent panel (not yet in post)
2. **Заменить пост** → pending → **Подтвердить замену** / Отмена
3. **Вставить** → pending → **Подтвердить вставку** / Отмена (append `\n\n`)
4. **Undo** — restore `bodySnapshot` for ~30s after apply

Selection / replace selection — **not in v1**.

## Files

| Layer | Path |
|-------|------|
| Backend | `api/src/ai/*` |
| Client API | `client/src/store/api/ai-api.ts` |
| UI | `client/src/components/post/AiPostAssistantPanel.tsx` |
| Editors | `CreatePostDashboardPage`, `EditPostDashboardPage` |

## DoD

1. Authenticated `POST /api/ai/generate` returns OpenRouter text
2. Context checkbox + empty body → no context in LLM
3. Language select affects output language
4. Length auto from media + manual override
5. Replace requires confirm; Undo works
6. Insert appends after confirm
7. Mock removed from editors

## Out of scope (v2+)

- Streaming SSE
- Voice profile / style examples
- Research / fact sheet
- Rate limits in DB
- Quick rewrite actions
- Selection-based replace
