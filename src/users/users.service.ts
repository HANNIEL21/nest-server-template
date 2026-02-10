import { Injectable } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { AssignPermissionsDto } from './dto/assign-permissions.dto';
import { PrismaService } from 'src/prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { paginate, searchQuery } from 'src/common/utils/query.util';
import { AccessLevel } from 'generated/prisma/enums';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) { }

  private readonly userSelect = {
    id: true,
    firstname: true,
    lastname: true,
    email: true,
    isOnline: true,
    last_login: true,
    roleId: true,
    role: {
      select: {
        id: true,
        name: true,
        slug: true,
      },
    },
    createdAt: true,
    updatedAt: true,
  };

  private readonly activeUserCondition = {
    deletedAt: null,
    isActive: true,
  };

  async create(dto: CreateUserDto) {
    try {
      // Check if user with email already exists (including soft-deleted)
      const existingUser = await this.prisma.user.findUnique({
        where: { email: dto.email },
      });

      if (existingUser) {
        // If user exists but is soft-deleted, consider reactivating?
        if (existingUser.deletedAt) {
          return {
            status: 400,
            message: `User with email ${dto.email} was previously deleted.`,
          };
        }
        return {
          status: 400,
          message: `User with email ${dto.email} already exists.`,
        };
      }

      // Check if role exists and is active
      const role = await this.prisma.role.findUnique({
        where: {
          id: dto.roleId,
          deletedAt: null,
          isActive: true,
        },
      });

      if (!role) {
        return {
          status: 400,
          message: `Role with ID ${dto.roleId} not found or inactive.`,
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

      // Build where clause with active condition
      const baseWhere = this.activeUserCondition;
      const searchWhere = search
        ? searchQuery(search, ['firstname', 'lastname', 'email'])
        : {};

      const where = { ...baseWhere, ...searchWhere };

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
        where: {
          id,
          ...this.activeUserCondition,
        },
        select: this.userSelect,
      });

      if (!user) {
        return {
          status: 404,
          message: 'User not found or inactive.',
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
      // Check if user exists and is active
      const existingUser = await this.prisma.user.findUnique({
        where: {
          id,
          ...this.activeUserCondition,
        },
      });

      if (!existingUser) {
        return {
          status: 404,
          message: 'User not found or inactive.',
        };
      }

      // Check email uniqueness if email is being updated
      if (dto.email && dto.email !== existingUser.email) {
        const emailExists = await this.prisma.user.findUnique({
          where: { email: dto.email },
        });

        if (emailExists) {
          // If the existing user with this email is soft-deleted
          if (emailExists.deletedAt) {
            return {
              status: 400,
              message: `Email ${dto.email} belongs to a deleted account.`,
            };
          }
          return {
            status: 400,
            message: `Email ${dto.email} is already taken.`,
          };
        }
      }

      // Check role exists if roleId is being updated
      if (dto.roleId && dto.roleId !== existingUser.roleId) {
        const role = await this.prisma.role.findUnique({
          where: {
            id: dto.roleId,
            deletedAt: null,
            isActive: true,
          },
        });

        if (!role) {
          return {
            status: 400,
            message: `Role with ID ${dto.roleId} not found or inactive.`,
          };
        }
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
      // Check if user exists and is active
      const existingUser = await this.prisma.user.findUnique({
        where: {
          id,
          ...this.activeUserCondition,
        },
      });

      if (!existingUser) {
        return {
          status: 404,
          message: 'User not found or already deleted.',
        };
      }

      // Soft delete: update deletedAt and isActive
      await this.prisma.user.update({
        where: { id },
        data: {
          deletedAt: new Date(),
          isActive: false,
        },
      });

      return {
        status: 200,
        message: 'User deleted successfully.',
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  // Add these methods to your existing UsersService
  async assignUserPermissions(id: number, dto: AssignPermissionsDto) {
    try {
      // Check if user exists and is active
      const existingUser = await this.prisma.user.findUnique({
        where: {
          id,
          ...this.activeUserCondition,
        },
      });

      if (!existingUser) {
        return {
          status: 404,
          message: 'User not found or inactive.',
        };
      }

      // Get all permission IDs from request
      const permissionIds = dto.permissions.map(p => p.permissionId);

      // Verify all permissions exist and are active
      const existingPermissions = await this.prisma.permission.findMany({
        where: {
          id: { in: permissionIds },
          deletedAt: null,
        },
        select: { id: true },
      });

      const existingPermissionIds = existingPermissions.map(p => p.id);
      const missingPermissions = permissionIds.filter(id => !existingPermissionIds.includes(id));

      if (missingPermissions.length > 0) {
        return {
          status: 400,
          message: `Permissions not found: ${missingPermissions.join(', ')}`,
        };
      }

      // Delete existing user permission overrides
      await this.prisma.userPermission.deleteMany({
        where: { userId: id },
      });

      // Create new user permission overrides
      const userPermissions = await this.prisma.$transaction(
        dto.permissions.map(permission =>
          this.prisma.userPermission.create({
            data: {
              userId: id,
              permissionId: permission.permissionId,
              accessLevel: permission.accessLevel || AccessLevel.VIEW,
            },
            select: {
              id: true,
              accessLevel: true,
              permission: {
                select: {
                  id: true,
                  resource: true,
                  action: true,
                },
              },
            },
          })
        )
      );

      return {
        status: 200,
        message: 'User permissions assigned successfully.',
        data: userPermissions,
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  async getUserPermissions(id: number) {
    try {
      const user = await this.prisma.user.findUnique({
        where: {
          id,
          ...this.activeUserCondition,
        },
        select: {
          id: true,
          email: true,
          firstname: true,
          lastname: true,
          permissions: {
            select: {
              id: true,
              accessLevel: true,
              createdAt: true,
              permission: {
                select: {
                  id: true,
                  resource: true,
                  action: true,
                  category: true,
                  module: true,
                },
              },
            },
          },
          role: {
            select: {
              id: true,
              name: true,
              permissions: {
                select: {
                  id: true,
                  accessLevel: true,
                  permission: {
                    select: {
                      id: true,
                      resource: true,
                      action: true,
                      category: true,
                      module: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (!user) {
        return {
          status: 404,
          message: 'User not found or inactive.',
        };
      }

      return {
        status: 200,
        message: 'User permissions fetched successfully.',
        data: {
          user: {
            id: user.id,
            email: user.email,
            firstname: user.firstname,
            lastname: user.lastname,
          },
          rolePermissions: user.role.permissions,
          userPermissions: user.permissions,
          combinedPermissions: this.combinePermissions(user.role.permissions, user.permissions),
        },
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  private combinePermissions(rolePermissions: any[], userPermissions: any[]) {
    const permissionMap = new Map();

    // Add role permissions first
    rolePermissions.forEach(rp => {
      const key = `${rp.permission.resource}:${rp.permission.action}`;
      permissionMap.set(key, {
        source: 'role',
        accessLevel: rp.accessLevel,
        permission: rp.permission,
      });
    });

    // Override with user permissions
    userPermissions.forEach(up => {
      const key = `${up.permission.resource}:${up.permission.action}`;
      permissionMap.set(key, {
        source: 'user',
        accessLevel: up.accessLevel,
        permission: up.permission,
      });
    });

    return Array.from(permissionMap.values());
  }
}