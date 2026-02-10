// src/menus/menus.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateMenuDto } from './dto/create-menu.dto';
import { UpdateMenuDto } from './dto/update-menu.dto';
import { AssignMenuPermissionsDto, MenuPermissionAssignment } from './dto/assign-permissions.dto';
import { ReorderMenusDto } from './dto/reorder-menus.dto';
import { paginate, searchQuery } from 'src/common/utils/query.util';

@Injectable()
export class MenuService {
  constructor(private prisma: PrismaService) { }

  private readonly menuSelect = {
    id: true,
    label: true,
    icon: true,
    url: true,
    order: true,
    parentId: true,
    createdAt: true,
    updatedAt: true,
    parent: {
      select: {
        id: true,
        label: true,
        icon: true,
        url: true,
      },
    },
    children: {
      select: {
        id: true,
        label: true,
        icon: true,
        url: true,
        order: true,
      },
      orderBy: { order: 'asc' as const },
    },
    permissions: {
      select: {
        id: true,
        isVisible: true,
        requiresExactMatch: true,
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
  };

  private readonly activeMenuCondition = {
    deletedAt: null,
  };

  async create(dto: CreateMenuDto) {
    try {
      // Check parent menu if provided
      if (dto.parentId) {
        const parentMenu = await this.prisma.menu.findUnique({
          where: {
            id: dto.parentId,
            ...this.activeMenuCondition,
          },
        });

        if (!parentMenu) {
          return {
            status: 400,
            message: `Parent menu with ID ${dto.parentId} not found.`,
          };
        }

        // Prevent circular hierarchy (optional)
        if (dto.parentId === dto.parentId) { // This would be checked if we had ID already
          return {
            status: 400,
            message: 'Menu cannot be its own parent.',
          };
        }
      }

      const menu = await this.prisma.menu.create({
        data: {
          label: dto.label,
          icon: dto.icon,
          url: dto.url,
          order: dto.order ?? 0,
          parentId: dto.parentId,
        },
        select: this.menuSelect,
      });

      return {
        status: 201,
        message: 'Menu created successfully.',
        data: menu,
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
    limit = 50,
    search = '',
    parentId?: number | null,
    flat = false,
    includeDeleted = false
  ) {
    try {
      const { skip, take } = paginate(page, limit);

      // Build where clause
      let baseWhere: any = {};

      if (!includeDeleted) {
        baseWhere = this.activeMenuCondition;
      }

      const searchWhere = search
        ? searchQuery(search, ['label', 'url'])
        : {};

      // Filter by parentId (null for root menus)
      if (parentId !== undefined) {
        baseWhere.parentId = parentId === null ? null : parentId;
      }

      const where = { ...baseWhere, ...searchWhere };

      const [menus, total] = await Promise.all([
        this.prisma.menu.findMany({
          where,
          skip,
          take,
          orderBy: [
            { parentId: 'asc' },
            { order: 'asc' },
            { label: 'asc' },
          ],
          select: flat ? this.menuSelect : {
            ...this.menuSelect,
            children: undefined, // Don't include children in flat view
          },
        }),
        this.prisma.menu.count({ where }),
      ]);

      // If not flat and we're getting root menus, we need to build hierarchy
      let data = menus;
      if (!flat && parentId === undefined) {
        data = this.buildMenuHierarchy(menus);
      }

      return {
        status: 200,
        message: 'Menus fetched successfully.',
        data,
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

  private buildMenuHierarchy(menus: any[]): any[] {
    const menuMap = new Map();
    const rootMenus: any[] = [];

    // First pass: create map and copy menus
    menus.forEach(menu => {
      menuMap.set(menu.id, { ...menu, children: [] });
    });

    // Second pass: build hierarchy
    menus.forEach(menu => {
      const menuNode = menuMap.get(menu.id);
      if (menu.parentId === null || menu.parentId === undefined) {
        rootMenus.push(menuNode);
      } else {
        const parent = menuMap.get(menu.parentId);
        if (parent) {
          parent.children.push(menuNode);
        } else {
          // Orphaned menu (parent not in current result set), treat as root
          rootMenus.push(menuNode);
        }
      }
    });

    // Sort children by order
    rootMenus.forEach(menu => {
      if (menu.children) {
        menu.children.sort((a: any, b: any) => a.order - b.order);
      }
    });

    return rootMenus.sort((a, b) => a.order - b.order);
  }

  async findOne(id: number, includeDeleted = false) {
    try {
      const where: any = { id };

      if (!includeDeleted) {
        Object.assign(where, this.activeMenuCondition);
      }

      const menu = await this.prisma.menu.findUnique({
        where,
        select: {
          ...this.menuSelect,
          permissions: {
            select: {
              id: true,
              isVisible: true,
              requiresExactMatch: true,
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
        },
      });

      if (!menu) {
        return {
          status: 404,
          message: 'Menu not found.',
        };
      }

      return {
        status: 200,
        message: 'Menu fetched successfully.',
        data: menu,
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  async update(id: number, dto: UpdateMenuDto) {
    try {
      // Check if menu exists
      const existingMenu = await this.prisma.menu.findUnique({
        where: {
          id,
          ...this.activeMenuCondition,
        },
      });

      if (!existingMenu) {
        return {
          status: 404,
          message: 'Menu not found or deleted.',
        };
      }

      // Check parent menu if provided
      if (dto.parentId !== undefined) {
        if (dto.parentId === null) {
          // Allow removing parent (setting to null)
        } else if (dto.parentId !== existingMenu.parentId) {
          // Check if parent exists
          const parentMenu = await this.prisma.menu.findUnique({
            where: {
              id: dto.parentId,
              ...this.activeMenuCondition,
            },
          });

          if (!parentMenu) {
            return {
              status: 400,
              message: `Parent menu with ID ${dto.parentId} not found.`,
            };
          }

          // Prevent self-parenting
          if (dto.parentId === id) {
            return {
              status: 400,
              message: 'Menu cannot be its own parent.',
            };
          }

          // Prevent circular hierarchy (check if new parent is a descendant)
          const isCircular = await this.checkCircularHierarchy(id, dto.parentId);
          if (isCircular) {
            return {
              status: 400,
              message: 'Circular hierarchy detected: cannot make a descendant a parent.',
            };
          }
        }
      }

      const updated = await this.prisma.menu.update({
        where: { id },
        data: dto,
        select: this.menuSelect,
      });

      return {
        status: 200,
        message: 'Menu updated successfully.',
        data: updated,
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  private async checkCircularHierarchy(menuId: number, potentialParentId: number): Promise<boolean> {
    // If setting to null, no circular hierarchy
    if (potentialParentId === null) {
      return false;
    }

    let currentParentId: number | null = potentialParentId;

    while (currentParentId !== null && currentParentId !== undefined) {
      if (currentParentId === menuId) {
        return true; // Circular hierarchy detected
      }

      const parent = await this.prisma.menu.findUnique({
        where: { id: currentParentId },
        select: { parentId: true },
      });

      if (!parent) break;
      currentParentId = parent.parentId;
    }

    return false;
  }

  async remove(id: number) {
    try {
      // Check if menu exists and is active
      const existingMenu = await this.prisma.menu.findUnique({
        where: {
          id,
          ...this.activeMenuCondition,
        },
        include: {
          _count: {
            select: {
              children: true,
              permissions: true,
            },
          },
        },
      });

      if (!existingMenu) {
        return {
          status: 404,
          message: 'Menu not found or already deleted.',
        };
      }

      // Check if menu has children
      if (existingMenu._count.children > 0) {
        return {
          status: 400,
          message: 'Cannot delete menu that has child menus. Delete children first.',
        };
      }

      // Check if menu has permissions assigned
      if (existingMenu._count.permissions > 0) {
        return {
          status: 400,
          message: 'Cannot delete menu that has permissions assigned. Remove permissions first.',
        };
      }

      // Soft delete
      await this.prisma.menu.update({
        where: { id },
        data: {
          deletedAt: new Date(),
        },
      });

      return {
        status: 200,
        message: 'Menu deleted successfully.',
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  async assignPermissions(id: number, dto: AssignMenuPermissionsDto) {
    try {
      // Check if menu exists and is active
      const existingMenu = await this.prisma.menu.findUnique({
        where: {
          id,
          ...this.activeMenuCondition,
        },
      });

      if (!existingMenu) {
        return {
          status: 404,
          message: 'Menu not found or deleted.',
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

      // Delete existing menu permissions
      await this.prisma.menuPermission.deleteMany({
        where: { menuId: id },
      });

      // Create new menu permissions
      const menuPermissions = await this.prisma.$transaction(
        dto.permissions.map(permission =>
          this.prisma.menuPermission.create({
            data: {
              menuId: id,
              permissionId: permission.permissionId,
              isVisible: permission.isVisible ?? true,
              requiresExactMatch: permission.requiresExactMatch ?? false,
            },
            select: {
              id: true,
              isVisible: true,
              requiresExactMatch: true,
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
        message: 'Menu permissions assigned successfully.',
        data: menuPermissions,
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  async getMenuPermissions(id: number) {
    try {
      const menu = await this.prisma.menu.findUnique({
        where: {
          id,
          ...this.activeMenuCondition,
        },
        select: {
          id: true,
          label: true,
          permissions: {
            select: {
              id: true,
              isVisible: true,
              requiresExactMatch: true,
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
        },
      });

      if (!menu) {
        return {
          status: 404,
          message: 'Menu not found or deleted.',
        };
      }

      return {
        status: 200,
        message: 'Menu permissions fetched successfully.',
        data: menu.permissions,
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  async reorderMenus(dto: ReorderMenusDto) {
    try {
      const menuIds = dto.menus.map(m => m.id);

      // Verify all menus exist and are active
      const existingMenus = await this.prisma.menu.findMany({
        where: {
          id: { in: menuIds },
          ...this.activeMenuCondition,
        },
        select: { id: true },
      });

      const existingMenuIds = existingMenus.map(m => m.id);
      const missingMenus = menuIds.filter(id => !existingMenuIds.includes(id));

      if (missingMenus.length > 0) {
        return {
          status: 400,
          message: `Menus not found: ${missingMenus.join(', ')}`,
        };
      }

      // Check parent references for circular hierarchy
      for (const menuUpdate of dto.menus) {
        if (menuUpdate.parentId !== undefined && menuUpdate.parentId !== null) {
          // Prevent self-parenting
          if (menuUpdate.parentId === menuUpdate.id) {
            return {
              status: 400,
              message: `Menu ${menuUpdate.id} cannot be its own parent.`,
            };
          }

          // Check if parent exists
          if (menuUpdate.parentId !== null && !menuIds.includes(menuUpdate.parentId)) {
            const parentExists = await this.prisma.menu.findUnique({
              where: {
                id: menuUpdate.parentId,
                ...this.activeMenuCondition,
              },
            });

            if (!parentExists) {
              return {
                status: 400,
                message: `Parent menu ${menuUpdate.parentId} not found for menu ${menuUpdate.id}.`,
              };
            }
          }
        }
      }

      // Perform updates in transaction
      const updates = dto.menus.map(menuUpdate =>
        this.prisma.menu.update({
          where: { id: menuUpdate.id },
          data: {
            order: menuUpdate.order,
            parentId: menuUpdate.parentId,
          },
          select: {
            id: true,
            label: true,
            order: true,
            parentId: true,
          },
        })
      );

      const updatedMenus = await this.prisma.$transaction(updates);

      return {
        status: 200,
        message: 'Menus reordered successfully.',
        data: updatedMenus,
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  async getUserMenus(userId: number) {
    try {
      // Get user with role and permissions
      const user = await this.prisma.user.findUnique({
        where: {
          id: userId,
          ...this.activeMenuCondition, // Using same condition for user active check
        },
        select: {
          role: {
            select: {
              id: true,
              permissions: {
                select: {
                  accessLevel: true,
                  permission: {
                    select: {
                      id: true,
                      resource: true,
                      action: true,
                    },
                  },
                },
              },
            },
          },
          permissions: {
            select: {
              accessLevel: true,
              permission: {
                select: {
                  id: true,
                  resource: true,
                  action: true,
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

      // Get all active menus with their permissions
      const allMenus = await this.prisma.menu.findMany({
        where: this.activeMenuCondition,
        orderBy: [
          { parentId: 'asc' },
          { order: 'asc' },
          { label: 'asc' },
        ],
        select: {
          id: true,
          label: true,
          icon: true,
          url: true,
          order: true,
          parentId: true,
          permissions: {
            select: {
              id: true,
              isVisible: true,
              requiresExactMatch: true,
              permission: {
                select: {
                  id: true,
                  resource: true,
                  action: true,
                },
              },
            },
          },
        },
      });

      // Filter menus based on user permissions
      const accessibleMenus = this.filterMenusByUserPermissions(allMenus, user);

      // Build hierarchy
      const hierarchicalMenus = this.buildMenuHierarchy(accessibleMenus);

      return {
        status: 200,
        message: 'User menus fetched successfully.',
        data: hierarchicalMenus,
      };
    } catch (error) {
      return {
        status: 500,
        message: `An error occurred: ${error.message || error}`,
      };
    }
  }

  private filterMenusByUserPermissions(menus: any[], user: any): any[] {
    // Extract user's permission set
    const userPermissions = new Map();

    // Add role permissions
    user.role.permissions.forEach((rp: any) => {
      const key = `${rp.permission.resource}:${rp.permission.action}`;
      userPermissions.set(key, rp.accessLevel);
    });

    // Add user-specific permissions (overrides)
    user.permissions.forEach((up: any) => {
      const key = `${up.permission.resource}:${up.permission.action}`;
      userPermissions.set(key, up.accessLevel);
    });

    return menus.filter(menu => {
      // If menu has no permissions, it's accessible to all
      if (!menu.permissions || menu.permissions.length === 0) {
        return true;
      }

      // Check each permission requirement for the menu
      for (const menuPermission of menu.permissions) {
        const permission = menuPermission.permission;
        const key = `${permission.resource}:${permission.action}`;
        const userAccessLevel = userPermissions.get(key);

        // If user has the permission
        if (userAccessLevel && userAccessLevel !== 'NONE') {
          // If requires exact match, check if this is the exact permission
          if (menuPermission.requiresExactMatch) {
            // For exact match, we need to check if this specific permission grants access
            // Implementation depends on your logic - for now, if user has permission, menu is visible
            return menuPermission.isVisible !== false;
          } else {
            // If doesn't require exact match, any permission on the resource grants access
            return menuPermission.isVisible !== false;
          }
        }
      }

      // If no permissions matched and menu requires permissions, hide it
      return false;
    });
  }
}