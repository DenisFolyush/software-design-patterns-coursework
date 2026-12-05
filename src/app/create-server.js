import { createServer } from 'node:http';
import { ExecuteOrderService } from '../personnel/execute-order-service.js';
import { OrderExecutionError } from '../personnel/order-execution-policy.js';
import { HttpInputError, readJsonBody } from '../shared/read-json-body.js';
import { handleTimeRead } from '../work-schedules/time-read-handler.js';
import { serveWeb } from '../web/static-handler.js';
import { AuthStore } from '../auth/auth-store.js';
import { UserService } from '../auth/user-service.js';
import { SessionService } from '../auth/session-service.js';
import { authorizeRequest } from '../auth/auth-http.js';
import { VacancyLifecycleService } from '../recruitment/vacancy-lifecycle-service.js';
import { ApplicationQueryService } from '../recruitment/application-query-service.js';
import { ApplicationWorkflowService } from '../recruitment/application-workflow-service.js';
import { handleRecruitment } from '../recruitment/recruitment-http-handler.js';
import { SqliteRepository } from '../persistence/sqlite-repository.js';
import { CabinetService, CabinetValidationError } from '../employee-cabinet/cabinet-service.js';
import { ContractError, ContractService } from '../contracts/contract-service.js';
import { PersonnelOrderError, PersonnelOrdersService } from '../personnel/orders-service.js';
import { HrReportsService } from '../reports/hr-reports-service.js';
import { handleReport } from '../reports/report-http-handler.js';
import { SubmitApplicationService } from '../applications/application/submit-application-service.js';
import { ApplicationValidationError } from '../applications/domain/application-errors.js';
import { InMemoryApplicationRepository } from '../applications/infrastructure/in-memory-application-repository.js';
import { CheckInService } from '../attendance/application/check-in-service.js';
import { CheckOutService } from '../attendance/application/check-out-service.js';
import {
  AttendanceRecordConflictError,
  AttendanceRecordNotFoundError,
  AttendanceRecordStateError,
  AttendanceValidationError
} from '../attendance/domain/attendance-errors.js';
import { InMemoryAttendanceRecordRepository } from '../attendance/infrastructure/in-memory-attendance-record-repository.js';
import { CreateDepartmentService } from '../departments/application/create-department-service.js';
import { ListDepartmentsService } from '../departments/application/list-departments-service.js';
import {
  DepartmentNotFoundError,
  DepartmentValidationError,
  DuplicateDepartmentNameError
} from '../departments/domain/department-errors.js';
import { InMemoryDepartmentRepository } from '../departments/infrastructure/in-memory-department-repository.js';
import { CreateEmployeeService } from '../employees/application/create-employee-service.js';
import { DeleteEmployeeService } from '../employees/application/delete-employee-service.js';
import { GetEmployeeService } from '../employees/application/get-employee-service.js';
import { ListEmployeesService } from '../employees/application/list-employees-service.js';
import { UpdateEmployeeService } from '../employees/application/update-employee-service.js';
import {
  DuplicateEmployeeEmailError,
  EmployeeEmailConflictError,
  EmployeeNotFoundError,
  EmployeeValidationError
} from '../employees/domain/employee-errors.js';
import { InMemoryEmployeeRepository } from '../employees/infrastructure/in-memory-employee-repository.js';
import { SubmitLeaveRequestService } from '../leave-requests/application/submit-leave-request-service.js';
import { DecideLeaveRequestService } from '../leave-requests/application/decide-leave-request-service.js';
import { ListLeaveRequestsService } from '../leave-requests/application/list-leave-requests-service.js';
import {
  LeaveRequestNotFoundError,
  LeaveRequestStateError,
  LeaveRequestValidationError
} from '../leave-requests/domain/leave-request-errors.js';
import { InMemoryLeaveRequestRepository } from '../leave-requests/infrastructure/in-memory-leave-request-repository.js';
import { CreateWorkScheduleService } from '../work-schedules/application/create-work-schedule-service.js';
import { WorkScheduleValidationError } from '../work-schedules/domain/work-schedule-errors.js';
import { InMemoryWorkScheduleRepository } from '../work-schedules/infrastructure/in-memory-work-schedule-repository.js';
import { CreateVacancyService } from '../vacancies/application/create-vacancy-service.js';
import { ListVacanciesService } from '../vacancies/application/list-vacancies-service.js';
import { VacancyNotFoundError, VacancyValidationError } from '../vacancies/domain/vacancy-errors.js';
import { InMemoryVacancyRepository } from '../vacancies/infrastructure/in-memory-vacancy-repository.js';

