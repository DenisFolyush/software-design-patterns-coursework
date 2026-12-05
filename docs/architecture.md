# Архітектура HRM

## Стиль і стек

Однопроцесний модульний моноліт: Node.js 22.13+, ESM, вбудовані HTTP, crypto та SQLite, браузерні HTML/CSS/JS без build-step. Тести використовують `node:test`. Це зменшує кількість залежностей для локального запуску, але вбудований SQLite API у Node 22 має experimental-статус.

```mermaid
flowchart TD
  Browser[Браузер: app / staff / employee] --> HTTP[Node HTTP server]
  HTTP --> Static[Allowlist статичних ресурсів]
  HTTP --> Auth[Сесія та роль / власник даних]
  Auth --> Routes[HTTP handlers]
  Routes --> Services[Application services / Facade / Reports]
  Services --> Domain[Сутності та правила переходів]
  Services --> Repositories[Repository adapters]
  Repositories --> DB[(SQLite)]
  Auth --> AuthStore[AuthStore]
  AuthStore --> DB
```

`src/app/server.js` — production entry point, який відкриває БД, запускає міграції та складає залежності з увімкненою авторизацією. `createAppServer` обробляє Promise-помилки та повертає загальні 500/409 без витоку SQL. `createAppHandler` маршрутизує запити; спеціалізовані auth/recruitment/report/time handlers зменшують кількість логіки в одному файлі.

## Межі модулів

Модулі employees/departments/leave-requests/attendance/work-schedules/vacancies/applications переважно мають domain, application та infrastructure. Вони перевіряють input, завантажують зв’язані сутності, застосовують правила й зберігають результат через репозиторії. ContractService та PersonnelOrdersService ще поєднують validation і application logic в одному класі; архітектура не є повністю uniform чи строгим Clean Architecture.

`src/recruitment` координує вакансії та кандидатури. `src/employee-cabinet` збирає read-view працівника. `src/reports` підраховує проєкції без зміни записів. `src/auth` відокремлює password hashing, account/session services та HTTP-політику. Це застосування information expert і розподілу відповідальностей, але browser `staff.js` та composition handler залишаються великими точками зв’язності.

## Зберігання та транзакції

Виняток для загального обмеження read/validate/save — ExecuteOrderService: він читає, перевіряє та змінює працівника/контракти/наказ синхронно в одній SQLite write-транзакції. Відмови відкочують усі зміни. Це не поширює transaction guarantee автоматично на інші команди.

Міграції атомарні й версіоновані. HR-сутності зберігаються як JSON із generated columns для FK/UNIQUE, облікові записи й сесії — у звичайних колонках. Репозиторій використовує prepared statements для значень і allowlist для імен таблиць. Окремий save атомарний у SQLite; бізнес-послідовності read/validate/save не мають загального transaction/version lock. Кілька одночасних рішень можуть змагатися; це відоме обмеження, а не гарантія серіалізації.

## HTTP та доступ

API має версію `/api/v1`, JSON-відповіді та стандартні коди помилок. Approve/reject/check-out представлені command-subresources через POST. Публічні health/vacancy listing/candidate submission доступні без токена. Інші production-запити проходять bearer authentication і ролі admin/hr/employee. Браузерна навігація лише приховує недоступні функції; сервер повторно перевіряє права. Тестове складання без auth не повинно бути deployment entry point.

## Межі перевірок

Unit/API тести перевіряють правила, HTTP listener тести — маршрути/static/auth, SQLite тести — FK/UNIQUE/міграції/reopen. Вони не доводять browser layout чи E2E-роботу UI. Деталі запуску, безпеки й ручної демонстрації — у [Runbook](demo-runbook.md).
