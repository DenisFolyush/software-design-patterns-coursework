import { createAppServer, createDependencies } from './create-server.js';
import { openDatabase } from '../persistence/database.js';

const port = Number.parseInt(process.env.PORT ?? '3000', 10);
const database = openDatabase(process.env.HRMS_DATABASE_PATH ?? 'hrms.sqlite');
const server = createAppServer(createDependencies(database, { authentication: true }));

server.once('close', () => database.close());
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close());
}
server.once('error', (error) => {
  console.error(error.message);
  database.close();
  process.exitCode = 1;
});

server.listen(port, () => {
  console.log(`HRMS API listening on port ${port}`);
});
