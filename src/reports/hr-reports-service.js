export class HrReportsService {
  constructor({ employeeRepository, departmentRepository, contractService, leaveRequestRepository }) {
    this.employeeRepository = employeeRepository;
    this.departmentRepository = departmentRepository;
    this.contractService = contractService;
    this.leaveRequestRepository = leaveRequestRepository;
  }

  async employeesByDepartment() {
    const [employees, departments] = await Promise.all([this.employeeRepository.findAll(), this.departmentRepository.findAll()]);
    return departments.map((department) => ({ departmentId: department.id, departmentName: department.name, employeeCount: employees.filter((employee) => employee.departmentId === department.id).length }));
  }

  async salaryExpenses() {
    const contracts = await this.contractService.list();
    const activeContracts = contracts.filter((contract) => contract.status === 'active');
    return { activeContractCount: activeContracts.length, totalSalary: activeContracts.reduce((sum, contract) => sum + contract.salary, 0) };
  }

  async leaveAnalytics() {
    const requests = await this.leaveRequestRepository.findAll({});
    return ['pending', 'approved', 'rejected'].map((status) => ({ status, count: requests.filter((request) => request.status === status).length }));
  }
}
