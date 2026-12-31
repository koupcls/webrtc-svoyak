# Игровая логика

Слои: `domain` (участники, команды, очки) → `stages` (правила этапов) → `session` (машина состояний) → `host` / `client` → `infra` (Trystero, IndexedDB).
Фасады для UI: `stores/host.ts` (админ) и `stores/client.ts` (игрок и экран).

## Админ

```ts
const hostStore = useHostStore()
await appStore.createRoom()                 // ссылка для QR: appStore.inviteLink
await hostStore.open(assetSource)           // assetSource: { get(src): Promise<Blob> }
const host = hostStore.host()

host.execute((s) => s.loadConfig(json))     // разобранный объект, см. config.example.json
host.execute((s) => s.addOfflinePlayer('Боб'))
host.execute((s) => s.movePlayer(playerId, teamId))
host.execute((s) => s.confirm())            // начинается отправка файлов на экран
host.startGame()                            // отсчёт -> приветствие

host.command({ type: 'continue' })          // приветствие, перерыв, финал
host.command({ type: 'select', questionId: '0:0' })
host.command({ type: 'word.add', roundId: 0, text: 'эму' }, offlinePlayerId)
host.execute((s) => s.setAward(playerId, 50))
host.execute((s) => s.confirmAwards())      // очки записаны -> перерыв
```

Команды этапов: `stages/svoyak/state.ts` и `stages/associations/command.ts`.

## Игрок и экран

Вызывать `useClientStore().open()` сразу после входа в комнату, чтобы не пропустить файлы.
Дальше: `client.state`, `client.stageView`, `client.deadline`, `client.assets`, `client.buzz()`, `client.addWord()`.

## Новый этап

Реализовать `Stage` из `stages/contract.ts` и добавить плагин в `defaultRegistry()`. Поле плагина `settings` описывает настройки игры, форма в админке строится по нему сама.

## Правила по умолчанию

- Команды меняются до игрового этапа и на приветствии/перерыве, не во время игры и подсчёта.
- После перезагрузки страницы админа нужно заново передать `assetSource` в `hostStore.restore()`.

## Архив игры

`config.json` (или `pack.json`) и рядом файлы по путям из него, например `media/cat.png`. Подходит и один `.json` без архива.

## Художник

Раунд: `{ "theme": "…", "difficulty": "easy|medium|hard", "words": ["…"] }`. Очки личные: угадавшие делят базу поровну, художник получает долю базы, равную доле угадавших. Дробная часть отбрасывается.
