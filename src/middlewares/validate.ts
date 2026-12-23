import type { Request, Response, NextFunction } from 'express';
import { ZodError, type ZodTypeAny } from 'zod';
import { BadRequestError } from '../types/errors';

interface ValidationSchemas {
  body?: ZodTypeAny;
  params?: ZodTypeAny;
  query?: ZodTypeAny;
}

function formatZodError(error: ZodError): Array<{ path: string; message: string }> {
  return error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }));
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (schemas.params) {
        const parsedParams = schemas.params.parse(req.params);
        req.params = parsedParams as Request['params'];
      }
      if (schemas.query) {
        const parsedQuery = schemas.query.parse(req.query);
        // Express 5 exposes req.query as a getter; store validated values on res.locals.
        _res.locals.validatedQuery = parsedQuery;
      }
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(new BadRequestError('Validation failed', formatZodError(error)));
        return;
      }
      next(error);
    }
  };
}
