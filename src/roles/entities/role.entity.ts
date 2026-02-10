// src/roles/entities/role.entity.ts
export class Role {
  id: number;
  name: string;
  description?: string;
  slug?: string;
  parentId?: number;
  parent?: Role;
  children?: Role[];
  inheritsPermissions: boolean;
  isDefault: boolean;
  isSystem: boolean;
  deletedAt?: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}