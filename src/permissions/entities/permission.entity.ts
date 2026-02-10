// src/permissions/entities/permission.entity.ts
export class Permission {
  id: number;
  resource: string;
  action: string;
  category?: string;
  module?: string;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}