// src/auth/auth.service.ts
import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from 'src/prisma/prisma.service';
import * as bcrypt from 'bcrypt';

import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ChangePasswordDto } from './dto/change-password.dto';

import { JwtPayload, Tokens } from './interfaces/jwt-payload.interface';

interface ApiResponse<T = any> {
  status: number;
  message: string;
  data?: T;
}

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) { }

  private readonly bcryptRounds = 10;

  private readonly ACCESS_EXPIRES =
    (process.env.JWT_EXPIRES_IN || '15m') as any;

  private readonly REFRESH_EXPIRES =
    (process.env.JWT_REFRESH_EXPIRES_IN || '7d') as any;

  private readonly ACCESS_SECRET =
    process.env.JWT_SECRET || 'your-secret-key';

  private readonly REFRESH_SECRET =
    process.env.JWT_REFRESH_SECRET || 'your-refresh-secret';

  private readonly RESET_SECRET =
    process.env.JWT_RESET_SECRET || 'your-reset-secret';

  // -------------------------------------------------------------------------
  // LOGIN
  // -------------------------------------------------------------------------
  async login(dto: LoginDto): Promise<ApiResponse<Tokens>> {
    try {
      const user = await this.prisma.user.findUnique({
        where: {
          email: dto.email,
          deletedAt: null,
          isActive: true,
        },
        include: {
          role: { select: { id: true, name: true } },
        },
      });

      if (!user) throw new UnauthorizedException('Invalid credentials');

      const isValidPassword = await bcrypt.compare(dto.password, user.password);
      if (!isValidPassword)
        throw new UnauthorizedException('Invalid credentials');

      const tokens = await this.generateTokens(user);

      await this.prisma.user.update({
        where: { id: user.id },
        data: { last_login: new Date() },
      });

      await this.createSession(user.id, tokens.refreshToken);

      return {
        status: 200,
        message: 'Login successful',
        data: tokens,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException)
        return { status: 401, message: error.message };

      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  // -------------------------------------------------------------------------
  // LOGOUT
  // -------------------------------------------------------------------------
  async logout(
    userId: number,
    refreshToken: string,
  ): Promise<{ status: number; message: string }> {
    try {
      await this.prisma.session.deleteMany({
        where: { userId, token: refreshToken },
      });

      await this.prisma.user.update({
        where: { id: userId },
        data: { refresh_token: null, refresh_token_expiry: null },
      });

      return { status: 200, message: 'Logout successful' };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  // -------------------------------------------------------------------------
  // REFRESH TOKENS
  // -------------------------------------------------------------------------
  async refreshTokens(dto: RefreshTokenDto): Promise<ApiResponse<Tokens>> {
    try {
      let payload: JwtPayload;

      try {
        payload = this.jwtService.verify(dto.refreshToken, {
          secret: this.REFRESH_SECRET,
        });
      } catch {
        throw new UnauthorizedException('Invalid or expired refresh token');
      }

      const session = await this.prisma.session.findFirst({
        where: {
          userId: payload.sub,
          token: dto.refreshToken,
          expiresAt: { gt: new Date() },
          user: {
            deletedAt: null,
            isActive: true,
          },
        },
        include: {
          user: {
            select: { id: true, email: true, roleId: true },
          },
        },
      });


      if (!session || !session.user)
        throw new UnauthorizedException('Session not found or expired');

      const tokens = await this.generateTokens(session.user);

      await this.prisma.session.update({
        where: { id: session.id },
        data: {
          token: tokens.refreshToken,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      });

      return {
        status: 200,
        message: 'Tokens refreshed successfully',
        data: tokens,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException)
        return { status: 401, message: error.message };

      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  // -------------------------------------------------------------------------
  // RESET PASSWORD
  // -------------------------------------------------------------------------
  async resetPassword(
    dto: ResetPasswordDto,
  ): Promise<{ status: number; message: string }> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { email: dto.email, deletedAt: null, isActive: true },
      });

      if (!user) {
        return {
          status: 200,
          message: 'If your email exists, you will receive a reset link',
        };
      }

      const resetToken = this.jwtService.sign(
        { sub: user.id, email: user.email, type: 'reset' },
        { secret: this.RESET_SECRET, expiresIn: '1h' },
      );

      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          refresh_token: resetToken,
          refresh_token_expiry: new Date(Date.now() + 60 * 60 * 1000),
        },
      });

      return {
        status: 200,
        message: 'Password reset instructions sent to your email',
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  // -------------------------------------------------------------------------
  // CHANGE PASSWORD
  // -------------------------------------------------------------------------
  async changePassword(
    userId: number,
    dto: ChangePasswordDto,
  ): Promise<{ status: number; message: string }> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId, deletedAt: null, isActive: true },
      });

      if (!user) throw new UnauthorizedException('User not found');

      const validCurrent = await bcrypt.compare(
        dto.currentPassword,
        user.password,
      );

      if (!validCurrent)
        throw new BadRequestException('Current password is incorrect');

      const hashed = await bcrypt.hash(dto.newPassword, this.bcryptRounds);

      await this.prisma.user.update({
        where: { id: userId },
        data: {
          password: hashed,
          refresh_token: null,
          refresh_token_expiry: null,
        },
      });

      await this.prisma.session.deleteMany({ where: { userId } });

      return { status: 200, message: 'Password changed successfully' };
    } catch (error) {
      if (
        error instanceof UnauthorizedException ||
        error instanceof BadRequestException
      )
        return { status: 400, message: error.message };

      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  // -------------------------------------------------------------------------
  // VALIDATE USER (STRATEGY)
  // -------------------------------------------------------------------------
  async validateUser(email: string, password: string): Promise<any> {
    const user = await this.prisma.user.findUnique({
      where: { email, deletedAt: null, isActive: true },
      select: {
        id: true,
        email: true,
        password: true,
        firstname: true,
        lastname: true,
        roleId: true,
      },
    });

    if (user && (await bcrypt.compare(password, user.password))) {
      const { password: _, ...rest } = user;
      return rest;
    }

    return null;
  }

  // -------------------------------------------------------------------------
  // TOKEN GENERATION
  // -------------------------------------------------------------------------
  private async generateTokens(user: any): Promise<Tokens> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      roleId: user.roleId,
    };

    const accessToken = this.jwtService.sign(payload, {
      secret: this.ACCESS_SECRET,
      expiresIn: this.ACCESS_EXPIRES,
    });

    const refreshToken = this.jwtService.sign(payload, {
      secret: this.REFRESH_SECRET,
      expiresIn: this.REFRESH_EXPIRES,
    });

    return { accessToken, refreshToken };
  }

  // -------------------------------------------------------------------------
  // SESSION CREATION
  // -------------------------------------------------------------------------
  private async createSession(userId: number, refreshToken: string) {
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        refresh_token: refreshToken,
        refresh_token_expiry: expires,
      },
    });

    await this.prisma.session.create({
      data: { userId, token: refreshToken, expiresAt: expires },
    });
  }

  // -------------------------------------------------------------------------
  // CLEANUP SESSIONS
  // -------------------------------------------------------------------------
  async cleanupExpiredSessions() {
    try {
      const deleted = await this.prisma.session.deleteMany({
        where: { expiresAt: { lt: new Date() } },
      });

      return {
        status: 200,
        message: `Cleaned up ${deleted.count} expired sessions`,
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }
}