const HEALTH_RESPONSE = JSON.stringify({ status: 'ok' });

function sendJson(response, statusCode, body) {
  response.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8'
  });
  response.end(JSON.stringify(body));
}

function employeeFilter(request) {
  const params = new URL(request.url, 'http://localhost').searchParams;
  for (const [key, value] of params) {
    if (key !== 'employeeId' || !value.trim() || params.getAll(key).length !== 1) {
      throw new HttpInputError('only one nonempty employeeId filter is supported');
    }
  }
  return params.get('employeeId');
}

export function createDependencies(database, { authentication = false } = {}) {
  if (authentication && !database) throw new Error('Authentication requires SQLite');
  const repository = (table, Adapter) => database ? new SqliteRepository(database, table) : new Adapter();
  const departmentRepository = repository('departments', InMemoryDepartmentRepository);
  const applicationRepository = repository('applications', InMemoryApplicationRepository);
  const attendanceRecordRepository = repository('attendance', InMemoryAttendanceRecordRepository);
  const employeeRepository = repository('employees', InMemoryEmployeeRepository);
  const leaveRequestRepository = repository('leave_requests', InMemoryLeaveRequestRepository);
  const workScheduleRepository = repository('work_schedules', InMemoryWorkScheduleRepository);
  const vacancyRepository = repository('vacancies', InMemoryVacancyRepository);
  const contractService = new ContractService(employeeRepository, database ? new SqliteRepository(database, 'contracts') : undefined);
  const personnelOrdersService = new PersonnelOrdersService(employeeRepository, database ? new SqliteRepository(database, 'personnel_orders') : undefined);
  const hrReportsService = new HrReportsService({ employeeRepository, departmentRepository, contractService, leaveRequestRepository });
  const cabinetService = new CabinetService({ employeeRepository, departmentRepository, contractService, personnelOrdersService, leaveRequestRepository });

  return {
    authentication: authentication ? {
      users: new UserService(new AuthStore(database)),
      sessions: new SessionService(new AuthStore(database))
    } : undefined,
    createDepartmentService: new CreateDepartmentService(departmentRepository),
    createEmployeeService: new CreateEmployeeService(employeeRepository, departmentRepository),
    createWorkScheduleService: new CreateWorkScheduleService(workScheduleRepository, employeeRepository),
    checkInService: new CheckInService(attendanceRecordRepository, employeeRepository),
    submitApplicationService: new SubmitApplicationService(applicationRepository, vacancyRepository),
    checkOutService: new CheckOutService(attendanceRecordRepository),
    contractService,
    personnelOrdersService,
    executeOrderService: new ExecuteOrderService(database),
    hrReportsService,
    timeRepositories: { schedules: workScheduleRepository, attendance: attendanceRecordRepository },
    vacancyLifecycle: new VacancyLifecycleService(vacancyRepository),
    applicationQueries: new ApplicationQueryService(applicationRepository),
    applicationWorkflow: new ApplicationWorkflowService(applicationRepository, vacancyRepository),
    cabinetService,
    createVacancyService: new CreateVacancyService(vacancyRepository, departmentRepository),
    decideLeaveRequestService: new DecideLeaveRequestService(leaveRequestRepository),
    deleteEmployeeService: new DeleteEmployeeService(employeeRepository),
    getEmployeeService: new GetEmployeeService(employeeRepository),
    listDepartmentsService: new ListDepartmentsService(departmentRepository),
    listEmployeesService: new ListEmployeesService(employeeRepository),
    listLeaveRequestsService: new ListLeaveRequestsService(leaveRequestRepository),
    listVacanciesService: new ListVacanciesService(vacancyRepository),
    submitLeaveRequestService: new SubmitLeaveRequestService(leaveRequestRepository, employeeRepository),
    updateEmployeeService: new UpdateEmployeeService(employeeRepository, departmentRepository)
  };
}

