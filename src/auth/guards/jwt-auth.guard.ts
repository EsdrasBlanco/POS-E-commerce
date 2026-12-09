import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Role } from '../../generated/prisma/enums.js';

export interface JwtPayload {
  sub: number;
  email: string;
  role: Role;
}

export interface AuthenticatedUser {
  id: number;
  name: string;
  email: string;
  role: Role;
}

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
