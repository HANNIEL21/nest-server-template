import { Injectable } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { paginate, searchQuery } from 'src/common/utils/query.util';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  private readonly userSelect = {
    id: true,
    firstname: true,
    lastname: true,
    email: true,
    roleId: true,
    last_login: true,
  };

  async create(dto: CreateUserDto) {
    try {
      const exists = await this.prisma.user.findUnique({
        where: { email: dto.email },
      });

      if (exists) {
        return {
          status: 400,
          message: `User with email ${dto.email} already exists.`,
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
        select: this.userSelect,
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

  async findAll(page = 1, limit = 20, search = '') {
    try {
      const { skip, take } = paginate(page, limit);

      const where = search
        ? searchQuery(search, ['firstname', 'lastname', 'email'])
        : {};

      const [users, total] = await Promise.all([
        this.prisma.user.findMany({
          where,
          skip,
          take,
          orderBy: { createdAt: 'desc' },
          select: this.userSelect,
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
        select: this.userSelect,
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
      const exists = await this.prisma.user.findUnique({
        where: { id },
      });

      if (!exists) {
        return {
          status: 404,
          message: 'User not found.',
        };
      }

      const data: any = { ...dto };

      if (dto.password) {
        data.password = await bcrypt.hash(dto.password, 10);
      }

      const updated = await this.prisma.user.update({
        where: { id },
        data,
        select: this.userSelect,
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
      const exists = await this.prisma.user.findUnique({
        where: { id },
      });

      if (!exists) {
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
