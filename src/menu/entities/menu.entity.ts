// src/menus/entities/menu.entity.ts
export class Menu {
  id: number;
  label: string;
  icon?: string;
  url?: string;
  order: number;
  parentId?: number;
  parent?: Menu;
  children?: Menu[];
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}