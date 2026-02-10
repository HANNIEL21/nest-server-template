// src/menus/dto/assign-permissions.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { ArrayNotEmpty, IsArray, IsBoolean, IsInt, IsOptional } from 'class-validator';

export class MenuPermissionAssignment {
  @ApiProperty({ description: 'Permission ID' })
  @IsInt()
  permissionId: number;

  @ApiProperty({ 
    description: 'Whether menu is visible with this permission',
    default: true 
  })
  @IsBoolean()
  @IsOptional()
  isVisible?: boolean = true;

  @ApiProperty({ 
    description: 'Whether exact permission match is required',
    default: false 
  })
  @IsBoolean()
  @IsOptional()
  requiresExactMatch?: boolean = false;
}

export class AssignMenuPermissionsDto {
  @ApiProperty({ 
    description: 'Array of permission assignments for this menu',
    type: [MenuPermissionAssignment] 
  })
  @IsArray()
  @ArrayNotEmpty({ message: 'At least one permission assignment is required' })
  permissions: MenuPermissionAssignment[];
}