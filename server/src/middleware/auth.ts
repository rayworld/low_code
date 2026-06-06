import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import config from '../config/index.js'
import { AppError } from '../utils/AppError.js'

export interface JwtPayload {
  id: number
  username: string
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload
    }
  }
}

export function generateToken(user: { id: number; username: string }): string {
  const expiresIn = config.jwt.expiresIn
  return jwt.sign({ id: user.id, username: user.username }, config.jwt.secret, {
    expiresIn,
  } as jwt.SignOptions)
}

export function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const header = req.headers.authorization

  if (!header || !header.startsWith('Bearer ')) {
    return next(new AppError('Authentication required', 401))
  }

  const token = header.slice(7)

  try {
    const decoded = jwt.verify(token, config.jwt.secret) as JwtPayload
    req.user = decoded
    next()
  } catch {
    next(new AppError('Invalid or expired token', 401))
  }
}
