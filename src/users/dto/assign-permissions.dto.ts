// src/users/dto/assign-permissions.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { ArrayNotEmpty, IsArray, IsEnum, IsInt } from 'class-validator';
import { AccessLevel } from 'generated/prisma/enums';

export class PermissionAssignment {
  @ApiProperty({ description: 'Permission ID' })
  @IsInt()
  permissionId: number;

  @ApiProperty({ 
    description: 'Access level for this permission',
    enum: AccessLevel,
    default: AccessLevel.VIEW 
  })
  @IsEnum(AccessLevel)
  accessLevel?: AccessLevel = AccessLevel.VIEW;
}

export class AssignPermissionsDto {
  @ApiProperty({ 
    description: 'Array of permission assignments for user override',
    type: [PermissionAssignment] 
  })
  @IsArray()
  @ArrayNotEmpty({ message: 'At least one permission must be assigned' })
  permissions: PermissionAssignment[];
}