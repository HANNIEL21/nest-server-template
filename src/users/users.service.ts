import { Injectable } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { paginate, searchQuery } from 'src/common/utils/query.util';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateUserDto) {
    try {
      const existing = await this.prisma.user.findUnique({
        where: { email: dto.email },
      });

      if (existing) {
        return {
          status: 400,
          message: `User ${dto.email} already exists.`,
        };
      }

      const hashedPassword = await bcrypt.hash(dto.password, 10);

      const user = await this.prisma.user.create({
        data: {
          email: dto.email,
          firstname: dto.firstname,
          lastname: dto.lastname,
          password: hashedPassword,
          roleId: dto.roleId,
        },
        select: {
          id: true,
          firstname: true,
          lastname: true,
          email: true,
          roleId: true,
        },
      });

      return {
        status: 201,
        message: 'User created successfully.',
        data: user,
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  async findAll(query?: { page?: number; limit?: number; search?: string }) {
    try {
      const { page = 1, limit = 10, search = '' } = query || {};

      const { skip, take } = paginate(page, limit);

      const where = searchQuery(search, ['firstname', 'lastname', 'email']);

      const [users, total] = await Promise.all([
        this.prisma.user.findMany({
          where,
          skip,
          take,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            firstname: true,
            lastname: true,
            email: true,
            last_login: true,
            roleId: true,
          },
        }),
        this.prisma.user.count({ where }),
      ]);

      return {
        status: 200,
        message: 'Users fetched successfully.',
        data: users,
        meta: {
          currentPage: page,
          perPage: limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  async findOne(id: number) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          firstname: true,
          lastname: true,
          email: true,
          last_login: true,
          roleId: true,
        },
      });

      if (!user) {
        return {
          status: 404,
          message: 'User not found.',
        };
      }

      return {
        status: 200,
        message: 'User fetched successfully.',
        data: user,
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  async update(id: number, dto: UpdateUserDto) {
    try {
      const user = await this.prisma.user.findUnique({ where: { id } });

      if (!user) {
        return {
          status: 404,
          message: 'User not found.',
        };
      }

      let updateData: any = { ...dto };

      // Hash password if included
      if (dto.password) {
        updateData.password = await bcrypt.hash(dto.password, 10);
      }

      const updated = await this.prisma.user.update({
        where: { id },
        data: updateData,
        select: {
          id: true,
          firstname: true,
          lastname: true,
          email: true,
          roleId: true,
        },
      });

      return {
        status: 200,
        message: 'User updated successfully.',
        data: updated,
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  async remove(id: number) {
    try {
      const user = await this.prisma.user.findUnique({ where: { id } });

      if (!user) {
        return {
          status: 404,
          message: 'User not found.',
        };
      }

      await this.prisma.user.delete({ where: { id } });

      return {
        status: 200,
        message: 'User removed successfully.',
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }
}
