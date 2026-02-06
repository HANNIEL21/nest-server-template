import { Injectable } from '@nestjs/common';
import { CreatePermissionDto } from './dto/create-permission.dto';
import { UpdatePermissionDto } from './dto/update-permission.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import { paginate, searchQuery } from 'src/common/utils/query.util';

@Injectable()
export class PermissionsService {
  constructor(private prisma: PrismaService) {}

  private readonly selectFields = {
    id: true,
    resource: true,
    action: true,
  };

  async create(dto: CreatePermissionDto) {
    try {
      // Check for duplicate
      const existing = await this.prisma.permission.findFirst({
        where: { resource: dto.resource, action: dto.action },
      });

      if (existing) {
        return {
          status: 400,
          message: `Permission ${dto.resource}:${dto.action} already exists.`,
        };
      }

      const permission = await this.prisma.permission.create({
        data: {
          resource: dto.resource,
          action: dto.action,
        },
        select: this.selectFields,
      });

      return {
        status: 201,
        message: 'Permission created successfully.',
        data: permission,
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

      const where = search ? searchQuery(search, ['resource', 'action']) : {};

      const [permissions, total] = await Promise.all([
        this.prisma.permission.findMany({
          where,
          skip,
          take,
          orderBy: { resource: 'asc' },
          select: this.selectFields,
        }),
        this.prisma.permission.count({ where }),
      ]);

      return {
        status: 200,
        message: 'Permissions fetched successfully.',
        data: permissions,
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
      const permission = await this.prisma.permission.findUnique({
        where: { id },
        select: this.selectFields,
      });

      if (!permission) {
        return {
          status: 404,
          message: 'Permission not found.',
        };
      }

      return {
        status: 200,
        message: 'Permission fetched successfully.',
        data: permission,
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  async update(id: number, dto: UpdatePermissionDto) {
    try {
      const permission = await this.prisma.permission.findUnique({
        where: { id },
      });

      if (!permission) {
        return {
          status: 404,
          message: 'Permission not found.',
        };
      }

      // Check for duplicates if resource/action changed
      if (
        (dto.resource && dto.resource !== permission.resource) ||
        (dto.action && dto.action !== permission.action)
      ) {
        const duplicate = await this.prisma.permission.findFirst({
          where: {
            resource: dto.resource ?? permission.resource,
            action: dto.action ?? permission.action,
          },
        });
        if (duplicate) {
          return {
            status: 400,
            message: `Permission ${dto.resource}:${dto.action} already exists.`,
          };
        }
      }

      const updated = await this.prisma.permission.update({
        where: { id },
        data: dto,
        select: this.selectFields,
      });

      return {
        status: 200,
        message: 'Permission updated successfully.',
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
      const permission = await this.prisma.permission.findUnique({
        where: { id },
      });

      if (!permission) {
        return {
          status: 404,
          message: 'Permission not found.',
        };
      }

      await this.prisma.permission.delete({ where: { id } });

      return {
        status: 200,
        message: 'Permission deleted successfully.',
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }
}
