import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateRoleDto {
  @ApiProperty({
    description: 'Role name (e.g. Super Admin, Admin, Editor)',
    example: 'Admin',
  })
  @IsString()
  @IsNotEmpty({ message: 'Name is required' })
  name: string;

  @ApiProperty({
    description: 'Role description',
    example: 'Administrator role with elevated permissions',
    required: false,
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    description: 'Unique slug identifier for the role (optional)',
    example: 'admin',
    required: false,
  })
  @IsString()
  @IsOptional()
  slug?: string;
}
