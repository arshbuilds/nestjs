import { Injectable, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { UsersService } from '../users/users.service.js';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import { LoginDto } from './dto/login.dto.js';

@Injectable()
export class AuthService {
    constructor(private readonly userService:UsersService, private readonly jwtService:JwtService) {}
    private dummyHash = ''

    async onModuleInit(){
       this.dummyHash = await bcrypt.hash('dummy-password-for-timing', 12)
    } 

    async login(loginDto: LoginDto){
        const user = await this.userService.findByEmailForAuth(loginDto.email)
        const isPasswordValid = await bcrypt.compare(loginDto.password, user?.password ?? this.dummyHash)
        if(!user || !isPasswordValid){
            throw new UnauthorizedException("Invalid email or password")
        }

        const payload = {sub:user.id, email: user.email};
        const accessToken = await this.jwtService.signAsync(payload);
        return {
            accessToken, 
            user:{
                id:user.id, 
                email:user.email,
            }
        }
    }                           
}
