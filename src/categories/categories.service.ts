import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { Prisma } from '../generated/prisma/client.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, body: CreateCategoryDto) {
    try {
      return await this.prisma.category.create({
        data: {
          name: body.name,
          userId,
        },
        select: {
          id: true,
          name: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    } catch (error) {
      if (    
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Category name already exists');
      }
      throw error;
    }
  }

  async findAll(userId: string) {
    return await this.prisma.category.findMany({
      orderBy: { name: 'asc' },
      where: { userId },
      select: {
        id: true,
        name: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async findOne(userId: string, id: string) {
    const category = await this.prisma.category.findFirst({
      where: { userId, id },
      select: {
        id: true,
        name: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!category) {
      throw new NotFoundException('Category not found');
    }
    return category;
  }

  async update(userId: string, id: string, body: UpdateCategoryDto) {
    try {
      return await this.prisma.category.update({
        where: { userId, id },
        data: {
          name: body.name,
        },
        select: {
          id: true,
          name: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundException('Category not found');
        }
        if (error.code === 'P2002') {
          throw new ConflictException('Category name already exists');
        }
      }
      throw error;
    }
  }

  async remove(userId: string, id: string) {
    try {
      await this.prisma.category.delete({
        where: { userId, id },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError 
      ) {
        if(error.code === 'P2025'){
          throw new NotFoundException('Category not found');
        }
        if(error.code === 'P2003'){
          throw new ConflictException('Category is in use by existing transactions');
        }
      }


      throw error;
    }
  }
}