// src/menus/dto/reorder-menus.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { ArrayNotEmpty, IsArray, IsInt, IsOptional, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class MenuOrderItem {
  @ApiProperty({ description: 'Menu ID' })
  @IsInt()
  id: number;

  @ApiProperty({ description: 'New order position' })
  @IsInt()
  order: number;

  @ApiProperty({ description: 'Parent menu ID (if changing hierarchy)', required: false })
  @IsInt()
  @IsOptional()
  parentId?: number;
}

export class ReorderMenusDto {
  @ApiProperty({ 
    description: 'Array of menu order updates',
    type: [MenuOrderItem] 
  })
  @IsArray()
  @ArrayNotEmpty({ message: 'At least one menu order is required' })
  @ValidateNested({ each: true })
  @Type(() => MenuOrderItem)
  menus: MenuOrderItem[];
}