import { overlapDays, reportFilters } from './report-filters.js';

export class HrReportsService {
  constructor({ employeeRepository, departmentRepository, contractService, leaveRequestRepository }) {
    this.employeeRepository = employeeRepository;
    this.departmentRepository = departmentRepository;
    this.contractService = contractService;
    this.leaveRequestRepository = leaveRequestRepository;
  }

  async employeesByDepartment(input) {
    const filters = reportFilters(input);
    const [employees, departments] = await Promise.all([this.employeeRepository.findAll(), this.departmentRepository.findAll()]);
    const counts = new Map();
    for (const employee of employees) counts.set(employee.departmentId, (counts.get(employee.departmentId) ?? 0) + 1);
    return departments.filter((department) => !filters.departmentId || department.id === filters.departmentId)
      .map((department) => ({ departmentId: department.id, departmentName: department.name, employeeCount: counts.get(department.id) ?? 0 }));
  }

  async salaryExpenses(input) {
    const filters = reportFilters(input);
    const contracts = await this.contractService.list();
    const employees = await this.employeeRepository.findAll();
    const ids = new Set(employees.filter((employee) => !filters.departmentId || employee.departmentId === filters.departmentId).map((employee) => employee.id));
    const activeContracts = contracts.filter((contract) => ids.has(contract.employeeId) && contract.status === 'active' && overlapDays(contract.startDate, contract.endDate, filters) > 0);
    return { activeContractCount: activeContracts.length, totalSalary: activeContracts.reduce((sum, contract) => sum + contract.salary, 0) };
  }

  async leaveAnalytics(input) {
    const filters = reportFilters(input);
    const requests = await this.leaveRequestRepository.findAll({});
    const employees = await this.employeeRepository.findAll();
    const ids = new Set(employees.filter((employee) => !filters.departmentId || employee.departmentId === filters.departmentId).map((employee) => employee.id));
    const selected = requests.filter((request) => ids.has(request.employeeId) && overlapDays(request.startDate, request.endDate, filters) > 0);
    return ['vacation', 'sick-leave', 'business-trip'].flatMap((leaveType) =>
      ['pending', 'approved', 'rejected'].map((status) => {
        const matches = selected.filter((request) => request.status === status && request.leaveType === leaveType);
        return { leaveType, status, count: matches.length, calendarDays: matches.reduce((sum, request) => sum + overlapDays(request.startDate, request.endDate, filters), 0) };
      }));
  }
}
