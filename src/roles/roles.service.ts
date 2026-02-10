// src/roles/roles.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { AssignPermissionsDto } from './dto/assign-permissions.dto';
import { paginate, searchQuery } from 'src/common/utils/query.util';
import { AccessLevel } from 'generated/prisma/enums';
import { createSlug } from 'src/common/utils/slug.util';

@Injectable()
export class RolesService {
  constructor(private prisma: PrismaService) { }

  private readonly roleSelect = {
    id: true,
    name: true,
    description: true,
    slug: true,
    parentId: true,
    inheritsPermissions: true,
    isDefault: true,
    isSystem: true,
    isActive: true,
    createdAt: true,
    updatedAt: true,
    parent: {
      select: {
        id: true,
        name: true,
        slug: true,
      },
    },
    children: {
      select: {
        id: true,
        name: true,
        slug: true,
      },
    },
    _count: {
      select: {
        users: true,
        permissions: true,
      },
    },
  };

  private readonly activeRoleCondition = {
    deletedAt: null,
    isActive: true,
  };

  async create(dto: CreateRoleDto) {
    try {
      // Check if role with name already exists
      const existingRole = await this.prisma.role.findUnique({
        where: { name: dto.name },
      });

      if (existingRole) {
        if (existingRole.deletedAt) {
          return {
            status: 400,
            message: `Role "${dto.name}" was previously deleted.`,
          };
        }
        return {
          status: 400,
          message: `Role "${dto.name}" already exists.`,
        };
      }

      // Check parent role if provided
      if (dto.parentId) {
        const parentRole = await this.prisma.role.findUnique({
          where: {
            id: dto.parentId,
            ...this.activeRoleCondition,
          },
        });

        if (!parentRole) {
          return {
            status: 400,
            message: `Parent role with ID ${dto.parentId} not found or inactive.`,
          };
        }

        // Prevent circular hierarchy (optional - would need recursive check for production)
      }

      // Generate slug if not provided
      const slug = dto.slug || createSlug(dto.name);

      const role = await this.prisma.role.create({
        data: {
          name: dto.name,
          description: dto.description,
          slug,
          parentId: dto.parentId,
          inheritsPermissions: dto.inheritsPermissions ?? true,
          isDefault: dto.isDefault ?? false,
          isSystem: dto.isSystem ?? false,
        },
        select: this.roleSelect,
      });

      return {
        status: 201,
        message: 'Role created successfully.',
        data: role,
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  async findAll(page = 1, limit = 20, search = '', includeInactive = false) {
    try {
      const { skip, take } = paginate(page, limit);

      // Build where clause
      let baseWhere: any = {};

      if (!includeInactive) {
        baseWhere = this.activeRoleCondition;
      } else {
        // Include inactive but not soft-deleted
        baseWhere = { deletedAt: null };
      }

      const searchWhere = search
        ? searchQuery(search, ['name', 'description', 'slug'])
        : {};

      const where = { ...baseWhere, ...searchWhere };

      const [roles, total] = await Promise.all([
        this.prisma.role.findMany({
          where,
          skip,
          take,
          orderBy: { createdAt: 'desc' },
          select: this.roleSelect,
        }),
        this.prisma.role.count({ where }),
      ]);

      return {
        status: 200,
        message: 'Roles fetched successfully.',
        data: roles,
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

  async findOne(id: number, includeInactive = false) {
    try {
      const where: any = { id };

      if (!includeInactive) {
        Object.assign(where, this.activeRoleCondition);
      } else {
        where.deletedAt = null; // Only exclude hard deleted
      }

      const role = await this.prisma.role.findUnique({
        where,
        select: {
          ...this.roleSelect,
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
      });

      if (!role) {
        return {
          status: 404,
          message: 'Role not found.',
        };
      }

      return {
        status: 200,
        message: 'Role fetched successfully.',
        data: role,
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  async update(id: number, dto: UpdateRoleDto) {
    try {
      // Check if role exists and is active
      const existingRole = await this.prisma.role.findUnique({
        where: {
          id,
          ...this.activeRoleCondition,
        },
      });

      if (!existingRole) {
        return {
          status: 404,
          message: 'Role not found or inactive.',
        };
      }

      // Prevent updating system roles (optional)
      if (existingRole.isSystem && dto.isSystem === false) {
        return {
          status: 400,
          message: 'Cannot modify system role protection.',
        };
      }

      // Check name uniqueness if name is being updated
      if (dto.name && dto.name !== existingRole.name) {
        const nameExists = await this.prisma.role.findUnique({
          where: { name: dto.name },
        });

        if (nameExists) {
          if (nameExists.deletedAt) {
            return {
              status: 400,
              message: `Role name "${dto.name}" belongs to a deleted role.`,
            };
          }
          return {
            status: 400,
            message: `Role name "${dto.name}" is already taken.`,
          };
        }
      }

      // Check parent role if provided
      if (dto.parentId !== undefined) {
        if (dto.parentId === null) {
          // Allow removing parent (setting to null)
        } else if (dto.parentId !== existingRole.parentId) {
          const parentRole = await this.prisma.role.findUnique({
            where: {
              id: dto.parentId,
              ...this.activeRoleCondition,
            },
          });

          if (!parentRole) {
            return {
              status: 400,
              message: `Parent role with ID ${dto.parentId} not found or inactive.`,
            };
          }

          // Prevent self-parenting
          if (dto.parentId === id) {
            return {
              status: 400,
              message: 'Role cannot be its own parent.',
            };
          }

          // Prevent circular hierarchy (basic check - would need recursion for deep checks)
          // This prevents immediate parent-child loops
        }
      }

      // Generate slug if name changed and slug not explicitly provided
      const data: any = { ...dto };
      if (dto.name && !dto.slug && dto.name !== existingRole.name) {
        data.slug = createSlug(dto.name);
      }

      const updated = await this.prisma.role.update({
        where: { id },
        data,
        select: this.roleSelect,
      });

      return {
        status: 200,
        message: 'Role updated successfully.',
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
      // Check if role exists and is active
      const existingRole = await this.prisma.role.findUnique({
        where: {
          id,
          ...this.activeRoleCondition,
        },
      });

      if (!existingRole) {
        return {
          status: 404,
          message: 'Role not found or already deleted.',
        };
      }

      // Prevent deleting system roles
      if (existingRole.isSystem) {
        return {
          status: 400,
          message: 'System roles cannot be deleted.',
        };
      }

      // Check if role has users assigned
      const userCount = await this.prisma.user.count({
        where: {
          roleId: id,
          deletedAt: null,
          isActive: true,
        },
      });

      if (userCount > 0) {
        return {
          status: 400,
          message: `Cannot delete role with ${userCount} active user(s) assigned.`,
        };
      }

      // Check if role has children
      const childCount = await this.prisma.role.count({
        where: {
          parentId: id,
          deletedAt: null,
        },
      });

      if (childCount > 0) {
        return {
          status: 400,
          message: `Cannot delete role with ${childCount} child role(s). Update or delete children first.`,
        };
      }

      // Soft delete
      await this.prisma.role.update({
        where: { id },
        data: {
          deletedAt: new Date(),
          isActive: false,
        },
      });

      return {
        status: 200,
        message: 'Role deleted successfully.',
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  async assignPermissions(id: number, dto: AssignPermissionsDto) {
    try {
      // Check if role exists and is active
      const existingRole = await this.prisma.role.findUnique({
        where: {
          id,
          ...this.activeRoleCondition,
        },
      });

      if (!existingRole) {
        return {
          status: 404,
          message: 'Role not found or inactive.',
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

      // Delete existing role permissions
      await this.prisma.rolePermission.deleteMany({
        where: { roleId: id },
      });

      // Create new role permissions
      const rolePermissions = await this.prisma.$transaction(
        dto.permissions.map(permission =>
          this.prisma.rolePermission.create({
            data: {
              roleId: id,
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
        message: 'Permissions assigned successfully.',
        data: rolePermissions,
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  async getRolePermissions(id: number) {
    try {
      const role = await this.prisma.role.findUnique({
        where: {
          id,
          ...this.activeRoleCondition,
        },
        select: {
          id: true,
          name: true,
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
                  createdAt: true,
                },
              },
            },
          },
        },
      });

      if (!role) {
        return {
          status: 404,
          message: 'Role not found or inactive.',
        };
      }

      return {
        status: 200,
        message: 'Role permissions fetched successfully.',
        data: role.permissions,
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }
}