import { Injectable } from '@nestjs/common';
import { PrismaClient } from 'generated/prisma/client';
import { ConfigService } from '@nestjs/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

@Injectable()
export class PrismaService extends PrismaClient {
  constructor(configService: ConfigService) {
    const url = configService.get("DATABASE_URL");

    if (!url) {
      throw new Error('DATABASE_URL is not defined');
    }

    super({
      adapter: new PrismaMariaDb(url),
    });
  }
}

// DATABASE_URL="mysql://root@127.0.0.1:3306/access"
