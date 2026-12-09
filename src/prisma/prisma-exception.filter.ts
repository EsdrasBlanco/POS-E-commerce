import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ConflictException,
  ExceptionFilter,
  HttpException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import type { Response } from 'express';
import { Prisma } from '../generated/prisma/client.js';

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    let httpException: HttpException;

    switch (exception.code) {
      case 'P2002':
        httpException = new ConflictException(
          'A record with these unique fields already exists',
        );
        break;
      case 'P2025':
        httpException = new NotFoundException('Record not found');
        break;
      case 'P2003':
        httpException = new BadRequestException(
          'Invalid reference or record has active related records',
        );
        break;
      default:
        httpException = new InternalServerErrorException(
          'Unexpected database operation error',
        );
        break;
    }

    response
      .status(httpException.getStatus())
      .json(httpException.getResponse());
  }
}
