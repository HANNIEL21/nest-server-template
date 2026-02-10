// src/menus/dto/create-menu.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';

export class CreateMenuDto {
  @ApiProperty({ description: 'Display label for the menu item' })
  @IsString()
  @IsNotEmpty({ message: 'Label is required' })
  label: string;

  @ApiProperty({ description: 'Icon class or name (e.g., "fa-home")', required: false })
  @IsString()
  @IsOptional()
  icon?: string;

  @ApiProperty({ description: 'URL or route path', required: false })
  @IsString()
  @IsOptional()
  url?: string;

  @ApiProperty({ description: 'Display order (lower numbers first)', default: 0 })
  @IsInt()
  @Min(0)
  @IsOptional()
  order?: number = 0;

  @ApiProperty({ description: 'Parent menu ID (for nested menus)', required: false })
  @IsInt()
  @IsOptional()
  parentId?: number;
}