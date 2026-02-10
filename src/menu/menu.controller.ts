// src/menus/menus.controller.ts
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
  Put,
} from '@nestjs/common';
import { CreateMenuDto } from './dto/create-menu.dto';
import { UpdateMenuDto } from './dto/update-menu.dto';
import { AssignMenuPermissionsDto } from './dto/assign-permissions.dto';
import { ReorderMenusDto } from './dto/reorder-menus.dto';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { MenuService } from './menu.service';

@ApiTags('menus')
@Controller('menus')
export class MenuController {
  constructor(private readonly menusService: MenuService) { }

  @Post()
  create(@Body() dto: CreateMenuDto) {
    return this.menusService.create(dto);
  }

  @Get()
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 50 })
  @ApiQuery({ name: 'search', required: false, type: String, example: '' })
  @ApiQuery({
    name: 'parentId',
    required: false,
    type: Number,
    description: 'Filter by parent ID (use null for root menus)'
  })
  @ApiQuery({
    name: 'flat',
    required: false,
    type: Boolean,
    description: 'Return flat list instead of hierarchy'
  })
  @ApiQuery({
    name: 'includeDeleted',
    required: false,
    type: Boolean,
    description: 'Include deleted menus'
  })
  
  findAll(
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '50',
    @Query('search') search: string = '',
    @Query('parentId') parentId?: string,
    @Query('flat') flat: string = 'false',
    @Query('includeDeleted') includeDeleted: string = 'false',
  ) {
    const parsedParentId = parentId === 'null' ? null : (parentId ? parseInt(parentId) : undefined);
    return this.menusService.findAll(
      Number(page),
      Number(limit),
      search,
      parsedParentId,
      flat === 'true',
      includeDeleted === 'true',
    );
  }

  @Get(':id')
  @ApiQuery({
    name: 'includeDeleted',
    required: false,
    type: Boolean,
    description: 'Include deleted menu'
  })
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @Query('includeDeleted') includeDeleted: string = 'false',
  ) {
    return this.menusService.findOne(id, includeDeleted === 'true');
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMenuDto,
  ) {
    return this.menusService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.menusService.remove(id);
  }

  @Put(':id/permissions')
  assignPermissions(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AssignMenuPermissionsDto,
  ) {
    return this.menusService.assignPermissions(id, dto);
  }

  @Get(':id/permissions')
  getMenuPermissions(@Param('id', ParseIntPipe) id: number) {
    return this.menusService.getMenuPermissions(id);
  }

  @Post('reorder')
  reorderMenus(@Body() dto: ReorderMenusDto) {
    return this.menusService.reorderMenus(dto);
  }

  @Get('user/:userId')
  getUserMenus(@Param('userId', ParseIntPipe) userId: number) {
    return this.menusService.getUserMenus(userId);
  }
}