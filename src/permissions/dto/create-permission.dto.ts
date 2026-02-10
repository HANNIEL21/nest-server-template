// src/permissions/dto/create-permission.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreatePermissionDto {
  @ApiProperty({ 
    description: 'Resource name (e.g., "user", "role", "product")',
    example: 'user'
  })
  @IsString()
  @IsNotEmpty({ message: 'Resource is required' })
  resource: string;

  @ApiProperty({ 
    description: 'Action on the resource (e.g., "create", "read", "update", "delete")',
    example: 'create'
  })
  @IsString()
  @IsNotEmpty({ message: 'Action is required' })
  action: string;

  @ApiProperty({ 
    description: 'Category for grouping permissions (e.g., "User Management", "Billing")',
    required: false,
    example: 'User Management'
  })
  @IsString()
  @IsOptional()
  category?: string;

  @ApiProperty({ 
    description: 'Module name (e.g., "admin", "dashboard", "settings")',
    required: false,
    example: 'admin'
  })
  @IsString()
  @IsOptional()
  module?: string;
}