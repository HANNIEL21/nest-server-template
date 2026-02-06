import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class CreatePermissionDto {
  @ApiProperty({
    description:
      "The resource this permission applies to (e.g., 'users', 'roles', 'posts')",
    example: 'users',
  })
  @IsString()
  @IsNotEmpty({ message: 'Resource is required' })
  resource: string;

  @ApiProperty({
    description:
      "The action this permission allows (e.g., 'view', 'create', 'edit', 'delete')",
    example: 'view',
  })
  @IsString()
  @IsNotEmpty({ message: 'Action is required' })
  action: string;
}
