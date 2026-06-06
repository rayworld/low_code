import { Request, Response, NextFunction } from 'express'
import Joi from 'joi'
import { AppError } from '../utils/AppError.js'

export function validate(schema: Joi.ObjectSchema) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    })

    if (error) {
      const messages = error.details.map((d) => d.message).join('; ')
      return next(new AppError(messages, 422))
    }

    req.body = value
    next()
  }
}
