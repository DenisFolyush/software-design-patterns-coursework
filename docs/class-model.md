# UML-модель класів і даних

Діаграми відображають код поточної версії. Контракти, накази, користувачі та сесії позначені як records: у коді це об’єкти/рядки SQLite, а не окремі JS-класи. Зв’язки вказують посилання за ID. Для readability поля вказані без типів із бібліотек Node.

```mermaid
classDiagram
  class Employee {
    id
    fullName
    position
    email
    phone
    departmentId
    employmentStatus
    employmentEffectiveDate
  }
  class Department {
    id
    name
  }
  class LeaveRequest {
    id
    employeeId
    leaveType
    startDate
    endDate
    status
  }
  class WorkSchedule {
    id
    employeeId
    workDays
    startTime
    endTime
  }
  class AttendanceRecord {
    id
    employeeId
    workDate
    checkInTime
    checkOutTime
  }
  class Vacancy {
    id
    departmentId
    title
    description
    status
  }
  class Application {
    id
    vacancyId
    fullName
    email
    status
  }
  class Contract {
    <<record>>
    id
    employeeId
    startDate
    endDate
    salary
    status
  }
  class PersonnelOrder {
    <<record>>
    id
    employeeId
    type
    effectiveDate
    details
    status
    contractId
    departmentId
    position
    execution
  }
  class User {
    <<record>>
    id
    email
    password_hash
    role
    employee_id
  }
  class Session {
    <<record>>
    token_hash
    user_id
    expires_at
  }
  Department "1" <-- "0..*" Employee : departmentId
  Department "1" <-- "0..*" Vacancy : departmentId
  Vacancy "1" <-- "0..*" Application : vacancyId
  Employee "1" <-- "0..*" Contract : employeeId
  Employee "1" <-- "0..*" PersonnelOrder : employeeId
  Employee "1" <-- "0..*" LeaveRequest : employeeId
  Employee "1" <-- "0..*" WorkSchedule : employeeId
  Employee "1" <-- "0..*" AttendanceRecord : employeeId
  Employee "0..1" <-- "0..1" User : employee_id
  User "1" <-- "0..*" Session : user_id
```

Поле `history` кандидатури додає ApplicationWorkflowService після переходу; воно не оголошене в конструкторі Application. Нові записи без history сумісні з цим процесом. Не слід моделювати статуси як окремі таблиці: вони зберігаються всередині JSON запису. Статуси користувачів/сесій не зберігаються як JSON — це окремі колонки migration 2.

## Основні сервіси

```mermaid
classDiagram
  class CreateEmployeeService {
    execute(input)
  }
  class UpdateEmployeeService {
    execute(id, input)
  }
  class CabinetService {
    overview(id, asOf)
    salary(id, asOf)
  }
  class ContractService {
    create(input)
    list(employeeId)
    get(id)
    terminate(id, date)
  }
  class PersonnelOrdersService {
    create(input)
    list(employeeId)
  }
  class DecideLeaveRequestService {
    execute(id, decision)
  }
  class ApplicationWorkflowService {
    execute(id, input)
  }
  class HrReportsService {
    employeesByDepartment(filters)
    salaryExpenses(filters)
    leaveAnalytics(filters)
  }
  class SqliteRepository {
    save(record)
    findById(id)
    findAll(filters)
    deleteById(id)
  }
  class DocumentRepository {
    save(record)
    findById(id)
    findAll(filters)
  }
  CreateEmployeeService ..> SqliteRepository : injected
  UpdateEmployeeService ..> SqliteRepository : injected
  ContractService ..> SqliteRepository : production
  ContractService ..> DocumentRepository : memory default
  PersonnelOrdersService ..> SqliteRepository : production
  CabinetService --> ContractService
  CabinetService --> PersonnelOrdersService
  CabinetService ..> SqliteRepository : directory and leave
  HrReportsService --> ContractService
  HrReportsService ..> SqliteRepository
  DecideLeaveRequestService ..> SqliteRepository
  ApplicationWorkflowService ..> SqliteRepository
```

Ін’єкції виконуються у `createDependencies` без формальних JS-інтерфейсів. Memory-репозиторії реалізують потрібні методи структурно. Діаграма показує залежності продукційного складання; unit-тести можуть передавати інші адаптери. AuthStore є окремим SQLite-адаптером, який використовують UserService та SessionService; він не наслідує SqliteRepository.
