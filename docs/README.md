# Документація HRM

Проєкт для варіанта 6: облік персоналу, кадрові процеси, робочий час і звіти.

## Проєктування

- [Вимоги та межі](requirements.md): відповідність методичці й реалізованим функціям.
- [Use Case сценарії](use-cases.md) та [UML-джерело PlantUML](diagrams/use-cases.puml).
- [UML класів](class-model.md): сутності, records, сервіси й залежності.
- [Архітектура](architecture.md): модулі, складання, storage та обмеження.
- [GoF-патерни](design-patterns.md): State і Facade з посиланнями на код.

## Запуск і API

- [Виконання кадрових наказів](personnel-orders-api.md).

- [Валідація та CI](validation.md).

- [Демонстрація курсового](demo-runbook.md).
- [База даних і backup](database.md).
- [Авторизація](authentication.md).
- [Вебінтерфейс](web-interface.md).
- [Кабінет працівника](employee-cabinet-api.md).
- [Рекрутинг](recruitment-api.md).
- [Робочий час](working-time-api.md).
- [Звіти](reports-api.md).

Деякі ранні API-документи описують початкове memory-зберігання. Для production entry point чинними є SQLite-конфігурація та авторизація з database.md/authentication.md. Усі діаграми описують реалізований код; future-функції не позначені як готові.
