// src/permissions/permissions.controller.ts
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  ParseIntPipe,
} from '@nestjs/common';
import { PermissionsService } from './permissions.service';
import { CreatePermissionDto } from './dto/create-permission.dto';
import { UpdatePermissionDto } from './dto/update-permission.dto';
import { ApiQuery, ApiTags } from '@nestjs/swagger';

@ApiTags('permissions')
@Controller('permissions')
export class PermissionsController {
  constructor(private readonly permissionsService: PermissionsService) {}

  @Post()
  create(@Body() dto: CreatePermissionDto) {
    return this.permissionsService.create(dto);
  }

  @Get()
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 20 })
  @ApiQuery({ name: 'search', required: false, type: String, example: '' })
  @ApiQuery({ name: 'resource', required: false, type: String })
  @ApiQuery({ name: 'action', required: false, type: String })
  @ApiQuery({ name: 'category', required: false, type: String })
  @ApiQuery({ name: 'module', required: false, type: String })
  @ApiQuery({ 
    name: 'includeDeleted', 
    required: false, 
    type: Boolean,
    description: 'Include deleted permissions' 
  })
  
  findAll(
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '20',
    @Query('search') search: string = '',
    @Query('resource') resource?: string,
    @Query('action') action?: string,
    @Query('category') category?: string,
    @Query('module') module?: string,
    @Query('includeDeleted') includeDeleted: string = 'false',
  ) {
    return this.permissionsService.findAll(
      Number(page),
      Number(limit),
      search,
      resource,
      action,
      category,
      module,
      includeDeleted === 'true',
    );
  }

  @Get('stats')
  getStats() {
    return this.permissionsService.getStats();
  }

  @Get(':id')
  @ApiQuery({ 
    name: 'includeDeleted', 
    required: false, 
    type: Boolean,
    description: 'Include deleted permission' 
  })
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @Query('includeDeleted') includeDeleted: string = 'false',
  ) {
    return this.permissionsService.findOne(id, includeDeleted === 'true');
  }

  @Get(':resource/:action')
  findByResourceAction(
    @Param('resource') resource: string,
    @Param('action') action: string,
  ) {
    return this.permissionsService.findByResourceAction(resource, action);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePermissionDto,
  ) {
    return this.permissionsService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.permissionsService.remove(id);
  }
}