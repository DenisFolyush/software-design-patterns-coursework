export class RecruitmentError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