export function createAppHandler(dependencies = createDependencies()) {
  const handler = async (request, response) => {
    if (serveWeb(request, response)) return;
    if (dependencies.authentication && await authorizeRequest(request, response, dependencies)) return;
    if (request.method === 'GET' && /^\/api\/v1\/(work-schedules|attendance-records)(\?|$)/.test(request.url) &&
      await handleTimeRead(request, response, dependencies.timeRepositories)) return;
    if (/^\/api\/v1\/(applications|vacancies)(\/|\?|$)/.test(request.url) &&
      await handleRecruitment(request, response, dependencies)) return;
    const cabinetUrl = new URL(request.url, 'http://localhost');
    const cabinetRoute = cabinetUrl.pathname.match(/^\/api\/v1\/employees\/([^/]+)\/(cabinet|salary)$/);
    if (request.method === 'GET' && cabinetRoute) {
      try {
        for (const [key] of cabinetUrl.searchParams) {
          if (key !== 'asOf' || cabinetUrl.searchParams.getAll(key).length !== 1) {
            throw new CabinetValidationError('only one asOf parameter is supported');
          }
        }
        const method = cabinetRoute[2] === 'cabinet' ? 'overview' : 'salary';
        sendJson(response, 200, await dependencies.cabinetService[method](cabinetRoute[1], cabinetUrl.searchParams.get('asOf') ?? undefined));
      } catch (error) {
        if (error instanceof EmployeeNotFoundError || error instanceof CabinetValidationError) {
          sendJson(response, error instanceof EmployeeNotFoundError ? 404 : 400, { error: error.message });
          return;
        }
        throw error;
      }
      return;
    }
    if (request.method === 'GET' && request.url === '/api/v1/health') {
      response.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      response.end(HEALTH_RESPONSE);
      return;
    }

    if (request.method === 'POST' && request.url === '/api/v1/departments') {
      try {
        const department = await dependencies.createDepartmentService.execute(await readJsonBody(request));
        sendJson(response, 201, department);
      } catch (error) {
        if (error instanceof DepartmentValidationError) {
          sendJson(response, 400, { error: error.message });
          return;
        }

        if (error instanceof DuplicateDepartmentNameError) {
          sendJson(response, 409, { error: error.message });
          return;
        }

        throw error;
      }

      return;
    }

    if (request.method === 'GET' && request.url === '/api/v1/departments') {
      sendJson(response, 200, await dependencies.listDepartmentsService.execute());
      return;
    }

    if (await handleReport(request, response, dependencies.hrReportsService)) return;

    if (request.method === 'POST' && request.url === '/api/v1/leave-requests') {
      try {
        const leaveRequest = await dependencies.submitLeaveRequestService.execute(await readJsonBody(request));
        sendJson(response, 201, leaveRequest);
      } catch (error) {
        if (error instanceof LeaveRequestValidationError || error instanceof EmployeeValidationError) {
          sendJson(response, 400, { error: error.message });
          return;
        }

        if (error instanceof EmployeeNotFoundError) {
          sendJson(response, 404, { error: error.message });
          return;
        }

        throw error;
      }

      return;
    }

    if (request.method === 'POST' && request.url === '/api/v1/work-schedules') {
      try {
        const workSchedule = await dependencies.createWorkScheduleService.execute(await readJsonBody(request));
        sendJson(response, 201, workSchedule);
      } catch (error) {
        if (error instanceof WorkScheduleValidationError || error instanceof EmployeeValidationError) {
          sendJson(response, 400, { error: error.message });
          return;
        }

        if (error instanceof EmployeeNotFoundError) {
          sendJson(response, 404, { error: error.message });
          return;
        }

        throw error;
      }

      return;
    }

    if (request.method === 'POST' && request.url === '/api/v1/vacancies') {
      try {
        const vacancy = await dependencies.createVacancyService.execute(await readJsonBody(request));
        sendJson(response, 201, vacancy);
      } catch (error) {
        if (error instanceof VacancyValidationError || error instanceof EmployeeValidationError) {
          sendJson(response, 400, { error: error.message });
          return;
        }

        if (error instanceof DepartmentNotFoundError) {
          sendJson(response, 400, { error: error.message });
          return;
        }

        throw error;
      }

      return;
    }

    if (request.method === 'POST' && request.url === '/api/v1/contracts') {
      try {
        sendJson(response, 201, await dependencies.contractService.create(await readJsonBody(request)));
      } catch (error) {
        if (error instanceof ContractError || error instanceof EmployeeValidationError) {
          sendJson(response, error.message === 'employee not found' ? 404 : 400, { error: error.message });
          return;
        }
        throw error;
      }
      return;
    }

    if (request.method === 'GET' && new URL(request.url, 'http://localhost').pathname === '/api/v1/contracts') {
      const employeeId = employeeFilter(request);
      sendJson(response, 200, await dependencies.contractService.list(employeeId));
      return;
    }

    if (request.method === 'POST' && request.url === '/api/v1/personnel-orders') {
      try { sendJson(response, 201, await dependencies.personnelOrdersService.create(await readJsonBody(request))); }
      catch (error) {
        if (error instanceof EmployeeNotFoundError) { sendJson(response, 404, { error: error.message }); return; }
        if (error instanceof PersonnelOrderError || error instanceof EmployeeValidationError) { sendJson(response, 400, { error: error.message }); return; }
        throw error;
      }
      return;
    }

    if (request.method === 'GET' && new URL(request.url, 'http://localhost').pathname === '/api/v1/personnel-orders') {
      const employeeId = employeeFilter(request);
      sendJson(response, 200, await dependencies.personnelOrdersService.list(employeeId)); return;
    }

    const orderExecution = new URL(request.url, 'http://localhost').pathname.match(/^\/api\/v1\/personnel-orders\/([^/]+)\/execute$/);
    if (request.method === 'POST' && orderExecution) {
      try {
        sendJson(response, 200, dependencies.executeOrderService.execute(orderExecution[1], request.authenticatedUser?.id ?? null));
      } catch (error) {
        if (!(error instanceof OrderExecutionError)) throw error;
        sendJson(response, error.status, { error: error.message });
      }
      return;
    }

    const employeeDocuments = request.url?.match(/^\/api\/v1\/employees\/([^/]+)\/documents$/)?.[1];
    if (request.method === 'GET' && employeeDocuments) {
      try { await dependencies.getEmployeeService.execute(employeeDocuments); }
      catch (error) { if (error instanceof EmployeeNotFoundError) { sendJson(response, 404, { error: error.message }); return; } throw error; }
      sendJson(response, 200, { contracts: await dependencies.contractService.list(employeeDocuments), orders: await dependencies.personnelOrdersService.list(employeeDocuments) }); return;
    }

    const contractTermination = request.url?.match(/^\/api\/v1\/contracts\/([^/]+)\/terminate$/);
    if (request.method === 'POST' && contractTermination) {
      try {
        const contract = await dependencies.contractService.terminate(
          contractTermination[1],
          (await readJsonBody(request)).terminationDate
        );
        sendJson(response, 200, contract);
      } catch (error) {
        if (error instanceof ContractError || error instanceof EmployeeValidationError) {
          const status = error.message === 'contract not found' ? 404 : error.message === 'contract is already terminated' ? 409 : 400;
          sendJson(response, status, { error: error.message });
          return;
        }
        throw error;
      }
      return;
    }

    const contractId = request.url?.match(/^\/api\/v1\/contracts\/([^/]+)$/)?.[1];
    if (request.method === 'GET' && contractId) {
      try { sendJson(response, 200, await dependencies.contractService.get(contractId)); }
      catch (error) { if (error instanceof ContractError) { sendJson(response, 404, { error: error.message }); return; } throw error; }
      return;
    }

    if (request.method === 'POST' && request.url === '/api/v1/applications') {
      try {
        const application = await dependencies.submitApplicationService.execute(await readJsonBody(request));
        sendJson(response, 201, application);
      } catch (error) {
        if (error instanceof ApplicationValidationError || error instanceof EmployeeValidationError) {
          sendJson(response, 400, { error: error.message });
          return;
        }

        if (error instanceof VacancyNotFoundError) {
          sendJson(response, 404, { error: error.message });
          return;
        }

        throw error;
      }

      return;
    }

    if (request.method === 'GET' && request.url === '/api/v1/vacancies') {
      sendJson(response, 200, await dependencies.listVacanciesService.execute());
      return;
    }

    if (request.method === 'POST' && request.url === '/api/v1/attendance-records/check-in') {
      try {
        const attendanceRecord = await dependencies.checkInService.execute(await readJsonBody(request));
        sendJson(response, 201, attendanceRecord);
      } catch (error) {
        if (error instanceof AttendanceValidationError || error instanceof EmployeeValidationError) {
          sendJson(response, 400, { error: error.message });
          return;
        }

        if (error instanceof EmployeeNotFoundError) {
          sendJson(response, 404, { error: error.message });
          return;
        }

        if (error instanceof AttendanceRecordConflictError) {
          sendJson(response, 409, { error: error.message });
          return;
        }

        throw error;
      }

      return;
    }

    const attendanceCheckOut = request.url?.match(/^\/api\/v1\/attendance-records\/([^/]+)\/check-out$/);

    if (request.method === 'POST' && attendanceCheckOut) {
      try {
        const { checkOutTime } = await readJsonBody(request);
        const attendanceRecord = await dependencies.checkOutService.execute(attendanceCheckOut[1], checkOutTime);
        sendJson(response, 200, attendanceRecord);
      } catch (error) {
        if (error instanceof AttendanceValidationError || error instanceof EmployeeValidationError) {
          sendJson(response, 400, { error: error.message });
          return;
        }

        if (error instanceof AttendanceRecordNotFoundError) {
          sendJson(response, 404, { error: error.message });
          return;
        }

        if (error instanceof AttendanceRecordStateError) {
          sendJson(response, 409, { error: error.message });
          return;
        }

        throw error;
      }

      return;
    }

    const requestUrl = new URL(request.url, 'http://localhost');

    if (request.method === 'GET' && requestUrl.pathname === '/api/v1/leave-requests') {
      try {
        const leaveRequests = await dependencies.listLeaveRequestsService.execute({
          employeeId: requestUrl.searchParams.get('employeeId'),
          status: requestUrl.searchParams.get('status')
        });
        sendJson(response, 200, leaveRequests);
      } catch (error) {
        if (error instanceof LeaveRequestValidationError) {
          sendJson(response, 400, { error: error.message });
          return;
        }

        throw error;
      }

      return;
    }

    const leaveRequestAction = requestUrl.pathname.match(
      /^\/api\/v1\/leave-requests\/([^/]+)\/(approve|reject)$/
    );

    if (request.method === 'POST' && leaveRequestAction) {
      try {
        const leaveRequest = await dependencies.decideLeaveRequestService.execute(
          leaveRequestAction[1],
          leaveRequestAction[2]
        );
        sendJson(response, 200, leaveRequest);
      } catch (error) {
        if (error instanceof LeaveRequestNotFoundError) {
          sendJson(response, 404, { error: error.message });
          return;
        }

        if (error instanceof LeaveRequestStateError) {
          sendJson(response, 409, { error: error.message });
          return;
        }

        throw error;
      }

      return;
    }

    if (request.method === 'POST' && request.url === '/api/v1/employees') {
      try {
        const employee = await dependencies.createEmployeeService.execute(await readJsonBody(request));
        sendJson(response, 201, employee);
      } catch (error) {
        if (error instanceof EmployeeValidationError) {
          sendJson(response, 400, { error: error.message });
          return;
        }

        if (error instanceof DepartmentNotFoundError) {
          sendJson(response, 400, { error: error.message });
          return;
        }

        if (error instanceof DuplicateEmployeeEmailError) {
          sendJson(response, 409, { error: error.message });
          return;
        }

        throw error;
      }

      return;
    }

    if (request.method === 'GET' && request.url === '/api/v1/employees') {
      sendJson(response, 200, await dependencies.listEmployeesService.execute());
      return;
    }

    const employeeId = request.url?.match(/^\/api\/v1\/employees\/([^/]+)$/)?.[1];

    if (request.method === 'GET' && employeeId) {
      try {
        sendJson(response, 200, await dependencies.getEmployeeService.execute(employeeId));
      } catch (error) {
        if (error instanceof EmployeeNotFoundError) {
          sendJson(response, 404, { error: error.message });
          return;
        }

        throw error;
      }

      return;
    }

    if (request.method === 'PUT' && employeeId) {
      try {
        const employee = await dependencies.updateEmployeeService.execute(
          employeeId,
          await readJsonBody(request)
        );
        sendJson(response, 200, employee);
      } catch (error) {
        if (error instanceof EmployeeValidationError) {
          sendJson(response, 400, { error: error.message });
          return;
        }

        if (error instanceof DepartmentNotFoundError) {
          sendJson(response, 400, { error: error.message });
          return;
        }

        if (error instanceof EmployeeNotFoundError) {
          sendJson(response, 404, { error: error.message });
          return;
        }

        if (error instanceof EmployeeEmailConflictError) {
          sendJson(response, 409, { error: error.message });
          return;
        }

        throw error;
      }

      return;
    }

    if (request.method === 'DELETE' && employeeId) {
      try {
        await dependencies.deleteEmployeeService.execute(employeeId);
        response.writeHead(204);
        response.end();
      } catch (error) {
        if (error instanceof EmployeeNotFoundError) {
          sendJson(response, 404, { error: error.message });
          return;
        }

        throw error;
      }

      return;
    }

    sendJson(response, 404, { error: 'Not found' });
  };
  return async (request, response) => {
    try { await handler(request, response); }
    catch (error) {
      if (!(error instanceof HttpInputError)) throw error;
      sendJson(response, error.status, { error: error.message });
    }
  };
}

export function createAppServer(dependencies) {
  const handler = createAppHandler(dependencies);
  return createServer((request, response) => {
    Promise.resolve(handler(request, response)).catch((error) => {
      if (response.headersSent) { response.destroy(); return; }
      const conflict = error.code === 'ERR_SQLITE_ERROR' && /constraint failed/i.test(error.message);
      sendJson(response, conflict ? 409 : 500, { error: conflict ? 'record conflicts with stored data' : 'internal server error' });
    });
  });
}
