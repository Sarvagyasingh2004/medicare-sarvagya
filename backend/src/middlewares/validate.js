// Validates req.body / req.query / req.params against a Zod schema.
// Bad input -> 400 with a list of field errors the frontend can show inline.
//
// Usage:
//   const registerSchema = { body: z.object({ email: z.email(), password: z.string().min(6) }) };
//   router.post('/register', validate(registerSchema), controller.register);
//
// After validation, the cleaned values (trimmed, converted to numbers, defaults
// applied) are available on req.validated.body / .query / .params.
import { AppError } from '../utils/AppError.js';

export function validate(schemas) {
  return (req, _res, next) => {
    const errors = [];
    req.validated = {};

    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;

      const result = schemas[part].safeParse(req[part] ?? {});
      if (result.success) {
        req.validated[part] = result.data;
      } else {
        for (const issue of result.error.issues) {
          errors.push({
            field: issue.path.join('.') || part,
            message: issue.message,
          });
        }
      }
    }

    if (errors.length) {
      throw AppError.badRequest('Validation failed', errors);
    }
    next();
  };
}
