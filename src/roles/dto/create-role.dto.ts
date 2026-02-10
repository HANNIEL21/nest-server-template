// src/roles/dto/create-role.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateRoleDto {
  @ApiProperty({ description: 'Role name (must be unique)' })
  @IsString()
  @IsNotEmpty({ message: 'Role name is required' })
  name: string;

  @ApiProperty({ description: 'Role description', required: false })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ description: 'Auto-generated slug if not provided', required: false })
  @IsString()
  @IsOptional()
  slug?: string;

  @ApiProperty({ description: 'Parent role ID for hierarchy', required: false })
  @IsOptional()
  parentId?: number;

  @ApiProperty({ description: 'Whether role inherits permissions from parent', default: true })
  @IsBoolean()
  @IsOptional()
  inheritsPermissions?: boolean = true;

  @ApiProperty({ description: 'Is this a default role for new users?', default: false })
  @IsBoolean()
  @IsOptional()
  isDefault?: boolean = false;

  @ApiProperty({ description: 'Is this a system role (cannot be deleted)?', default: false })
  @IsBoolean()
  @IsOptional()
  isSystem?: boolean = false;
}