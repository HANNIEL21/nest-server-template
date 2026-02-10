// src/permissions/permissions.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreatePermissionDto } from './dto/create-permission.dto';
import { UpdatePermissionDto } from './dto/update-permission.dto';
import { paginate, searchQuery } from 'src/common/utils/query.util';

@Injectable()
export class PermissionsService {
  constructor(private prisma: PrismaService) {}

  private readonly permissionSelect = {
    id: true,
    resource: true,
    action: true,
    category: true,
    module: true,
    createdAt: true,
    updatedAt: true,
    _count: {
      select: {
        roles: true,
        users: true,
        menus: true,
      },
    },
  };

  private readonly activePermissionCondition = {
    deletedAt: null,
  };

  async create(dto: CreatePermissionDto) {
    try {
      // Check if permission with same resource and action already exists
      const existingPermission = await this.prisma.permission.findUnique({
        where: {
          resource_action: {
            resource: dto.resource,
            action: dto.action,
          },
        },
      });

      if (existingPermission) {
        if (existingPermission.deletedAt) {
          return {
            status: 400,
            message: `Permission "${dto.resource}:${dto.action}" was previously deleted.`,
          };
        }
        return {
          status: 400,
          message: `Permission "${dto.resource}:${dto.action}" already exists.`,
        };
      }

      const permission = await this.prisma.permission.create({
        data: {
          resource: dto.resource,
          action: dto.action,
          category: dto.category,
          module: dto.module,
        },
        select: this.permissionSelect,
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

  async findAll(
    page = 1,
    limit = 20,
    search = '',
    resource?: string,
    action?: string,
    category?: string,
    module?: string,
    includeDeleted = false,
  ) {
    try {
      const { skip, take } = paginate(page, limit);

      // Build where clause
      let baseWhere: any = {};
      
      if (!includeDeleted) {
        baseWhere = this.activePermissionCondition;
      }

      const searchWhere = search
        ? searchQuery(search, ['resource', 'action', 'category', 'module'])
        : {};

      // Filter by specific fields if provided
      const filterWhere: any = {};
      if (resource) filterWhere.resource = resource;
      if (action) filterWhere.action = action;
      if (category) filterWhere.category = category;
      if (module) filterWhere.module = module;

      const where = { ...baseWhere, ...searchWhere, ...filterWhere };

      const [permissions, total] = await Promise.all([
        this.prisma.permission.findMany({
          where,
          skip,
          take,
          orderBy: [
            { resource: 'asc' },
            { action: 'asc' },
          ],
          select: this.permissionSelect,
        }),
        this.prisma.permission.count({ where }),
      ]);

      // Get unique values for filters
      const [resources, actions, categories, modules] = await Promise.all([
        this.prisma.permission.findMany({
          where: this.activePermissionCondition,
          select: { resource: true },
          distinct: ['resource'],
          orderBy: { resource: 'asc' },
        }),
        this.prisma.permission.findMany({
          where: this.activePermissionCondition,
          select: { action: true },
          distinct: ['action'],
          orderBy: { action: 'asc' },
        }),
        this.prisma.permission.findMany({
          where: {
            ...this.activePermissionCondition,
            category: { not: null },
          },
          select: { category: true },
          distinct: ['category'],
          orderBy: { category: 'asc' },
        }),
        this.prisma.permission.findMany({
          where: {
            ...this.activePermissionCondition,
            module: { not: null },
          },
          select: { module: true },
          distinct: ['module'],
          orderBy: { module: 'asc' },
        }),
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
          filters: {
            resources: resources.map(r => r.resource),
            actions: actions.map(a => a.action),
            categories: categories.map(c => c.category).filter(Boolean),
            modules: modules.map(m => m.module).filter(Boolean),
          },
        },
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  async findOne(id: number, includeDeleted = false) {
    try {
      const where: any = { id };
      
      if (!includeDeleted) {
        Object.assign(where, this.activePermissionCondition);
      }

      const permission = await this.prisma.permission.findUnique({
        where,
        select: {
          ...this.permissionSelect,
          roles: {
            select: {
              id: true,
              accessLevel: true,
              role: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                },
              },
            },
          },
          users: {
            select: {
              id: true,
              accessLevel: true,
              user: {
                select: {
                  id: true,
                  email: true,
                  firstname: true,
                  lastname: true,
                },
              },
            },
          },
          menus: {
            select: {
              id: true,
              isVisible: true,
              requiresExactMatch: true,
              menu: {
                select: {
                  id: true,
                  label: true,
                  url: true,
                },
              },
            },
          },
        },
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

  async findByResourceAction(resource: string, action: string) {
    try {
      const permission = await this.prisma.permission.findUnique({
        where: {
          resource_action: {
            resource,
            action,
          },
          ...this.activePermissionCondition,
        },
        select: this.permissionSelect,
      });

      if (!permission) {
        return {
          status: 404,
          message: `Permission "${resource}:${action}" not found.`,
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
      // Check if permission exists
      const existingPermission = await this.prisma.permission.findUnique({
        where: { 
          id,
          ...this.activePermissionCondition,
        },
      });

      if (!existingPermission) {
        return {
          status: 404,
          message: 'Permission not found or deleted.',
        };
      }

      // Check if updating resource/action combination
      const willChangeResourceAction = 
        (dto.resource && dto.resource !== existingPermission.resource) ||
        (dto.action && dto.action !== existingPermission.action);

      if (willChangeResourceAction) {
        const newResource = dto.resource || existingPermission.resource;
        const newAction = dto.action || existingPermission.action;

        // Check if new combination already exists
        const duplicate = await this.prisma.permission.findUnique({
          where: {
            resource_action: {
              resource: newResource,
              action: newAction,
            },
          },
        });

        if (duplicate && duplicate.id !== id) {
          if (duplicate.deletedAt) {
            return {
              status: 400,
              message: `Permission "${newResource}:${newAction}" belongs to a deleted permission.`,
            };
          }
          return {
            status: 400,
            message: `Permission "${newResource}:${newAction}" already exists.`,
          };
        }
      }

      const updated = await this.prisma.permission.update({
        where: { id },
        data: dto,
        select: this.permissionSelect,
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
      // Check if permission exists and is active
      const existingPermission = await this.prisma.permission.findUnique({
        where: { 
          id,
          ...this.activePermissionCondition,
        },
        include: {
          _count: {
            select: {
              roles: true,
              users: true,
              menus: true,
            },
          },
        },
      });

      if (!existingPermission) {
        return {
          status: 404,
          message: 'Permission not found or already deleted.',
        };
      }

      // Check if permission is in use
      const { roles, users, menus } = existingPermission._count;
      
      if (roles > 0 || users > 0 || menus > 0) {
        return {
          status: 400,
          message: `Cannot delete permission that is in use (Roles: ${roles}, Users: ${users}, Menus: ${menus}).`,
        };
      }

      // Soft delete
      await this.prisma.permission.update({
        where: { id },
        data: {
          deletedAt: new Date(),
        },
      });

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

  async getStats() {
    try {
      const [
        totalPermissions,
        activePermissions,
        permissionsByResource,
        permissionsByCategory,
        permissionsByModule,
        totalRolesWithPermissions,
        totalUsersWithPermissions,
      ] = await Promise.all([
        this.prisma.permission.count(),
        this.prisma.permission.count({
          where: this.activePermissionCondition,
        }),
        this.prisma.permission.groupBy({
          by: ['resource'],
          where: this.activePermissionCondition,
          _count: { _all: true },
          orderBy: { resource: 'asc' },
        }),
        this.prisma.permission.groupBy({
          by: ['category'],
          where: {
            ...this.activePermissionCondition,
            category: { not: null },
          },
          _count: { _all: true },
          orderBy: { category: 'asc' },
        }),
        this.prisma.permission.groupBy({
          by: ['module'],
          where: {
            ...this.activePermissionCondition,
            module: { not: null },
          },
          _count: { _all: true },
          orderBy: { module: 'asc' },
        }),
        this.prisma.rolePermission.groupBy({
          by: ['roleId'],
          where: {
            role: this.activePermissionCondition,
          },
        }),
        this.prisma.userPermission.groupBy({
          by: ['userId'],
          where: {
            user: {
              deletedAt: null,
              isActive: true,
            },
          },
        }),
      ]);

      return {
        status: 200,
        message: 'Permission statistics fetched successfully.',
        data: {
          totals: {
            all: totalPermissions,
            active: activePermissions,
            deleted: totalPermissions - activePermissions,
          },
          distribution: {
            byResource: permissionsByResource.map(item => ({
              resource: item.resource,
              count: item._count._all,
            })),
            byCategory: permissionsByCategory.map(item => ({
              category: item.category,
              count: item._count._all,
            })),
            byModule: permissionsByModule.map(item => ({
              module: item.module,
              count: item._count._all,
            })),
          },
          usage: {
            roles: totalRolesWithPermissions.length,
            users: totalUsersWithPermissions.length,
          },
        },
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }
}