export class Employee {
  constructor({ id, fullName, position, email, phone, departmentId }) {
    this.id = id;
    this.fullName = fullName;
    this.position = position;
    this.email = email;
    this.phone = phone;
    this.departmentId = departmentId;
    Object.freeze(this);
  }
}
