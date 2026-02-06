import { Injectable } from '@nestjs/common';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import { createSlug } from 'src/common/utils/slug.util';

@Injectable()
export class RolesService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateRoleDto) {
    try {
      const slug = dto.slug ? dto.slug : createSlug(dto.name);

      // Check if role exists
      const existing = await this.prisma.role.findFirst({
        where: { OR: [{ name: dto.name }, { slug }] },
      });

      if (existing) {
        return {
          status: 400,
          message: `Role '${dto.name}' already exists.`,
        };
      }

      const role = await this.prisma.role.create({
        data: {
          name: dto.name,
          description: dto.description,
          slug,
        },
        select: {
          id: true,
          name: true,
          description: true,
          slug: true,
        },
      });

      return {
        status: 201,
        message: 'Role created successfully.',
        data: role,
      };
    } catch (error) {
      console.error('Error creating role:', error);
      return {
        status: 500,
        message: error.message || 'Internal server error',
      };
    }
  }

  async findAll(page = 1, limit = 20, search = '') {
    try {
      const skip = (page - 1) * limit;

      const where = search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {};

      const [data, total] = await Promise.all([
        this.prisma.role.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            name: true,
            slug: true,
            description: true,
            createdAt: true,
          },
        }),
        this.prisma.role.count({ where }),
      ]);

      return {
        status: 200,
        message: 'Roles fetched.',
        meta: {
          currentPage: page,
          perPage: limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
        data,
      };
    } catch (error) {
      console.error('Error fetching roles:', error);
      return {
        status: 500,
        message: error.message || 'Internal server error',
      };
    }
  }

  async findOne(id: number) {
    try {
      const role = await this.prisma.role.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
        },
      });

      if (!role) {
        return { status: 404, message: 'Role not found.' };
      }

      return { status: 200, data: role };
    } catch (error) {
      return {
        status: 500,
        message: error.message || 'Internal server error',
      };
    }
  }

  async update(id: number, dto: UpdateRoleDto) {
    try {
      const role = await this.prisma.role.findUnique({ where: { id } });
      if (!role) {
        return { status: 404, message: 'Role not found.' };
      }

      const slug = dto.slug ? dto.slug : dto.name ? createSlug(dto.name) : role.slug;

      const updated = await this.prisma.role.update({
        where: { id },
        data: {
          name: dto.name,
          description: dto.description,
          slug,
        },
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          updatedAt: true,
        },
      });

      return {
        status: 200,
        message: 'Role updated successfully.',
        data: updated,
      };
    } catch (error) {
      return {
        status: 500,
        message: error.message || 'Internal server error',
      };
    }
  }

  async remove(id: number) {
    try {
      const role = await this.prisma.role.findUnique({ where: { id } });
      if (!role) {
        return { status: 404, message: 'Role not found.' };
      }

      await this.prisma.role.delete({ where: { id } });

      return {
        status: 200,
        message: 'Role deleted successfully.',
      };
    } catch (error) {
      return {
        status: 500,
        message: error.message || 'Internal server error',
      };
    }
  }
}
