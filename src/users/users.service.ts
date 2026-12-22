import { ConflictException, Injectable } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
    constructor(private prismaService:PrismaService){ }
    private readonly saltRounds = 12

    async createUser(createUserDto: CreateUserDto) {
        try{
            return await this.prismaService.user.create({
                data:{
                    email: createUserDto.email,
                    name: createUserDto.name,
                    password: await bcrypt.hash(createUserDto.password,this.saltRounds)
                },
                select:{
                    id: true,
                    email: true,
                    name: true,
                    createdAt: true, 
                    updatedAt: true,  
                }
            })
    
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2002'
            ) {
                throw new ConflictException('Email is already registered');
            }
            throw error;
        }
    }
}
