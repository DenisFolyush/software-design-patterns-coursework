export class HttpInputError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

export async function readJsonBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > 65536) throw new HttpInputError('request body exceeds 64 KiB', 413);
    chunks.push(buffer);
  }
  let input;
  try { input = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new HttpInputError('request body must be valid JSON'); }
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new HttpInputError('request body must be a JSON object');
  return input;
}
