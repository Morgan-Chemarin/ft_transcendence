import { Request, Response, NextFunction } from 'express';
import { randomBytes } from 'crypto';
import { requestStorage } from '../context/request.context';

export function requestIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  // generates id
  const id = `req_${randomBytes(4).toString('hex')}`;
  // req.requestId = id
  req['requestId'] = id;
  // Store it in HTTP header for front (Network)
  res.setHeader('x-request-id', id);

  // Keep requestId in AsyncLocalStorage
  requestStorage.run({ requestId: id }, () => {
    next();
  });
}
