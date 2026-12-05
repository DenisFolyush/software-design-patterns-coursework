# Шаблони проєктування

GoF-патерни застосовані до конкретних проблем: зміни поведінки заявки залежно від стану та спрощення читання даних кабінету. Repository, dependency injection і фабричні функції корисні для архітектури, проте самі по собі не є підтвердженням GoF Factory Method чи Abstract Factory.

## State — рішення щодо заявки

Код: [change-leave-request-status.js](../src/leave-requests/domain/change-leave-request-status.js), [DecideLeaveRequestService](../src/leave-requests/application/decide-leave-request-service.js).

Проблема: pending-заявка допускає рішення HR, а approved/rejected мають відхиляти подальші зміни. Поведінка відрізняється, хоча виклик той самий — `transition`.

Учасники:

- `PendingLeaveRequestStatus` дозволяє approve/reject і повертає новий LeaveRequest.
- `FinalLeaveRequestStatus` відхиляє будь-яку зміну через LeaveRequestStateError.
- `statusFor` вибирає об’єкт стану за поточним persisted status.
- `changeLeaveRequestStatus` делегує transition вибраному об’єкту.
- DecideLeaveRequestService завантажує заявку, викликає доменну операцію та зберігає результат.

```mermaid
sequenceDiagram
  participant HR
  participant Service as DecideLeaveRequestService
  participant Repo as Repository
  participant Context as changeLeaveRequestStatus
  participant State as Pending / Final status
  HR->>Service: execute(id, decision)
  Service->>Repo: findById(id)
  Repo-->>Service: LeaveRequest
  Service->>Context: request, decision
  Context->>State: transition(request, decision)
  alt pending
    State-->>Context: new LeaveRequest
    Context-->>Service: approved / rejected
    Service->>Repo: save(updated)
  else final
    State-->>Service: LeaveRequestStateError
  end
```

Це полегшена реалізація State: окремого mutable Context-класу немає, стан обирається на кожну доменну операцію, а persisted record залишається незмінним. Перевага — HTTP і сервіс не дублюють правила переходу. Недолік — для двох варіантів поведінки простий conditional був би коротшим; додавання станів потребуватиме зміни selector. Код також трактує невідомі persisted statuses як final, тому це не загальний workflow engine.

Поведінку перевіряє `leave-requests.test.js`: рішення для pending, блокування повторного рішення, 404 для відсутньої заявки. Recruitment використовує таблицю дозволених переходів у ApplicationWorkflowService; це окрема policy, її не варто називати ще одним класовим State-патерном.

## Facade — кабінет працівника

Код: [CabinetService](../src/employee-cabinet/cabinet-service.js).

Проблема: екран кабінету потребує профіль, відділ, контракти, накази, заявки та зарплатний read-view. Якби browser сам збирав кожну залежність, він дублював би маршрути й правила фільтрації.

Facade — CabinetService з операцією `overview`. Підсистеми — employee/department repositories, ContractService, PersonnelOrdersService і leave repository. Client — HTTP cabinet route та браузер employee screen. Facade перевіряє існування працівника, координує читання та повертає один узгоджений за форматом результат; права доступу перевіряє попередній auth handler.

```mermaid
flowchart LR
  Client[Employee screen] --> Facade[CabinetService.overview]
  Facade --> Employee[Employee / Department repositories]
  Facade --> Contracts[ContractService]
  Facade --> Orders[PersonnelOrdersService]
  Facade --> Leave[Leave repository]
```

Перевага — простіший контракт читання й відсутність окремої копії даних кабінету. Недолік — facade залежить від кількох модулів, читає salary/employee повторно і не забезпечує snapshot isolation для паралельних читань. `employee-cabinet.test.js` перевіряє відсутність чужих документів, дати зарплати, пусті дані та 404.

## Як вони працюють разом

HR змінює статус заявки через State-поведінку; репозиторій зберігає фінальний запис. Працівник читає цей запис через Facade кабінету. Патерни вирішують різні задачі й не потребують прямої залежності один від одного. Auth/ownership працює перед обома потоками.

## Інші архітектурні прийоми

Repository дає сервіcам однакові методи для memory/SQLite; composition root ін’єктує адаптери. Це підтримує dependency inversion на рівні структурного контракту, без формальних інтерфейсів JS. Immutable records зменшують випадкові зміни domain data, але Object.freeze є shallow; вкладені масиви не стають автоматично незмінними. Функції createEmployee/createVacancy централізують валідацію, але не є GoF Factory Method, бо тут немає ієрархії creator subclasses. Singleton не вводився: з’єднання БД передається явно.
