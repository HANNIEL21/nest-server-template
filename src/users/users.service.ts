import { Injectable } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) { }

  async create(dto: CreateUserDto) {
    try {
      const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });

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
      console.error('Error creating user:', error);
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  findAll() {
    return `This action returns all users`;
  }

  findOne(id: number) {
    return `This action returns a #${id} user`;
  }

  update(id: number, updateUserDto: UpdateUserDto) {
    return `This action updates a #${id} user`;
  }

  remove(id: number) {
    return `This action removes a #${id} user`;
  }
}
