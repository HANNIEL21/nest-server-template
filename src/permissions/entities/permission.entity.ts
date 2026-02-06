export class Permission {
  id: number;
  resource: string; // e.g., "users", "posts", "roles"
  action: string; // e.g., "view", "create", "edit", "delete"
  createdAt?: Date;
  updatedAt?: Date;
}
