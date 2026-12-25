import { ConflictException, Injectable } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import bcrypt from 'bcrypt';
import { UpdateUserDto } from './dto/update-user.dto.js';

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



    async findByEmailForAuth(email:string){
        return this.prismaService.user.findUnique({                 
            where: {email}, 
            select: {
                id:true,
                email: true, 
                password: true, 
            }, 
        })
    }

    async findById(id:string){
        return await this.prismaService.user.findUnique({
            where:{ id:id }, 
            select:{
                id:true,
                email: true, 
                name: true,
                createdAt: true, 
                updatedAt: true,
            } 
        })
    }

    async updateUserProfile(id:string, updateUserDto:UpdateUserDto){
        return await this.prismaService.user.update({
            where: {id:id}, 
            data: { 
                name: updateUserDto.name
            }, 
            select: {
                id:true,
                email: true, 
                name: true,
                createdAt: true, 
                updatedAt: true,
            } 
        })   
    }
}
