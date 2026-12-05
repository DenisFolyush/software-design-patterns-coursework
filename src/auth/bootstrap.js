import { openDatabase } from '../persistence/database.js';
import { AuthStore } from './auth-store.js';
import { UserService } from './user-service.js';

const database = openDatabase(process.env.HRMS_DATABASE_PATH ?? 'hrms.sqlite');
try {
  const user = await new UserService(new AuthStore(database)).create({
    email: process.env.HRMS_ADMIN_EMAIL, password: process.env.HRMS_ADMIN_PASSWORD, role: 'admin'
  }, true);
  console.log(`Administrator created: ${user.email}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally { database.close(); }
